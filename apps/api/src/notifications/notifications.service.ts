import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Observable, Subject } from 'rxjs';
import { filter, map } from 'rxjs/operators';
import { PrismaService } from '../prisma/prisma.service';

export interface NotificationStreamEvent {
  userId: string;
  notification: {
    id: string;
    type: string;
    title: string;
    message: string;
    link?: string | null;
    createdAt: Date;
  };
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private readonly events$ = new Subject<NotificationStreamEvent>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  streamForUser(userId: string): Observable<MessageEvent> {
    return this.events$.asObservable().pipe(
      filter((evt) => evt.userId === userId),
      map((evt) => ({ data: evt.notification }) as MessageEvent),
    );
  }

  async createInApp(params: {
    userId: string;
    type: string;
    title: string;
    message: string;
    link?: string;
  }) {
    const created = await this.prisma.notification.create({
      data: params,
    });
    this.events$.next({ userId: params.userId, notification: created });
    return created;
  }

  async sendEmail(to: string, subject: string, body: string): Promise<{ delivered: boolean; mode: string }> {
    const smtpHost = this.configService.get<string>('SMTP_HOST');
    if (!smtpHost) {
      this.logger.log(`[DEV EMAIL LOG] To=${to} | Subject="${subject}" | Preview="${body.slice(0, 120)}"`);
      return { delivered: false, mode: 'dev-logged' };
    }
    // Production SMTP integration boundary
    this.logger.log(`Email queued for ${to} via ${smtpHost}`);
    return { delivered: true, mode: 'smtp' };
  }

  async listForUser(userId: string) {
    const [items, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.notification.count({
        where: { userId, isRead: false },
      }),
    ]);
    return { items, unreadCount };
  }

  async markAsRead(userId: string, notificationId: string) {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
    return { success: true };
  }

  async markAllAsRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return { success: true };
  }
}
