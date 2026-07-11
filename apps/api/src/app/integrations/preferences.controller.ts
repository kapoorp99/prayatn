import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PreferencesService } from './preferences.service';

class PreferencesDto {
  @IsIn(['system', 'light', 'dark'])
  theme!: 'system' | 'light' | 'dark';
  @IsString() timezone!: string;
  @IsString() language!: string;
  @IsString() dateFormat!: string;
  @IsBoolean() notificationsEnabled!: boolean;
  @IsOptional() @IsString() defaultResumeFolder?: string | null;
  @IsOptional() @IsString() defaultDownloadFolder?: string | null;
}

@UseGuards(JwtAuthGuard)
@Controller('preferences')
export class PreferencesController {
  constructor(private readonly preferences: PreferencesService) {}

  @Get()
  get(@CurrentUser('sub') userId: string) {
    return this.preferences.get(userId);
  }

  @Put()
  save(@CurrentUser('sub') userId: string, @Body() body: PreferencesDto) {
    return this.preferences.save(userId, {
      ...body,
      defaultResumeFolder: body.defaultResumeFolder ?? null,
      defaultDownloadFolder: body.defaultDownloadFolder ?? null,
    });
  }
}
