import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AiProviderController } from './ai-provider.controller';
import { AiProviderService } from './ai-provider.service';
import { IntegrationsRepository } from './integrations.repository';
import { OAuthController } from './oauth.controller';
import { OAuthService } from './oauth.service';
import { PreferencesController } from './preferences.controller';
import { PreferencesService } from './preferences.service';

@Module({
  imports: [AuthModule],
  controllers: [OAuthController, AiProviderController, PreferencesController],
  providers: [
    IntegrationsRepository,
    OAuthService,
    AiProviderService,
    PreferencesService,
  ],
  exports: [AiProviderService, IntegrationsRepository],
})
export class IntegrationsModule {}
