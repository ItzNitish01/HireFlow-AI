import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResumeProcessingStatus, UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Get platform-wide statistics and AI failure counts' })
  async overview() {
    const [
      totalUsers,
      totalCompanies,
      totalJobs,
      totalApplications,
      reportedJobs,
      aiFailures,
      auditLogs,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.company.count(),
      this.prisma.job.count(),
      this.prisma.application.count(),
      this.prisma.job.findMany({ where: { isReported: true }, include: { company: true } }),
      this.prisma.resumeVersion.findMany({
        where: { processingStatus: ResumeProcessingStatus.FAILED },
        orderBy: { updatedAt: 'desc' },
        take: 20,
      }),
      this.prisma.auditLog.findMany({
        include: { user: { select: { id: true, email: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
    ]);

    return {
      stats: {
        totalUsers,
        totalCompanies,
        totalJobs,
        totalApplications,
        reportedJobsCount: reportedJobs.length,
        aiFailuresCount: aiFailures.length,
      },
      reportedJobs,
      aiFailures,
      auditLogs,
    };
  }

  @Get('users')
  @ApiOperation({ summary: 'List users for platform administration' })
  listUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        emailVerified: true,
        createdAt: true,
        lastLoginAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Patch('users/:id/status')
  @ApiOperation({ summary: 'Suspend or activate a user account' })
  async toggleUserStatus(
    @CurrentUser() admin: AuthenticatedUser,
    @Param('id') userId: string,
    @Body('isActive') isActive: boolean,
  ) {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: { id: true, email: true, isActive: true },
    });

    await this.prisma.auditLog.create({
      data: {
        userId: admin.id,
        action: isActive ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
        entityType: 'User',
        entityId: userId,
      },
    });

    return updated;
  }

  @Get('companies')
  @ApiOperation({ summary: 'List registered companies' })
  listCompanies() {
    return this.prisma.company.findMany({
      include: { _count: { select: { jobs: true, members: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }
}
