import { Body, Controller, Get, Patch, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApplicationStatus, UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { RecruitersService } from './recruiters.service';

@ApiTags('Recruiters')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.RECRUITER)
@Controller('recruiters')
export class RecruitersController {
  constructor(private readonly recruitersService: RecruitersService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get recruiter dashboard metrics from database' })
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.recruitersService.getDashboard(user.companyId);
  }

  @Get('jobs')
  @ApiOperation({ summary: 'List all jobs belonging to recruiter company' })
  jobs(@CurrentUser() user: AuthenticatedUser) {
    return this.recruitersService.listCompanyJobs(user.companyId);
  }

  @Get('applicants')
  @ApiOperation({ summary: 'List all applicants across company jobs' })
  applicants(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: ApplicationStatus,
  ) {
    return this.recruitersService.listCompanyApplicants(user.companyId, status);
  }

  @Get('company')
  @ApiOperation({ summary: 'Get recruiter company profile' })
  getCompany(@CurrentUser() user: AuthenticatedUser) {
    return this.recruitersService.getCompany(user.companyId);
  }

  @Patch('company')
  @ApiOperation({ summary: 'Update recruiter company profile' })
  updateCompany(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      name?: string;
      description?: string;
      industry?: string;
      website?: string;
      companySize?: string;
      headquarters?: string;
      locations?: string[];
    },
  ) {
    return this.recruitersService.updateCompany(user.companyId, body);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Get recruitment analytics with date range filter' })
  analytics(@CurrentUser() user: AuthenticatedUser, @Query('days') days?: string) {
    return this.recruitersService.getAnalytics(user.companyId, days ? Number(days) : 30);
  }
}
