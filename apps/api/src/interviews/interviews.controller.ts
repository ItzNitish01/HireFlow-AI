import { Body, Controller, Delete, Get, Param, Patch, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { InterviewType, UserRole } from '@prisma/client';
import { Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { InterviewsService } from './interviews.service';

@ApiTags('Interviews')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('interviews')
export class InterviewsController {
  constructor(private readonly interviewsService: InterviewsService) {}

  @Post()
  @Roles(UserRole.RECRUITER)
  @ApiOperation({ summary: 'Schedule an interview with conflict detection' })
  schedule(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      applicationId: string;
      interviewType: InterviewType;
      startTime: string;
      endTime: string;
      timezone?: string;
      meetingUrl?: string;
      location?: string;
      notes?: string;
      interviewerIds?: string[];
    },
  ) {
    return this.interviewsService.schedule(user.id, user.companyId, body);
  }

  @Get()
  @ApiOperation({ summary: 'List interviews for current candidate or recruiter company' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.interviewsService.list(user.id, user.role, user.companyId);
  }

  @Patch(':id')
  @Roles(UserRole.RECRUITER)
  @ApiOperation({ summary: 'Reschedule an interview' })
  reschedule(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: { startTime: string; endTime: string; meetingUrl?: string; notes?: string },
  ) {
    return this.interviewsService.reschedule(user.id, user.companyId, id, body);
  }

  @Delete(':id')
  @Roles(UserRole.RECRUITER)
  @ApiOperation({ summary: 'Cancel an interview' })
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.interviewsService.cancel(user.companyId, id);
  }

  @Get(':id/ics')
  @ApiOperation({ summary: 'Download interview calendar invite (.ics)' })
  async downloadIcs(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { filename, content } = await this.interviewsService.generateIcs(
      user.id,
      user.role,
      user.companyId,
      id,
    );
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(content);
  }
}
