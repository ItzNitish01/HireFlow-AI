import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { JobStatus, SkillCategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddSkillsDto,
  CreateEducationDto,
  CreateExperienceDto,
  UpdateCandidateProfileDto,
} from './dto/candidate.dto';

@Injectable()
export class CandidatesService {
  constructor(private readonly prisma: PrismaService) {}

  private computeCompletion(profile: {
    headline: string | null;
    location: string | null;
    summary: string | null;
    yearsOfExperience: number | null;
    skills: unknown[];
    workExperiences: unknown[];
    educations: unknown[];
    resumes: unknown[];
  }): number {
    const checks = [
      Boolean(profile.headline),
      Boolean(profile.location),
      Boolean(profile.summary),
      profile.yearsOfExperience !== null,
      profile.skills.length > 0,
      profile.workExperiences.length > 0,
      profile.educations.length > 0,
      profile.resumes.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }

  async getMyDashboard(userId: string) {
    const profile = await this.getMyProfile(userId);
    const [applications, interviews, savedJobsCount] = await Promise.all([
      this.prisma.application.findMany({
        where: { candidateProfileId: profile.id },
        include: {
          job: { include: { company: true } },
          matchResult: true,
        },
        orderBy: { appliedAt: 'desc' },
      }),
      this.prisma.interview.findMany({
        where: {
          application: { candidateProfileId: profile.id },
          startTime: { gte: new Date() },
          status: { in: ['SCHEDULED', 'RESCHEDULED'] },
        },
        include: { application: { include: { job: { include: { company: true } } } } },
        orderBy: { startTime: 'asc' },
        take: 5,
      }),
      this.prisma.savedJob.count({ where: { candidateProfileId: profile.id } }),
    ]);

    const recommendations = await this.getRecommendations(userId);

    return {
      profileCompletion: profile.completionPercentage,
      stats: {
        totalApplications: applications.length,
        underReview: applications.filter((a) => a.status === 'UNDER_REVIEW').length,
        shortlisted: applications.filter((a) => a.status === 'SHORTLISTED').length,
        upcomingInterviews: interviews.length,
        savedJobs: savedJobsCount,
      },
      recentApplications: applications.slice(0, 5),
      upcomingInterviews: interviews,
      recommendedJobs: recommendations.slice(0, 4),
      latestResume: profile.resumes[0] ?? null,
    };
  }

  async getMyProfile(userId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, email: true, fullName: true, avatarUrl: true } },
        skills: { include: { skill: true } },
        workExperiences: { orderBy: { startDate: 'desc' } },
        educations: { orderBy: { endYear: 'desc' } },
        projects: true,
        certifications: true,
        resumes: {
          include: {
            versions: {
              orderBy: { versionNumber: 'desc' },
              include: { extraction: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!profile) {
      throw new NotFoundException('Candidate profile not found');
    }
    return {
      ...profile,
      completionPercentage: this.computeCompletion(profile),
    };
  }

  async updateMyProfile(userId: string, dto: UpdateCandidateProfileDto) {
    const { fullName, ...profileData } = dto;
    await this.prisma.$transaction(async (tx) => {
      if (fullName) {
        await tx.user.update({
          where: { id: userId },
          data: { fullName: fullName.trim() },
        });
      }
      await tx.candidateProfile.update({
        where: { userId },
        data: profileData,
      });
    });
    return this.getMyProfile(userId);
  }

  async syncSkills(userId: string, dto: AddSkillsDto) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');

    for (const raw of dto.skills) {
      const name = raw.trim();
      if (!name) continue;
      const normalized = name.toLowerCase();
      const skill = await this.prisma.skill.upsert({
        where: { normalizedName: normalized },
        update: {},
        create: { name, normalizedName: normalized, category: SkillCategory.DOMAIN_SKILLS },
      });
      await this.prisma.candidateSkill.upsert({
        where: {
          candidateProfileId_skillId: {
            candidateProfileId: profile.id,
            skillId: skill.id,
          },
        },
        update: {},
        create: { candidateProfileId: profile.id, skillId: skill.id },
      });
    }
    return this.getMyProfile(userId);
  }

  async addExperience(userId: string, dto: CreateExperienceDto) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    return this.prisma.workExperience.create({
      data: {
        candidateProfileId: profile.id,
        companyName: dto.companyName,
        jobTitle: dto.jobTitle,
        location: dto.location,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : null,
        isCurrent: dto.isCurrent ?? false,
        description: dto.description,
      },
    });
  }

  async removeExperience(userId: string, experienceId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    const exp = await this.prisma.workExperience.findUnique({ where: { id: experienceId } });
    if (!exp || exp.candidateProfileId !== profile.id) {
      throw new ForbiddenException('Cannot delete this experience record');
    }
    await this.prisma.workExperience.delete({ where: { id: experienceId } });
    return { deleted: true };
  }

  async addEducation(userId: string, dto: CreateEducationDto) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    return this.prisma.education.create({
      data: {
        candidateProfileId: profile.id,
        institution: dto.institution,
        degree: dto.degree,
        fieldOfStudy: dto.fieldOfStudy,
        startYear: dto.startYear,
        endYear: dto.endYear,
      },
    });
  }

  async removeEducation(userId: string, educationId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    const edu = await this.prisma.education.findUnique({ where: { id: educationId } });
    if (!edu || edu.candidateProfileId !== profile.id) {
      throw new ForbiddenException('Cannot delete this education record');
    }
    await this.prisma.education.delete({ where: { id: educationId } });
    return { deleted: true };
  }

  async getRecommendations(userId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { userId },
      include: { skills: { include: { skill: true } } },
    });
    if (!profile) throw new NotFoundException('Candidate profile not found');

    const candidateSkillNames = new Set(profile.skills.map((s) => s.skill.normalizedName));

    const jobs = await this.prisma.job.findMany({
      where: {
        status: JobStatus.PUBLISHED,
        id: { notIn: profile.dismissedJobIds },
      },
      include: {
        company: { select: { id: true, name: true, logoUrl: true, slug: true } },
        skills: { include: { skill: true } },
      },
      orderBy: { publishedAt: 'desc' },
      take: 30,
    });

    const ranked = jobs.map((job) => {
      const matched = job.skills
        .filter((js) => candidateSkillNames.has(js.skill.normalizedName))
        .map((js) => js.skill.name);
      const totalSkills = job.skills.length || 1;
      const skillScore = Math.round((matched.length / totalSkills) * 100);
      const reason =
        matched.length > 0
          ? `Recommended because this position requires ${matched.slice(0, 3).join(', ')}, which match your profile.`
          : `Recommended based on your ${profile.headline || 'engineering'} background and active openings.`;
      return {
        ...job,
        matchPreviewScore: matched.length > 0 ? Math.max(45, skillScore) : 40,
        matchedSkills: matched,
        reason,
      };
    });

    return ranked.sort((a, b) => b.matchPreviewScore - a.matchPreviewScore).slice(0, 10);
  }

  async dismissRecommendation(userId: string, jobId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    const updatedIds = Array.from(new Set([...profile.dismissedJobIds, jobId]));
    await this.prisma.candidateProfile.update({
      where: { id: profile.id },
      data: { dismissedJobIds: updatedIds },
    });
    return { dismissed: true };
  }
}
