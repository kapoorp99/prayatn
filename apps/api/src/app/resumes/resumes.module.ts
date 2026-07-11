import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { QueueModule } from '../queue/queue.module';
import { SecretsModule } from '../secrets/secrets.module';
import { ResumesController, JobDescriptionsController, AnalysesController } from './resumes.controller';
import { ResumesRepository } from './resumes.repository';
import { ResumesService } from './resumes.service';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    QueueModule,
    SecretsModule,
    IntegrationsModule,
  ],
  controllers: [
    ResumesController,
    JobDescriptionsController,
    AnalysesController,
  ],
  providers: [ResumesRepository, ResumesService],
  exports: [ResumesService],
})
export class ResumesModule {}
