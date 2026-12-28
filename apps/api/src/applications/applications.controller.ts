import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApplicationStatus, UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ApplicationsService } from './applications.service';

@ApiTags('Applications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Post()
  @Roles(UserRole.CANDIDATE)
  @ApiOperation({ summary: 'Submit a job application' })
  apply(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      jobId: string;
      resumeVersionId?: string;
      coverLetter?: string;
      screeningAnswers?: Record<string, string>;
    },
  ) {
    return this.applicationsService.apply(user.id, body);
  }

  @Get('me')
  @Roles(UserRole.CANDIDATE)
  @ApiOperation({ summary: 'List candidate applications' })
  listMine(@CurrentUser() user: AuthenticatedUser) {
    return this.applicationsService.listMyApplications(user.id);
  }

  @Get('job/:jobId')
  @Roles(UserRole.RECRUITER)
  @ApiOperation({ summary: 'List applicants for a recruiter job' })
  listForJob(@CurrentUser() user: AuthenticatedUser, @Param('jobId') jobId: string) {
    return this.applicationsService.listJobApplicants(jobId, user.companyId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get application details' })
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.getApplicationById(user.id, user.role, id, user.companyId);
  }

  @Patch(':id/withdraw')
  @Roles(UserRole.CANDIDATE)
  @ApiOperation({ summary: 'Withdraw a candidate application' })
  withdraw(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.withdraw(user.id, id);
  }

  @Patch(':id/status')
  @Roles(UserRole.RECRUITER)
  @ApiOperation({ summary: 'Update application pipeline status' })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { status: ApplicationStatus; reason?: string; recruiterFeedback?: string },
  ) {
    return this.applicationsService.updateStatus(
      user.id,
      user.companyId,
      id,
      body.status,
      body.reason,
      body.recruiterFeedback,
    );
  }

  @Post(':id/notes')
  @Roles(UserRole.RECRUITER)
  @ApiOperation({ summary: 'Add private recruiter note to application' })
  addNote(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { content: string; rating?: number },
  ) {
    return this.applicationsService.addRecruiterNote(
      user.id,
      user.companyId,
      id,
      body.content,
      body.rating,
    );
  }

  @Post(':id/match')
  @Roles(UserRole.RECRUITER)
  @ApiOperation({ summary: 'Compute or refresh AI match result for application' })
  recomputeMatch(@Param('id') id: string) {
    return this.applicationsService.computeAndSaveMatch(id);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'List recruiter-candidate messages for an application' })
  listMessages(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.listMessages(user.id, user.role, user.companyId, id);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Send a message in an application thread' })
  sendMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { content: string },
  ) {
    return this.applicationsService.sendMessage(user.id, user.role, user.companyId, id, body.content);
  }

  @Get(':id/career-coach')
  @Roles(UserRole.CANDIDATE)
  @ApiOperation({ summary: 'Get tailored resume bullets and interview prep questions for an application' })
  getCareerCoach(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.applicationsService.getCareerCoach(user.id, id);
  }
}
