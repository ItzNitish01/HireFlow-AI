import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Response } from 'express';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ResumesService } from './resumes.service';

@ApiTags('Resumes')
@Controller('resumes')
export class ResumesController {
  constructor(private readonly resumesService: ResumesService) {}

  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  @ApiOperation({ summary: 'Upload a PDF resume and trigger AI extraction' })
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('title') title?: string,
    @Body('resumeId') resumeId?: string,
  ) {
    return this.resumesService.uploadResume(user.id, file, title, resumeId);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List candidate resumes and versions' })
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.resumesService.listMyResumes(user.id);
  }

  @Get('download/:token')
  @ApiOperation({ summary: 'Download resume via short-lived signed token' })
  async downloadSigned(@Param('token') token: string, @Res() res: Response) {
    const { buffer, fileName } = await this.resumesService.streamBySignedToken(token);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.send(buffer);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get resume details' })
  getOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.resumesService.getResumeById(user.id, user.role, id);
  }

  @Get(':id/download')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get short-lived signed download URL for resume' })
  getDownloadUrl(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.resumesService.getSignedDownloadUrl(user.id, user.role, id, user.companyId);
  }

  @Patch(':id/default')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Set default resume' })
  setDefault(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.resumesService.setDefaultResume(user.id, id);
  }

  @Post(':id/reprocess')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Re-run AI parsing on latest resume version' })
  reprocess(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.resumesService.reprocessResume(user.id, id);
  }

  @Patch(':id/extraction')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Correct extracted resume fields' })
  updateExtraction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      extractedName?: string;
      extractedEmail?: string;
      summary?: string;
      totalExperienceYears?: number;
    },
  ) {
    return this.resumesService.updateExtraction(user.id, id, body);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CANDIDATE)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete resume and stored files' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.resumesService.deleteResume(user.id, id);
  }
}
