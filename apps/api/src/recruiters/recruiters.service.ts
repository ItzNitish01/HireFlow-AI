import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ApplicationStatus, JobStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RecruitersService {
  constructor(private readonly prisma: PrismaService) {}

  private requireCompany(companyId?: string | null): string {
    if (!companyId) throw new ForbiddenException('Recruiter is not associated with a company');
    return companyId;
  }

  async getDashboard(companyId?: string | null) {
    const cid = this.requireCompany(companyId);

    const [activeJobs, totalJobs, applications, interviews] = await Promise.all([
      this.prisma.job.count({ where: { companyId: cid, status: JobStatus.PUBLISHED } }),
      this.prisma.job.count({ where: { companyId: cid } }),
      this.prisma.application.findMany({
        where: { job: { companyId: cid } },
        include: {
          job: { select: { id: true, title: true } },
          candidateProfile: {
            include: { user: { select: { id: true, fullName: true, email: true } } },
          },
          matchResult: { select: { score: true } },
        },
        orderBy: { appliedAt: 'desc' },
      }),
      this.prisma.interview.count({
        where: {
          application: { job: { companyId: cid } },
          status: { in: ['SCHEDULED', 'RESCHEDULED'] },
          startTime: { gte: new Date() },
        },
      }),
    ]);

    const totalApplicants = applications.length;
    const newApplicants = applications.filter((a) => a.status === ApplicationStatus.APPLIED).length;
    const shortlisted = applications.filter((a) => a.status === ApplicationStatus.SHORTLISTED).length;
    const hires = applications.filter((a) => a.status === ApplicationStatus.HIRED).length;

    return {
      stats: {
        activeJobs,
        totalJobs,
        totalApplicants,
        newApplicants,
        shortlisted,
        interviewsScheduled: interviews,
        hires,
        shortlistRate: totalApplicants ? Math.round((shortlisted / totalApplicants) * 100) : 0,
        hireRate: totalApplicants ? Math.round((hires / totalApplicants) * 100) : 0,
      },
      recentApplicants: applications.slice(0, 8),
    };
  }

  async listCompanyJobs(companyId?: string | null) {
    const cid = this.requireCompany(companyId);
    return this.prisma.job.findMany({
      where: { companyId: cid },
      include: {
        skills: { include: { skill: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async listCompanyApplicants(companyId?: string | null, status?: ApplicationStatus) {
    const cid = this.requireCompany(companyId);
    return this.prisma.application.findMany({
      where: {
        job: { companyId: cid },
        ...(status ? { status } : {}),
      },
      include: {
        job: { select: { id: true, title: true } },
        candidateProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true, avatarUrl: true } },
            skills: { include: { skill: true } },
          },
        },
        matchResult: true,
      },
      orderBy: { appliedAt: 'desc' },
    });
  }

  async getCompany(companyId?: string | null) {
    const cid = this.requireCompany(companyId);
    const company = await this.prisma.company.findUnique({
      where: { id: cid },
      include: { members: { include: { user: { select: { id: true, fullName: true, email: true } } } } },
    });
    if (!company) throw new NotFoundException('Company not found');
    return company;
  }

  async updateCompany(
    companyId: string | null | undefined,
    data: {
      name?: string;
      description?: string;
      industry?: string;
      website?: string;
      companySize?: string;
      headquarters?: string;
      locations?: string[];
    },
  ) {
    const cid = this.requireCompany(companyId);
    return this.prisma.company.update({
      where: { id: cid },
      data,
    });
  }

  async getAnalytics(companyId?: string | null, days = 30) {
    const cid = this.requireCompany(companyId);
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const [jobs, applications] = await Promise.all([
      this.prisma.job.findMany({
        where: { companyId: cid },
        include: { _count: { select: { applications: true } } },
      }),
      this.prisma.application.findMany({
        where: { job: { companyId: cid }, appliedAt: { gte: since } },
        select: { id: true, status: true, source: true, appliedAt: true, updatedAt: true },
      }),
    ]);

    const pipelineMap: Record<string, number> = {};
    const sourceMap: Record<string, number> = {};
    let hiredTimeSumMs = 0;
    let hiredCount = 0;

    for (const app of applications) {
      pipelineMap[app.status] = (pipelineMap[app.status] ?? 0) + 1;
      sourceMap[app.source] = (sourceMap[app.source] ?? 0) + 1;
      if (app.status === ApplicationStatus.HIRED) {
        hiredTimeSumMs += app.updatedAt.getTime() - app.appliedAt.getTime();
        hiredCount += 1;
      }
    }

    const totalApps = applications.length;
    const shortlisted = pipelineMap[ApplicationStatus.SHORTLISTED] ?? 0;
    const interviewed = pipelineMap[ApplicationStatus.INTERVIEW_SCHEDULED] ?? 0;
    const hired = pipelineMap[ApplicationStatus.HIRED] ?? 0;

    return {
      summary: {
        totalJobPostings: jobs.length,
        activeJobs: jobs.filter((j) => j.status === JobStatus.PUBLISHED).length,
        totalApplicants: totalApps,
        shortlistingRate: totalApps ? Math.round((shortlisted / totalApps) * 100) : 0,
        interviewRate: totalApps ? Math.round((interviewed / totalApps) * 100) : 0,
        hiringRate: totalApps ? Math.round((hired / totalApps) * 100) : 0,
        avgTimeToHireDays: hiredCount
          ? Math.round(hiredTimeSumMs / hiredCount / (1000 * 60 * 60 * 24))
          : 0,
      },
      pipelineDistribution: Object.entries(pipelineMap).map(([status, count]) => ({ status, count })),
      sourceDistribution: Object.entries(sourceMap).map(([source, count]) => ({ source, count })),
      applicationsPerJob: jobs.map((j) => ({
        jobTitle: j.title,
        applications: j._count.applications,
      })),
    };
  }
}
