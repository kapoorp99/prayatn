import { Body, Controller, Delete, Get, Post, UseGuards } from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AiProviderService } from './ai-provider.service';

class SaveGeminiDto {
  @IsString()
  apiKey!: string;

  @IsOptional()
  @IsString()
  defaultModel?: string;
}

@UseGuards(JwtAuthGuard)
@Controller('integrations/ai')
export class AiProviderController {
  constructor(private readonly ai: AiProviderService) {}

  @Get('gemini')
  get(@CurrentUser('sub') userId: string) {
    return this.ai.getGeminiConfig(userId);
  }

  @Post('gemini')
  save(@CurrentUser('sub') userId: string, @Body() body: SaveGeminiDto) {
    return this.ai.saveGeminiConfig(
      userId,
      body.apiKey,
      body.defaultModel ?? 'gemini-2.5-flash',
    );
  }

  @Post('gemini/test')
  test(@CurrentUser('sub') userId: string, @Body() body: SaveGeminiDto) {
    return this.ai.testGemini(userId, body.apiKey, body.defaultModel);
  }

  @Delete('gemini')
  async remove(@CurrentUser('sub') userId: string) {
    await this.ai.deleteGeminiConfig(userId);
    return { success: true };
  }
}
