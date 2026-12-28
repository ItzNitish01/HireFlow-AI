import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationStatus, InterviewStatus, InterviewType, UserRole } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InterviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async schedule(
    userId: string,
    companyId: string | null | undefined,
    dto: {
      applicationId: string;
      interviewType: InterviewType;
      startTime: string;
      endTime: string;
      timezone?: string;
      meetingUrl?: string;
      location?: string;
      notes?: string;
      interviewerIds?: string[];
    },
  ) {
    const start = new Date(dto.startTime);
    const end = new Date(dto.endTime);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
      throw new BadRequestException('Invalid interview start/end time');
    }

    const app = await this.prisma.application.findUnique({
      where: { id: dto.applicationId },
      include: { job: true, candidateProfile: true },
    });
    if (!app) throw new NotFoundException('Application not found');
    if (!companyId || app.job.companyId !== companyId) {
      throw new ForbiddenException('Unauthorized');
    }

    const assignedIds = dto.interviewerIds?.length ? dto.interviewerIds : [userId];

    // Check overlapping interviews for assigned interviewers
    const conflict = await this.prisma.interview.findFirst({
      where: {
        status: { in: [InterviewStatus.SCHEDULED, InterviewStatus.RESCHEDULED] },
        startTime: { lt: end },
        endTime: { gt: start },
        interviewers: { some: { userId: { in: assignedIds } } },
      },
    });
    if (conflict) {
      throw new ConflictException('One or more interviewers have a conflicting interview slot');
    }

    const interview = await this.prisma.$transaction(async (tx) => {
      const created = await tx.interview.create({
        data: {
          applicationId: app.id,
          scheduledById: userId,
          interviewType: dto.interviewType,
          startTime: start,
          endTime: end,
          timezone: dto.timezone ?? 'UTC',
          meetingUrl: dto.meetingUrl,
          location: dto.location,
          notes: dto.notes,
          interviewers: {
            create: assignedIds.map((uid) => ({ userId: uid })),
          },
        },
        include: {
          application: { include: { job: true, candidateProfile: { include: { user: true } } } },
          interviewers: { include: { user: { select: { id: true, fullName: true, email: true } } } },
        },
      });

      if (app.status !== ApplicationStatus.INTERVIEW_SCHEDULED) {
        await tx.application.update({
          where: { id: app.id },
          data: { status: ApplicationStatus.INTERVIEW_SCHEDULED },
        });
        await tx.applicationStatusHistory.create({
          data: {
            applicationId: app.id,
            fromStatus: app.status,
            toStatus: ApplicationStatus.INTERVIEW_SCHEDULED,
            changedById: userId,
            reason: `${dto.interviewType} interview scheduled`,
          },
        });
      }

      return created;
    });

    await this.notifications.createInApp({
      userId: app.candidateProfile.userId,
      type: 'INTERVIEW_SCHEDULED',
      title: 'Interview Scheduled',
      message: `${dto.interviewType} interview scheduled for ${app.job.title} on ${start.toUTCString()}.`,
      link: '/candidate/applications',
    });

    return interview;
  }

  async list(userId: string, role: UserRole, companyId?: string | null) {
    if (role === UserRole.CANDIDATE) {
      return this.prisma.interview.findMany({
        where: { application: { candidateProfile: { userId } } },
        include: {
          application: { include: { job: { include: { company: true } } } },
        },
        orderBy: { startTime: 'asc' },
      });
    }

    return this.prisma.interview.findMany({
      where: { application: { job: { companyId: companyId ?? '__none__' } } },
      include: {
        application: {
          include: {
            job: true,
            candidateProfile: { include: { user: { select: { id: true, fullName: true, email: true } } } },
          },
        },
        interviewers: { include: { user: { select: { id: true, fullName: true } } } },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  async reschedule(
    userId: string,
    companyId: string | null | undefined,
    id: string,
    dto: { startTime: string; endTime: string; meetingUrl?: string; notes?: string },
  ) {
    const existing = await this.prisma.interview.findUnique({
      where: { id },
      include: { application: { include: { job: true, candidateProfile: true } } },
    });
    if (!existing) throw new NotFoundException('Interview not found');
    if (!companyId || existing.application.job.companyId !== companyId) {
      throw new ForbiddenException('Unauthorized');
    }

    const updated = await this.prisma.interview.update({
      where: { id },
      data: {
        startTime: new Date(dto.startTime),
        endTime: new Date(dto.endTime),
        meetingUrl: dto.meetingUrl ?? existing.meetingUrl,
        notes: dto.notes ?? existing.notes,
        status: InterviewStatus.RESCHEDULED,
      },
    });

    await this.notifications.createInApp({
      userId: existing.application.candidateProfile.userId,
      type: 'INTERVIEW_RESCHEDULED',
      title: 'Interview Rescheduled',
      message: `Your interview for ${existing.application.job.title} was rescheduled.`,
      link: '/candidate/applications',
    });

    return updated;
  }

  async cancel(companyId: string | null | undefined, id: string) {
    const existing = await this.prisma.interview.findUnique({
      where: { id },
      include: { application: { include: { job: true, candidateProfile: true } } },
    });
    if (!existing) throw new NotFoundException('Interview not found');
    if (!companyId || existing.application.job.companyId !== companyId) {
      throw new ForbiddenException('Unauthorized');
    }

    const updated = await this.prisma.interview.update({
      where: { id },
      data: { status: InterviewStatus.CANCELLED },
    });

    await this.notifications.createInApp({
      userId: existing.application.candidateProfile.userId,
      type: 'INTERVIEW_CANCELLED',
      title: 'Interview Cancelled',
      message: `Your interview for ${existing.application.job.title} was cancelled.`,
      link: '/candidate/applications',
    });

    return updated;
  }

  async generateIcs(
    userId: string,
    role: UserRole,
    companyId: string | null | undefined,
    id: string,
  ): Promise<{ filename: string; content: string }> {
    const iv = await this.prisma.interview.findUnique({
      where: { id },
      include: {
        application: {
          include: {
            job: { include: { company: true } },
            candidateProfile: { include: { user: true } },
          },
        },
      },
    });
    if (!iv) throw new NotFoundException('Interview not found');

    const isCandidate = role === UserRole.CANDIDATE && iv.application.candidateProfile.userId === userId;
    const isRecruiter = role === UserRole.RECRUITER && companyId && iv.application.job.companyId === companyId;
    if (!isCandidate && !isRecruiter && role !== UserRole.ADMIN) {
      throw new ForbiddenException('Unauthorized');
    }

    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const summary = `${iv.interviewType} Interview: ${iv.application.job.title} (${iv.application.job.company.name})`;
    const description = [
      `Candidate: ${iv.application.candidateProfile.user.fullName}`,
      iv.meetingUrl ? `Meeting URL: ${iv.meetingUrl}` : '',
      iv.notes ? `Notes: ${iv.notes}` : '',
    ]
      .filter(Boolean)
      .join('\\n');

    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//HireFlow AI//Interview Scheduler//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${iv.id}@hireflow.ai`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(iv.startTime)}`,
      `DTEND:${fmt(iv.endTime)}`,
      `SUMMARY:${summary.replace(/[\r\n]/g, ' ')}`,
      `DESCRIPTION:${description.replace(/[\r\n]/g, ' ')}`,
      `LOCATION:${(iv.meetingUrl || iv.location || 'Online').replace(/[\r\n]/g, ' ')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    return { filename: `hireflow-interview-${iv.id.slice(0, 8)}.ics`, content: ics };
  }
}
