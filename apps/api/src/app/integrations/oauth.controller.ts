import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OAuthService } from './oauth.service';

class UpdateAccountDto {
  @IsOptional()
  @IsString()
  alias?: string;

  @IsBoolean()
  isDefault!: boolean;
}

@Controller('integrations/google')
export class OAuthController {
  constructor(private readonly oauth: OAuthService) {}

  @UseGuards(JwtAuthGuard)
  @Get('accounts')
  list(@CurrentUser('sub') userId: string) {
    return this.oauth.listAccounts(userId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('connect')
  start(@CurrentUser('sub') userId: string) {
    return this.oauth.createAuthorizationUrl(userId);
  }

  // Public — Google redirects here as a browser request (no Authorization header).
  // The userId is verified via the signed `state` param embedded during /connect.
  @Get('callback')
  async callback(
    @Query('code') code: string,
    @Query('state') state: string,
    @Res() response: Response,
  ) {
    await this.oauth.handleCallback(code, state);
    response.redirect(
      'http://localhost:4200/settings/connected-accounts?connected=google',
    );
  }

  @UseGuards(JwtAuthGuard)
  @Patch('accounts/:id')
  update(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() body: UpdateAccountDto,
  ) {
    return this.oauth.updateAccount(
      userId,
      id,
      body.alias ?? null,
      body.isDefault,
    );
  }

  @UseGuards(JwtAuthGuard)
  @Delete('accounts/:id')
  remove(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.oauth.disconnect(userId, id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('accounts/:id/check')
  check(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.oauth.checkAccount(userId, id);
  }
}
