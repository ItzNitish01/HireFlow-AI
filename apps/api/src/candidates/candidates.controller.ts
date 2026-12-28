import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CandidatesService } from './candidates.service';
import {
  AddSkillsDto,
  CreateEducationDto,
  CreateExperienceDto,
  UpdateCandidateProfileDto,
} from './dto/candidate.dto';

@ApiTags('Candidates')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.CANDIDATE)
@Controller('candidates')
export class CandidatesController {
  constructor(private readonly candidatesService: CandidatesService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Get candidate dashboard metrics and activity' })
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.candidatesService.getMyDashboard(user.id);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated candidate profile' })
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.candidatesService.getMyProfile(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated candidate profile' })
  updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateCandidateProfileDto) {
    return this.candidatesService.updateMyProfile(user.id, dto);
  }

  @Post('skills')
  @ApiOperation({ summary: 'Add or sync candidate skills' })
  syncSkills(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddSkillsDto) {
    return this.candidatesService.syncSkills(user.id, dto);
  }

  @Post('experiences')
  @ApiOperation({ summary: 'Add work experience' })
  addExperience(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateExperienceDto) {
    return this.candidatesService.addExperience(user.id, dto);
  }

  @Delete('experiences/:id')
  @ApiOperation({ summary: 'Delete work experience' })
  removeExperience(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.candidatesService.removeExperience(user.id, id);
  }

  @Post('educations')
  @ApiOperation({ summary: 'Add education record' })
  addEducation(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateEducationDto) {
    return this.candidatesService.addEducation(user.id, dto);
  }

  @Delete('educations/:id')
  @ApiOperation({ summary: 'Delete education record' })
  removeEducation(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.candidatesService.removeEducation(user.id, id);
  }

  @Get('recommendations')
  @ApiOperation({ summary: 'Get personalized job recommendations' })
  recommendations(@CurrentUser() user: AuthenticatedUser) {
    return this.candidatesService.getRecommendations(user.id);
  }

  @Post('recommendations/:jobId/dismiss')
  @ApiOperation({ summary: 'Dismiss a job recommendation' })
  dismissRecommendation(@CurrentUser() user: AuthenticatedUser, @Param('jobId') jobId: string) {
    return this.candidatesService.dismissRecommendation(user.id, jobId);
  }
}
