import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { IntegrationsModule } from '../integrations/integrations.module';
import { SecretsModule } from '../secrets/secrets.module';
import { QueueModule } from '../queue/queue.module';
import { EventsModule } from '../events/events.module';
import { OutreachController } from './outreach.controller';
import { OutreachRepository } from './outreach.repository';
import { OutreachService } from './outreach.service';

@Module({
  imports: [
    AuthModule,
    DatabaseModule,
    SecretsModule,
    IntegrationsModule,
    EventsModule,
    QueueModule,
  ],
  controllers: [OutreachController],
  providers: [OutreachRepository, OutreachService],
  exports: [OutreachService],
})
export class OutreachModule {}
