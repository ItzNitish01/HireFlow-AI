import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CreateJobDto, SearchJobsQueryDto, UpdateJobDto } from './dto/job.dto';
import { JobsService } from './jobs.service';

@ApiTags('Jobs')
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  @ApiOperation({ summary: 'Search published jobs with filters and pagination' })
  search(@Query() query: SearchJobsQueryDto) {
    return this.jobsService.searchPublicJobs(query);
  }

  @Get('semantic')
  @ApiOperation({ summary: 'Semantic pgvector job search using natural-language embeddings' })
  semanticSearch(@Query('q') q = '', @Query('limit') limit?: string) {
    return this.jobsService.semanticSearch(q, limit ? Number(limit) : 12);
  }

  @Get('saved/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List saved jobs for authenticated candidate' })
  listSaved(@CurrentUser() user: AuthenticatedUser) {
    return this.jobsService.listSavedJobs(user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get job details by ID' })
  getOne(@Param('id') id: string) {
    return this.jobsService.getPublicJobById(id);
  }

  @Post(':id/sandbox-match')
  @ApiOperation({ summary: 'Public AI resume-to-job match sandbox (no login required)' })
  sandboxMatch(@Param('id') id: string, @Body() body: { resumeText: string }) {
    return this.jobsService.sandboxMatch(id, body.resumeText);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new job posting (draft)' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateJobDto) {
    return this.jobsService.createJob(user.id, user.companyId, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a job posting' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateJobDto,
  ) {
    return this.jobsService.updateJob(id, user.companyId, dto);
  }

  @Post(':id/publish')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publish a job posting and run AI job analysis' })
  publish(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jobsService.publishJob(id, user.companyId);
  }

  @Post(':id/pause')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Pause a published job' })
  pause(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jobsService.pauseJob(id, user.companyId);
  }

  @Post(':id/close')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Close a job posting' })
  close(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jobsService.closeJob(id, user.companyId);
  }

  @Post(':id/duplicate')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Duplicate a job posting as a new draft' })
  duplicate(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jobsService.duplicateJob(id, user.id, user.companyId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.RECRUITER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a draft job posting' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jobsService.deleteDraftJob(id, user.companyId);
  }

  @Post(':id/save')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Save a job for later' })
  save(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jobsService.saveJob(user.id, id);
  }

  @Delete(':id/save')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Remove a saved job' })
  unsave(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.jobsService.unsaveJob(user.id, id);
  }

  @Post(':id/report')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Report a job posting for admin review' })
  report(@Param('id') id: string, @Body('reason') reason: string) {
    return this.jobsService.reportJob(id, reason || 'Inappropriate content');
  }
}
