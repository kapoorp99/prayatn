import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiRepository } from './ai.repository';
import { SecretsModule } from '../secrets/secrets.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [SecretsModule, AuthModule],
  controllers: [AiController],
  providers: [AiService, AiRepository],
  exports: [AiService, AiRepository],
})
export class AiModule {}
