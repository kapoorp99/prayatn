import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiService } from './ai.service';
import {
  ProfessionalProfileDto,
  AiPreferencesDto,
} from '@prayatn/shared-types';

@UseGuards(JwtAuthGuard)
@Controller('ai')
export class AiController {
  constructor(private readonly service: AiService) {}

  @Get('profile')
  getProfile(@CurrentUser('sub') userId: string) {
    return this.service.getProfile(userId);
  }

  @Put('profile')
  updateProfile(
    @CurrentUser('sub') userId: string,
    @Body() dto: Partial<ProfessionalProfileDto>,
  ) {
    return this.service.updateProfile(userId, dto);
  }

  @Post('profile/import')
  importFromResume(
    @CurrentUser('sub') userId: string,
    @Body('resumeId') resumeId: string,
  ) {
    return this.service.importFromResume(userId, resumeId);
  }

  @Get('preferences')
  getPreferences(@CurrentUser('sub') userId: string) {
    return this.service.getPreferences(userId);
  }

  @Put('preferences')
  updatePreferences(
    @CurrentUser('sub') userId: string,
    @Body() dto: Partial<AiPreferencesDto>,
  ) {
    return this.service.updatePreferences(userId, dto);
  }

  @Get('activity')
  getActivityHistory(@CurrentUser('sub') userId: string) {
    return this.service.getActivityHistory(userId);
  }

  @Post('resume/optimize')
  optimizeResumeSection(
    @CurrentUser('sub') userId: string,
    @Body('text') text: string,
    @Body('section') section: string,
    @Body('jobDescriptionText') jobDescriptionText?: string,
  ) {
    return this.service.optimizeResumeSection(userId, text, section, jobDescriptionText);
  }

  @Post('outreach/generate')
  generateOutreach(
    @CurrentUser('sub') userId: string,
    @Body('contactName') contactName: string,
    @Body('contactInfo') contactInfo: string,
    @Body('campaignTemplateBody') campaignTemplateBody: string,
    @Body('subjectTemplate') subjectTemplate: string,
  ) {
    return this.service.generateOutreach(
      userId,
      contactName,
      contactInfo,
      campaignTemplateBody,
      subjectTemplate,
    );
  }

  @Post('writing/assist')
  assistWriting(
    @CurrentUser('sub') userId: string,
    @Body('text') text: string,
    @Body('action') action: 'rewrite' | 'grammar' | 'tone' | 'expand' | 'shorten' | 'summarize',
    @Body('targetTone') targetTone?: string,
  ) {
    return this.service.assistWriting(userId, text, action, { targetTone });
  }
}
