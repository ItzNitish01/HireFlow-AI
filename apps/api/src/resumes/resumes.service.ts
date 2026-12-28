import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, ResumeProcessingStatus, SkillCategory, UserRole } from '@prisma/client';
import { AiClientService } from '../ai/ai-client.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { QueueService } from '../queues/queue.service';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class ResumesService {
  private readonly logger = new Logger(ResumesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storageService: StorageService,
    private readonly aiClient: AiClientService,
    private readonly notifications: NotificationsService,
    private readonly queueService: QueueService,
  ) {
    this.queueService.registerHandler('parse-resume', async (data) => {
      if (typeof data.versionId === 'string' && typeof data.candidateUserId === 'string') {
        await this.processResumeVersion(data.versionId, data.candidateUserId);
      }
    });
  }

  async uploadResume(userId: string, file: Express.Multer.File, title?: string, resumeId?: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');

    const storageKey = await this.storageService.saveResumePdf(file, profile.id);

    const version = await this.prisma.$transaction(async (tx) => {
      let targetResumeId = resumeId;
      let nextVersion = 1;

      if (targetResumeId) {
        const existing = await tx.resume.findUnique({
          where: { id: targetResumeId },
          include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
        });
        if (!existing || existing.candidateProfileId !== profile.id) {
          throw new ForbiddenException('Resume not found or unauthorized');
        }
        nextVersion = (existing.versions[0]?.versionNumber ?? 0) + 1;
      } else {
        const existingCount = await tx.resume.count({ where: { candidateProfileId: profile.id } });
        const created = await tx.resume.create({
          data: {
            candidateProfileId: profile.id,
            title: title?.trim() || file.originalname.replace(/\.pdf$/i, ''),
            isDefault: existingCount === 0,
          },
        });
        targetResumeId = created.id;
      }

      return tx.resumeVersion.create({
        data: {
          resumeId: targetResumeId,
          versionNumber: nextVersion,
          fileName: file.originalname,
          fileSize: file.size,
          mimeType: file.mimetype,
          storageKey,
          processingStatus: ResumeProcessingStatus.UPLOADED,
        },
      });
    });

    // Trigger asynchronous parsing via BullMQ / fallback without blocking upload response
    void this.queueService.enqueue('parse-resume', {
      versionId: version.id,
      candidateUserId: userId,
    });

    return this.getResumeById(userId, UserRole.CANDIDATE, version.resumeId);
  }

  async processResumeVersion(versionId: string, candidateUserId: string) {
    const version = await this.prisma.resumeVersion.findUnique({
      where: { id: versionId },
      include: { resume: true },
    });
    if (!version) return;

    await this.prisma.resumeVersion.update({
      where: { id: versionId },
      data: { processingStatus: ResumeProcessingStatus.PROCESSING, processingError: null },
    });

    try {
      const buffer = await this.storageService.readFileBuffer(version.storageKey);
      const parsed = await this.aiClient.parseResumePdf(buffer, version.fileName);

      await this.prisma.$transaction(async (tx) => {
        await tx.resumeExtraction.upsert({
          where: { resumeVersionId: versionId },
          update: {
            extractedName: parsed.name,
            extractedEmail: parsed.email,
            extractedPhone: parsed.phone,
            summary: parsed.summary,
            skillsJson: parsed.skills as unknown as Prisma.InputJsonValue,
            experienceJson: parsed.work_experience as unknown as Prisma.InputJsonValue,
            educationJson: parsed.education as unknown as Prisma.InputJsonValue,
            projectsJson: parsed.projects as unknown as Prisma.InputJsonValue,
            certificationsJson: parsed.certifications as unknown as Prisma.InputJsonValue,
            totalExperienceYears: parsed.total_experience_years,
            needsManualReview: parsed.needs_manual_review,
            provider: parsed.provider,
            rawTextPreview: parsed.raw_text_preview,
          },
          create: {
            resumeVersionId: versionId,
            extractedName: parsed.name,
            extractedEmail: parsed.email,
            extractedPhone: parsed.phone,
            summary: parsed.summary,
            skillsJson: parsed.skills as unknown as Prisma.InputJsonValue,
            experienceJson: parsed.work_experience as unknown as Prisma.InputJsonValue,
            educationJson: parsed.education as unknown as Prisma.InputJsonValue,
            projectsJson: parsed.projects as unknown as Prisma.InputJsonValue,
            certificationsJson: parsed.certifications as unknown as Prisma.InputJsonValue,
            totalExperienceYears: parsed.total_experience_years,
            needsManualReview: parsed.needs_manual_review,
            provider: parsed.provider,
            rawTextPreview: parsed.raw_text_preview,
          },
        });

        await tx.resumeVersion.update({
          where: { id: versionId },
          data: { processingStatus: ResumeProcessingStatus.COMPLETED },
        });

        // Upsert extracted skills onto candidate profile
        for (const s of parsed.skills) {
          const normalized = s.name.toLowerCase();
          const category = (Object.values(SkillCategory) as string[]).includes(s.category)
            ? (s.category as SkillCategory)
            : SkillCategory.DOMAIN_SKILLS;
          const skillRec = await tx.skill.upsert({
            where: { normalizedName: normalized },
            update: {},
            create: { name: s.name, normalizedName: normalized, category },
          });
          await tx.candidateSkill.upsert({
            where: {
              candidateProfileId_skillId: {
                candidateProfileId: version.resume.candidateProfileId,
                skillId: skillRec.id,
              },
            },
            update: {},
            create: {
              candidateProfileId: version.resume.candidateProfileId,
              skillId: skillRec.id,
            },
          });
        }
      });

      await this.notifications.createInApp({
        userId: candidateUserId,
        type: 'RESUME_PROCESSED',
        title: 'Resume Analysis Completed',
        message: `Your resume "${version.fileName}" has been analyzed and structured.`,
        link: '/candidate/resumes',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Resume parsing failed';
      this.logger.warn(`Resume processing failed for ${versionId}: ${msg}`);
      await this.prisma.resumeVersion.update({
        where: { id: versionId },
        data: {
          processingStatus: ResumeProcessingStatus.FAILED,
          processingError: msg,
        },
      });
      await this.notifications.createInApp({
        userId: candidateUserId,
        type: 'RESUME_FAILED',
        title: 'Resume Analysis Failed',
        message: `We could not automatically parse "${version.fileName}". You can retry or enter details manually.`,
        link: '/candidate/resumes',
      });
    }
  }

  async listMyResumes(userId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');

    return this.prisma.resume.findMany({
      where: { candidateProfileId: profile.id },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: { extraction: true },
        },
      },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getResumeById(userId: string, role: UserRole, resumeId: string) {
    const resume = await this.prisma.resume.findUnique({
      where: { id: resumeId },
      include: {
        candidateProfile: true,
        versions: {
          orderBy: { versionNumber: 'desc' },
          include: { extraction: true },
        },
      },
    });
    if (!resume) throw new NotFoundException('Resume not found');

    if (role === UserRole.CANDIDATE && resume.candidateProfile.userId !== userId) {
      throw new ForbiddenException('Unauthorized to access this resume');
    }

    return resume;
  }

  async getSignedDownloadUrl(userId: string, role: UserRole, resumeId: string, companyId?: string | null) {
    const resume = await this.getResumeById(userId, role, resumeId);
    if (role === UserRole.RECRUITER) {
      // Verify candidate applied to at least one job owned by recruiter's company
      const hasApp = await this.prisma.application.findFirst({
        where: {
          candidateProfileId: resume.candidateProfileId,
          job: { companyId: companyId ?? '__none__' },
        },
      });
      if (!hasApp) {
        throw new ForbiddenException('Recruiter does not have access to this candidate resume');
      }
    }
    const latest = resume.versions[0];
    if (!latest) throw new NotFoundException('No resume file version found');
    const token = this.storageService.generateSignedToken(latest.storageKey, 300);
    return {
      fileName: latest.fileName,
      downloadUrl: `/api/v1/resumes/download/${token}`,
      expiresInSeconds: 300,
    };
  }

  async streamBySignedToken(token: string) {
    const storageKey = this.storageService.verifySignedToken(token);
    const buffer = await this.storageService.readFileBuffer(storageKey);
    return { buffer, fileName: storageKey.split('/').pop() ?? 'resume.pdf' };
  }

  async setDefaultResume(userId: string, resumeId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    const resume = await this.prisma.resume.findUnique({ where: { id: resumeId } });
    if (!resume || resume.candidateProfileId !== profile.id) {
      throw new ForbiddenException('Unauthorized');
    }

    await this.prisma.$transaction([
      this.prisma.resume.updateMany({
        where: { candidateProfileId: profile.id },
        data: { isDefault: false },
      }),
      this.prisma.resume.update({
        where: { id: resumeId },
        data: { isDefault: true },
      }),
    ]);

    return { success: true };
  }

  async reprocessResume(userId: string, resumeId: string) {
    const resume = await this.getResumeById(userId, UserRole.CANDIDATE, resumeId);
    const latest = resume.versions[0];
    if (!latest) throw new NotFoundException('No resume version found');
    void this.processResumeVersion(latest.id, userId);
    return { queued: true, versionId: latest.id };
  }

  async updateExtraction(
    userId: string,
    resumeId: string,
    data: { extractedName?: string; extractedEmail?: string; summary?: string; totalExperienceYears?: number },
  ) {
    const resume = await this.getResumeById(userId, UserRole.CANDIDATE, resumeId);
    const latest = resume.versions[0];
    if (!latest) throw new NotFoundException('No resume version found');

    return this.prisma.resumeExtraction.update({
      where: { resumeVersionId: latest.id },
      data: { ...data, needsManualReview: false },
    });
  }

  async deleteResume(userId: string, resumeId: string) {
    const resume = await this.getResumeById(userId, UserRole.CANDIDATE, resumeId);
    for (const v of resume.versions) {
      await this.storageService.deleteFile(v.storageKey);
    }
    await this.prisma.resume.delete({ where: { id: resumeId } });
    return { deleted: true };
  }
}
