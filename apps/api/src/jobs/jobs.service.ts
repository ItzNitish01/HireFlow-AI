import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { JobStatus, Prisma, SkillCategory } from '@prisma/client';
import { AiClientService } from '../ai/ai-client.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateJobDto, SearchJobsQueryDto, UpdateJobDto } from './dto/job.dto';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiClient: AiClientService,
  ) {}

  async searchPublicJobs(query: SearchJobsQueryDto) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 12, 50);
    const skip = (page - 1) * limit;

    const where: Prisma.JobWhereInput = {
      status: JobStatus.PUBLISHED,
    };

    if (query.q?.trim()) {
      const q = query.q.trim();
      where.OR = [
        { title: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { company: { name: { contains: q, mode: 'insensitive' } } },
        { skills: { some: { skill: { name: { contains: q, mode: 'insensitive' } } } } },
      ];
    }

    if (query.location?.trim()) {
      where.location = { contains: query.location.trim(), mode: 'insensitive' };
    }
    if (query.employmentType) where.employmentType = query.employmentType;
    if (query.workMode) where.workMode = query.workMode;
    if (query.salaryMin !== undefined) {
      where.salaryMax = { gte: query.salaryMin };
    }
    if (query.maxExperienceYears !== undefined) {
      where.OR = [
        ...(where.OR ?? []),
        { experienceMinYears: null },
        { experienceMinYears: { lte: query.maxExperienceYears } },
      ];
    }
    if (query.skill?.trim()) {
      where.skills = {
        some: {
          skill: {
            normalizedName: { contains: query.skill.trim().toLowerCase() },
          },
        },
      };
    }

    const [items, total] = await Promise.all([
      this.prisma.job.findMany({
        where,
        include: {
          company: { select: { id: true, name: true, slug: true, logoUrl: true, headquarters: true } },
          skills: { include: { skill: true } },
          _count: { select: { applications: true } },
        },
        orderBy: { publishedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.job.count({ where }),
    ]);

    return {
      items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  async getPublicJobById(id: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        company: true,
        skills: { include: { skill: true } },
        _count: { select: { applications: true } },
      },
    });
    if (!job) throw new NotFoundException('Job not found');
    return job;
  }

  private async syncJobSkills(jobId: string, required: string[] = [], preferred: string[] = []) {
    await this.prisma.jobSkill.deleteMany({ where: { jobId } });

    const addSkill = async (raw: string, isRequired: boolean) => {
      const name = raw.trim();
      if (!name) return;
      const normalizedName = name.toLowerCase();
      const skill = await this.prisma.skill.upsert({
        where: { normalizedName },
        update: {},
        create: { name, normalizedName, category: SkillCategory.DOMAIN_SKILLS },
      });
      await this.prisma.jobSkill.upsert({
        where: { jobId_skillId: { jobId, skillId: skill.id } },
        update: { isRequired },
        create: { jobId, skillId: skill.id, isRequired },
      });
    };

    for (const r of required) await addSkill(r, true);
    for (const p of preferred) await addSkill(p, false);
  }

  async createJob(userId: string, companyId: string | null | undefined, dto: CreateJobDto) {
    if (!companyId) {
      throw new ForbiddenException('Recruiter must belong to a company to create jobs');
    }

    const job = await this.prisma.job.create({
      data: {
        companyId,
        createdById: userId,
        title: dto.title.trim(),
        department: dto.department,
        employmentType: dto.employmentType,
        workMode: dto.workMode,
        location: dto.location,
        salaryMin: dto.salaryMin,
        salaryMax: dto.salaryMax,
        experienceMinYears: dto.experienceMinYears,
        experienceMaxYears: dto.experienceMaxYears,
        description: dto.description,
        responsibilities: dto.responsibilities,
        educationRequirement: dto.educationRequirement,
        openings: dto.openings ?? 1,
        applicationDeadline: dto.applicationDeadline ? new Date(dto.applicationDeadline) : null,
        screeningQuestions: dto.screeningQuestions
          ? (dto.screeningQuestions as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        status: JobStatus.DRAFT,
      },
    });

    await this.syncJobSkills(job.id, dto.requiredSkills, dto.preferredSkills);
    return this.getPublicJobById(job.id);
  }

  private async verifyCompanyJob(jobId: string, companyId?: string | null) {
    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { skills: { include: { skill: true } } },
    });
    if (!job) throw new NotFoundException('Job not found');
    if (!companyId || job.companyId !== companyId) {
      throw new ForbiddenException('You do not have permission to manage this job');
    }
    return job;
  }

  async updateJob(jobId: string, companyId: string | null | undefined, dto: UpdateJobDto) {
    await this.verifyCompanyJob(jobId, companyId);
    await this.prisma.job.update({
      where: { id: jobId },
      data: {
        title: dto.title.trim(),
        department: dto.department,
        employmentType: dto.employmentType,
        workMode: dto.workMode,
        location: dto.location,
        salaryMin: dto.salaryMin,
        salaryMax: dto.salaryMax,
        experienceMinYears: dto.experienceMinYears,
        experienceMaxYears: dto.experienceMaxYears,
        description: dto.description,
        responsibilities: dto.responsibilities,
        educationRequirement: dto.educationRequirement,
        openings: dto.openings ?? 1,
        applicationDeadline: dto.applicationDeadline ? new Date(dto.applicationDeadline) : null,
        screeningQuestions: dto.screeningQuestions
          ? (dto.screeningQuestions as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
      },
    });
    await this.syncJobSkills(jobId, dto.requiredSkills, dto.preferredSkills);
    return this.getPublicJobById(jobId);
  }

  async publishJob(jobId: string, companyId?: string | null) {
    const job = await this.verifyCompanyJob(jobId, companyId);
    if (!job.title || !job.description || !job.location) {
      throw new BadRequestException('Title, description, and location are required before publishing');
    }

    // Call AI service to analyze job and extract seniority/category + embedding (non-blocking fallback on failure)
    let seniorityLevel = job.seniorityLevel;
    let jobCategory = job.jobCategory;
    let embedding: number[] | null = null;
    try {
      const analysis = await this.aiClient.analyzeJob({
        title: job.title,
        description: job.description,
        responsibilities: job.responsibilities,
        required_skills: job.skills.filter((s) => s.isRequired).map((s) => s.skill.name),
        preferred_skills: job.skills.filter((s) => !s.isRequired).map((s) => s.skill.name),
        min_experience_years: job.experienceMinYears,
        education_requirement: job.educationRequirement,
      });
      seniorityLevel = analysis.seniority_level;
      jobCategory = analysis.job_category;
      embedding = analysis.embedding;
    } catch {
      this.logger.warn(`AI job analysis unavailable for job ${jobId}; publishing with existing metadata`);
    }

    const updated = await this.prisma.job.update({
      where: { id: jobId },
      data: {
        status: JobStatus.PUBLISHED,
        publishedAt: job.publishedAt ?? new Date(),
        seniorityLevel,
        jobCategory,
      },
      include: { company: true, skills: { include: { skill: true } } },
    });

    if (embedding?.length) {
      const vectorLiteral = `[${embedding.join(',')}]`;
      await this.prisma.$executeRaw`
        UPDATE "Job" SET embedding = ${vectorLiteral}::vector WHERE id = ${jobId}
      `;
    }

    return updated;
  }

  async semanticSearch(q: string, limit = 12) {
    const cleanQuery = q.trim();
    if (!cleanQuery) {
      return this.searchPublicJobs({ page: 1, limit });
    }

    try {
      const embedding = await this.aiClient.generateEmbedding(cleanQuery);
      const vectorLiteral = `[${embedding.join(',')}]`;

      const ranked = await this.prisma.$queryRaw<Array<{ id: string; similarity: number }>>`
        SELECT id, 1 - (embedding <=> ${vectorLiteral}::vector) AS similarity
        FROM "Job"
        WHERE status = 'PUBLISHED' AND embedding IS NOT NULL
        ORDER BY embedding <=> ${vectorLiteral}::vector ASC
        LIMIT ${Math.min(limit, 50)}
      `;

      if (ranked.length > 0) {
        const scoreMap = new Map(ranked.map((r) => [r.id, Math.max(0, Math.round(r.similarity * 100))]));
        const jobs = await this.prisma.job.findMany({
          where: { id: { in: ranked.map((r) => r.id) } },
          include: {
            company: { select: { id: true, name: true, slug: true, logoUrl: true, headquarters: true } },
            skills: { include: { skill: true } },
            _count: { select: { applications: true } },
          },
        });

        const byId = new Map(jobs.map((j) => [j.id, j]));
        const items = ranked
          .map((r) => {
            const job = byId.get(r.id);
            return job ? { ...job, semanticSimilarity: scoreMap.get(r.id) ?? 0 } : null;
          })
          .filter(Boolean);

        return {
          items,
          mode: 'pgvector',
          meta: { page: 1, limit, total: items.length, totalPages: 1 },
        };
      }
    } catch (err) {
      this.logger.warn(`pgvector semantic search fallback to keyword search: ${(err as Error).message}`);
    }

    const fallback = await this.searchPublicJobs({ q: cleanQuery, page: 1, limit });
    return { ...fallback, mode: 'keyword-fallback' };
  }

  async sandboxMatch(jobId: string, resumeText: string) {
    if (!resumeText?.trim() || resumeText.trim().length < 20) {
      throw new BadRequestException('Please provide at least 20 characters of resume text.');
    }

    const job = await this.prisma.job.findUnique({
      where: { id: jobId },
      include: { skills: { include: { skill: true } } },
    });
    if (!job || job.status !== JobStatus.PUBLISHED) {
      throw new NotFoundException('Published job not found');
    }

    const parsed = await this.aiClient.parseResumeText(resumeText.trim());
    const extractedSkills = parsed.skills.map((s) => s.name);
    const eduList = parsed.education
      .map((e) => [e['degree'], e['field_of_study'], e['institution']].filter(Boolean).join(' '))
      .filter(Boolean);

    const match = await this.aiClient.matchCandidateJob({
      candidate_skills: extractedSkills,
      candidate_experience_years: parsed.total_experience_years,
      candidate_education: eduList,
      candidate_summary: parsed.summary ?? resumeText.slice(0, 800),
      job_title: job.title,
      job_description: job.description,
      job_required_skills: job.skills.filter((s) => s.isRequired).map((s) => s.skill.name),
      job_preferred_skills: job.skills.filter((s) => !s.isRequired).map((s) => s.skill.name),
      job_min_experience_years: job.experienceMinYears,
      job_education_requirement: job.educationRequirement,
    });

    return {
      parsedSkills: extractedSkills,
      experienceYears: parsed.total_experience_years,
      provider: match.provider,
      match,
    };
  }

  async pauseJob(jobId: string, companyId?: string | null) {
    await this.verifyCompanyJob(jobId, companyId);
    return this.prisma.job.update({
      where: { id: jobId },
      data: { status: JobStatus.PAUSED },
    });
  }

  async closeJob(jobId: string, companyId?: string | null) {
    await this.verifyCompanyJob(jobId, companyId);
    return this.prisma.job.update({
      where: { id: jobId },
      data: { status: JobStatus.CLOSED, closedAt: new Date() },
    });
  }

  async duplicateJob(jobId: string, userId: string, companyId?: string | null) {
    const job = await this.verifyCompanyJob(jobId, companyId);
    const copy = await this.prisma.job.create({
      data: {
        companyId: job.companyId,
        createdById: userId,
        title: `${job.title} (Copy)`,
        department: job.department,
        employmentType: job.employmentType,
        workMode: job.workMode,
        location: job.location,
        salaryMin: job.salaryMin,
        salaryMax: job.salaryMax,
        experienceMinYears: job.experienceMinYears,
        experienceMaxYears: job.experienceMaxYears,
        description: job.description,
        responsibilities: job.responsibilities,
        educationRequirement: job.educationRequirement,
        openings: job.openings,
        status: JobStatus.DRAFT,
      },
    });
    const req = job.skills.filter((s) => s.isRequired).map((s) => s.skill.name);
    const pref = job.skills.filter((s) => !s.isRequired).map((s) => s.skill.name);
    await this.syncJobSkills(copy.id, req, pref);
    return this.getPublicJobById(copy.id);
  }

  async deleteDraftJob(jobId: string, companyId?: string | null) {
    const job = await this.verifyCompanyJob(jobId, companyId);
    if (job.status !== JobStatus.DRAFT) {
      throw new BadRequestException('Only draft jobs can be deleted');
    }
    await this.prisma.job.delete({ where: { id: jobId } });
    return { deleted: true };
  }

  async saveJob(userId: string, jobId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    const job = await this.prisma.job.findUnique({ where: { id: jobId } });
    if (!job || job.status !== JobStatus.PUBLISHED) {
      throw new NotFoundException('Published job not found');
    }
    try {
      return await this.prisma.savedJob.create({
        data: { candidateProfileId: profile.id, jobId },
      });
    } catch {
      throw new ConflictException('Job is already saved');
    }
  }

  async unsaveJob(userId: string, jobId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    await this.prisma.savedJob.deleteMany({
      where: { candidateProfileId: profile.id, jobId },
    });
    return { removed: true };
  }

  async listSavedJobs(userId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Candidate profile not found');
    return this.prisma.savedJob.findMany({
      where: { candidateProfileId: profile.id },
      include: {
        job: {
          include: {
            company: { select: { id: true, name: true, logoUrl: true, slug: true } },
            skills: { include: { skill: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async reportJob(jobId: string, reason: string) {
    return this.prisma.job.update({
      where: { id: jobId },
      data: { isReported: true, reportReason: reason },
    });
  }
}
