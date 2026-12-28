import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminController } from './admin/admin.controller';
import { AiClientService } from './ai/ai-client.service';
import { ApplicationsController } from './applications/applications.controller';
import { ApplicationsService } from './applications/applications.service';
import { AuthModule } from './auth/auth.module';
import { CandidatesController } from './candidates/candidates.controller';
import { CandidatesService } from './candidates/candidates.service';
import { validateEnv } from './common/env.validation';
import { HealthController } from './health/health.controller';
import { InterviewsController } from './interviews/interviews.controller';
import { InterviewsService } from './interviews/interviews.service';
import { JobsController } from './jobs/jobs.controller';
import { JobsService } from './jobs/jobs.service';
import { NotificationsController } from './notifications/notifications.controller';
import { NotificationsService } from './notifications/notifications.service';
import { PrismaModule } from './prisma/prisma.module';
import { QueueService } from './queues/queue.service';
import { RecruitersController } from './recruiters/recruiters.controller';
import { RecruitersService } from './recruiters/recruiters.service';
import { ResumesController } from './resumes/resumes.controller';
import { ResumesService } from './resumes/resumes.service';
import { StorageService } from './storage/storage.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 120,
      },
    ]),
    PrismaModule,
    AuthModule,
  ],
  controllers: [
    HealthController,
    CandidatesController,
    ResumesController,
    JobsController,
    ApplicationsController,
    InterviewsController,
    RecruitersController,
    NotificationsController,
    AdminController,
  ],
  providers: [
    QueueService,
    StorageService,
    AiClientService,
    NotificationsService,
    CandidatesService,
    ResumesService,
    JobsService,
    ApplicationsService,
    InterviewsService,
    RecruitersService,
  ],
})
export class AppModule {}
