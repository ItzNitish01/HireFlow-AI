import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';

type JobHandler = (data: Record<string, unknown>) => Promise<void>;

/**
 * Lightweight BullMQ queue wrapper with automatic in-process fallback
 * when Redis is unavailable (e.g., local Neon-only development).
 */
@Injectable()
export class QueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly handlers = new Map<string, JobHandler>();
  private connection: IORedis | null = null;
  private queue: Queue | null = null;
  private worker: Worker | null = null;
  private redisReady = false;

  constructor(private readonly configService: ConfigService) {}

  registerHandler(jobName: string, handler: JobHandler) {
    this.handlers.set(jobName, handler);
  }

  async onModuleInit() {
    const redisUrl = this.configService.get<string>('REDIS_URL');
    if (!redisUrl) return;

    try {
      const client = new IORedis(redisUrl, {
        maxRetriesPerRequest: null,
        connectTimeout: 1500,
        lazyConnect: true,
        retryStrategy: () => null,
      });
      client.on('error', () => {
        // Handled below via ping / fallback
      });
      await client.connect();
      await client.ping();

      this.connection = client;
      this.queue = new Queue('hireflow-jobs', { connection: client });
      this.worker = new Worker(
        'hireflow-jobs',
        async (job) => {
          const handler = this.handlers.get(job.name);
          if (handler) {
            await handler(job.data as Record<string, unknown>);
          }
        },
        { connection: client.duplicate({ maxRetriesPerRequest: null }) },
      );
      this.worker.on('error', (err) => {
        this.logger.warn(`BullMQ worker error: ${err.message}`);
      });
      this.redisReady = true;
      this.logger.log('BullMQ connected to Redis for background job processing');
    } catch {
      this.redisReady = false;
      this.logger.warn('Redis unavailable — using in-process async fallback for background jobs');
    }
  }

  async enqueue(jobName: string, data: Record<string, unknown>) {
    if (this.redisReady && this.queue) {
      try {
        await this.queue.add(jobName, data, {
          attempts: 2,
          removeOnComplete: 50,
          removeOnFail: 50,
        });
        return;
      } catch (err) {
        this.logger.warn(`BullMQ enqueue failed for ${jobName}, falling back inline: ${(err as Error).message}`);
      }
    }

    const handler = this.handlers.get(jobName);
    if (handler) {
      setImmediate(() => {
        void handler(data).catch((err) => {
          this.logger.error(`Inline job ${jobName} failed`, err);
        });
      });
    }
  }

  async onModuleDestroy() {
    await this.worker?.close();
    await this.queue?.close();
    await this.connection?.quit();
  }
}
