import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationStatus, JobStatus, Prisma, UserRole } from '@prisma/client';
import { AiClientService } from '../ai/ai-client.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queues/queue.service';

@Injectable()
export class ApplicationsService {
  private readonly logger = new Logger(ApplicationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiClient: AiClientService,
    private readonly notifications: NotificationsService,
    private readonly queueService: QueueService,
  ) {
    this.queueService.registerHandler('compute-match', async (data) => {
      if (typeof data.applicationId === 'string') {
        await this.computeAndSaveMatch(data.applicationId);
      }
    });
  }

  async apply(
    userId: string,
    dto: {
      jobId: string;
      resumeVersionId?: string;
      coverLetter?: string;
      screeningAnswers?: Record<string, string>;
    },
  ) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { userId },
      include: {
        skills: { include: { skill: true } },
        educations: true,
        resumes: { include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } } },
      },
    });
    if (!profile) throw new NotFoundException('Candidate profile not found');

    const job = await this.prisma.job.findUnique({
      where: { id: dto.jobId },
      include: {
        company: { include: { members: { select: { userId: true } } } },
        skills: { include: { skill: true } },
      },
    });
    if (!job || job.status !== JobStatus.PUBLISHED) {
      throw new NotFoundException('Published job not found');
    }

    const existing = await this.prisma.application.findUnique({
      where: { jobId_candidateProfileId: { jobId: job.id, candidateProfileId: profile.id } },
    });
    if (existing) {
      throw new ConflictException('You have already applied for this job');
    }

    let resumeVersionId = dto.resumeVersionId;
    if (!resumeVersionId) {
      const defResume = profile.resumes.find((r) => r.isDefault) ?? profile.resumes[0];
      resumeVersionId = defResume?.versions[0]?.id;
    }

    const application = await this.prisma.$transaction(async (tx) => {
      const created = await tx.application.create({
        data: {
          jobId: job.id,
          candidateProfileId: profile.id,
          resumeVersionId,
          coverLetter: dto.coverLetter,
          screeningAnswers: dto.screeningAnswers
            ? (dto.screeningAnswers as unknown as Prisma.InputJsonValue)
            : Prisma.JsonNull,
          status: ApplicationStatus.APPLIED,
          statusHistory: {
            create: {
              toStatus: ApplicationStatus.APPLIED,
              changedById: userId,
            },
          },
        },
      });

      await tx.notification.create({
        data: {
          userId,
          type: 'APPLICATION_SUBMITTED',
          title: 'Application Submitted',
          message: `Your application for ${job.title} at ${job.company.name} was submitted.`,
          link: '/candidate/applications',
        },
      });

      return created;
    });

    // Notify company recruiters
    for (const m of job.company.members) {
      void this.notifications.createInApp({
        userId: m.userId,
        type: 'NEW_APPLICANT',
        title: 'New Applicant Received',
        message: `A candidate applied for ${job.title}.`,
        link: `/recruiter/jobs/${job.id}`,
      });
    }

    // Trigger AI match computation asynchronously via BullMQ / fallback
    void this.queueService.enqueue('compute-match', { applicationId: application.id });

    return this.getApplicationById(userId, UserRole.CANDIDATE, application.id);
  }

  async computeAndSaveMatch(applicationId: string) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        candidateProfile: {
          include: {
            skills: { include: { skill: true } },
            educations: true,
          },
        },
        job: {
          include: { skills: { include: { skill: true } } },
        },
      },
    });
    if (!app) return null;

    try {
      const result = await this.aiClient.matchCandidateJob({
        candidate_skills: app.candidateProfile.skills.map((s) => s.skill.name),
        candidate_experience_years: app.candidateProfile.yearsOfExperience,
        candidate_education: app.candidateProfile.educations.map(
          (e) => `${e.degree} ${e.fieldOfStudy ?? ''}`,
        ),
        candidate_summary: app.candidateProfile.summary,
        job_title: app.job.title,
        job_description: app.job.description,
        job_required_skills: app.job.skills.filter((s) => s.isRequired).map((s) => s.skill.name),
        job_preferred_skills: app.job.skills.filter((s) => !s.isRequired).map((s) => s.skill.name),
        job_min_experience_years: app.job.experienceMinYears,
        job_education_requirement: app.job.educationRequirement,
      });

      return await this.prisma.matchResult.upsert({
        where: {
          candidateProfileId_jobId: {
            candidateProfileId: app.candidateProfileId,
            jobId: app.jobId,
          },
        },
        update: {
          applicationId: app.id,
          resumeVersionId: app.resumeVersionId,
          score: result.match_score,
          breakdownJson: result.breakdown as unknown as Prisma.InputJsonValue,
          matchedSkills: result.matched_skills,
          missingSkills: result.missing_required_skills,
          explanation: result.explanation,
          learningTopicsJson: result.learning_topics as unknown as Prisma.InputJsonValue,
          modelVersion: result.model_version,
          scoringConfigVersion: result.scoring_config_version,
        },
        create: {
          applicationId: app.id,
          candidateProfileId: app.candidateProfileId,
          jobId: app.jobId,
          resumeVersionId: app.resumeVersionId,
          score: result.match_score,
          breakdownJson: result.breakdown as unknown as Prisma.InputJsonValue,
          matchedSkills: result.matched_skills,
          missingSkills: result.missing_required_skills,
          explanation: result.explanation,
          learningTopicsJson: result.learning_topics as unknown as Prisma.InputJsonValue,
          modelVersion: result.model_version,
          scoringConfigVersion: result.scoring_config_version,
        },
      });
    } catch (err) {
      this.logger.warn(`AI match computation skipped for application ${applicationId}: ${err}`);
      return null;
    }
  }

  async listMyApplications(userId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');

    return this.prisma.application.findMany({
      where: { candidateProfileId: profile.id },
      include: {
        job: { include: { company: true } },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        interviews: { orderBy: { startTime: 'asc' } },
        matchResult: true,
      },
      orderBy: { appliedAt: 'desc' },
    });
  }

  async getApplicationById(
    userId: string,
    role: UserRole,
    applicationId: string,
    companyId?: string | null,
  ) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: { include: { company: true, skills: { include: { skill: true } } } },
        candidateProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true, avatarUrl: true } },
            skills: { include: { skill: true } },
            workExperiences: true,
            educations: true,
            resumes: { include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } } },
          },
        },
        statusHistory: { orderBy: { createdAt: 'asc' } },
        interviews: { orderBy: { startTime: 'asc' } },
        notes: {
          include: { author: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: 'desc' },
        },
        matchResult: true,
      },
    });
    if (!app) throw new NotFoundException('Application not found');

    if (role === UserRole.CANDIDATE) {
      if (app.candidateProfile.userId !== userId) {
        throw new ForbiddenException('Unauthorized');
      }
      // Hide private recruiter notes from candidate
      return { ...app, notes: [] };
    }

    if (role === UserRole.RECRUITER && app.job.companyId !== companyId) {
      throw new ForbiddenException('Unauthorized to view applications for another company');
    }

    return app;
  }

  async withdraw(userId: string, applicationId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');

    const app = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!app || app.candidateProfileId !== profile.id) {
      throw new ForbiddenException('Unauthorized');
    }
    if (app.status === ApplicationStatus.HIRED || app.status === ApplicationStatus.WITHDRAWN) {
      throw new BadRequestException('Cannot withdraw this application');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.application.update({
        where: { id: applicationId },
        data: { status: ApplicationStatus.WITHDRAWN },
      });
      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: app.status,
          toStatus: ApplicationStatus.WITHDRAWN,
          changedById: userId,
          reason: 'Withdrawn by candidate',
        },
      });
      return updated;
    });
  }

  async listJobApplicants(jobId: string, companyId?: string | null) {
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job) throw new NotFoundException('Job not found');
    if (!companyId || job.companyId !== companyId) {
      throw new ForbiddenException('Unauthorized');
    }

    return this.prisma.application.findMany({
      where: { jobId },
      include: {
        candidateProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true, avatarUrl: true } },
            skills: { include: { skill: true } },
            resumes: { include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } } },
          },
        },
        matchResult: true,
        interviews: true,
      },
      orderBy: { appliedAt: 'desc' },
    });
  }

  async updateStatus(
    userId: string,
    companyId: string | null | undefined,
    applicationId: string,
    status: ApplicationStatus,
    reason?: string,
    recruiterFeedback?: string,
  ) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: true,
        candidateProfile: true,
      },
    });
    if (!app) throw new NotFoundException('Application not found');
    if (!companyId || app.job.companyId !== companyId) {
      throw new ForbiddenException('Unauthorized');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.application.update({
        where: { id: applicationId },
        data: { status, recruiterFeedback },
      });
      await tx.applicationStatusHistory.create({
        data: {
          applicationId,
          fromStatus: app.status,
          toStatus: status,
          changedById: userId,
          reason,
        },
      });
      return res;
    });

    await this.notifications.createInApp({
      userId: app.candidateProfile.userId,
      type: 'APPLICATION_STATUS_CHANGED',
      title: `Application Status: ${status.replace('_', ' ')}`,
      message: `Your application for ${app.job.title} moved to ${status.replace('_', ' ')}.`,
      link: '/candidate/applications',
    });

    return updated;
  }

  async addRecruiterNote(
    userId: string,
    companyId: string | null | undefined,
    applicationId: string,
    content: string,
    rating?: number,
  ) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: { job: true },
    });
    if (!app) throw new NotFoundException('Application not found');
    if (!companyId || app.job.companyId !== companyId) {
      throw new ForbiddenException('Unauthorized');
    }

    return this.prisma.recruiterNote.create({
      data: {
        applicationId,
        authorId: userId,
        content,
        rating,
      },
      include: { author: { select: { id: true, fullName: true } } },
    });
  }

  private async verifyMessageAccess(
    userId: string,
    role: UserRole,
    companyId: string | null | undefined,
    applicationId: string,
  ) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: { include: { company: { include: { members: { select: { userId: true } } } } } },
        candidateProfile: { include: { user: { select: { id: true, fullName: true } } } },
      },
    });
    if (!app) throw new NotFoundException('Application not found');

    const isCandidate = role === UserRole.CANDIDATE && app.candidateProfile.userId === userId;
    const isRecruiter = role === UserRole.RECRUITER && companyId && app.job.companyId === companyId;
    if (!isCandidate && !isRecruiter && role !== UserRole.ADMIN) {
      throw new ForbiddenException('Unauthorized');
    }
    return { app, isCandidate };
  }

  async listMessages(
    userId: string,
    role: UserRole,
    companyId: string | null | undefined,
    applicationId: string,
  ) {
    await this.verifyMessageAccess(userId, role, companyId, applicationId);
    return this.prisma.applicationMessage.findMany({
      where: { applicationId },
      include: {
        sender: { select: { id: true, fullName: true, role: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async sendMessage(
    userId: string,
    role: UserRole,
    companyId: string | null | undefined,
    applicationId: string,
    content: string,
  ) {
    if (!content?.trim()) {
      throw new BadRequestException('Message content cannot be empty');
    }
    const { app, isCandidate } = await this.verifyMessageAccess(userId, role, companyId, applicationId);

    const msg = await this.prisma.applicationMessage.create({
      data: {
        applicationId,
        senderId: userId,
        content: content.trim(),
      },
      include: {
        sender: { select: { id: true, fullName: true, role: true } },
      },
    });

    if (isCandidate) {
      for (const m of app.job.company.members) {
        void this.notifications.createInApp({
          userId: m.userId,
          type: 'NEW_MESSAGE',
          title: `Message from ${app.candidateProfile.user.fullName}`,
          message: `${app.job.title}: "${content.trim().slice(0, 80)}"`,
          link: '/recruiter/applicants',
        });
      }
    } else {
      void this.notifications.createInApp({
        userId: app.candidateProfile.userId,
        type: 'NEW_MESSAGE',
        title: `New Message from ${app.job.company.name}`,
        message: `${app.job.title}: "${content.trim().slice(0, 80)}"`,
        link: '/candidate/applications',
      });
    }

    return msg;
  }

  async getCareerCoach(userId: string, applicationId: string) {
    const app = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        job: { include: { company: true, skills: { include: { skill: true } } } },
        candidateProfile: true,
        matchResult: true,
      },
    });
    if (!app) throw new NotFoundException('Application not found');
    if (app.candidateProfile.userId !== userId) {
      throw new ForbiddenException('Unauthorized');
    }

    const matched = app.matchResult?.matchedSkills ?? [];
    const missing = app.matchResult?.missingSkills ?? [];
    const primarySkill = matched[0] ?? app.job.skills[0]?.skill.name ?? app.job.title;
    const secondarySkill = matched[1] ?? app.job.skills[1]?.skill.name ?? 'system architecture';
    const gapSkill = missing[0] ?? app.job.skills.find((s) => !s.isRequired)?.skill.name ?? 'observability';

    return {
      jobTitle: app.job.title,
      companyName: app.job.company.name,
      matchScore: app.matchResult?.score ?? null,
      tailoredBullets: [
        `Architected and delivered production features for ${app.job.title} workflows using ${primarySkill} and ${secondarySkill}, improving reliability and release velocity.`,
        `Collaborated across product and engineering to design scalable APIs and data models aligned with ${app.job.company.name}'s ${app.job.workMode.toLowerCase()} engineering standards.`,
        `Built automated test coverage and performance monitoring around ${primarySkill}, proactively closing gaps in ${gapSkill}.`,
      ],
      interviewQuestions: [
        `Walk me through a complex production issue you debugged involving ${primarySkill}. What was the root cause and how did you prevent regressions?`,
        `For this ${app.job.title} role at ${app.job.company.name}, how would you design a scalable architecture incorporating ${secondarySkill}?`,
        missing.length > 0
          ? `This role lists ${missing.slice(0, 2).join(' and ')} as key areas. How do you ramp up quickly on new stack components and validate production readiness?`
          : `How do you balance delivery speed with maintainability, testing, and code review rigor?`,
        `Describe a time you had to make a trade-off between latency, cost, and developer ergonomics.`,
        `What metrics would you track in your first 90 days to measure impact as ${app.job.title}?`,
      ],
    };
  }
}
