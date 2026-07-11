import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { DatabaseModule } from './database/database.module';
import { EventsModule } from './events/events.module';
import { HealthModule } from './health/health.module';
import { QueueModule } from './queue/queue.module';
import { SetupModule } from './setup/setup.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { SecretsModule } from './secrets/secrets.module';
import { IntegrationsModule } from './integrations/integrations.module';
import { ResumesModule } from './resumes/resumes.module';
import { OutreachModule } from './outreach/outreach.module';
import { AiModule } from './ai/ai.module';
import { NotificationsModule } from './notifications/notifications.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
      } as any,
    }),
    DatabaseModule,
    EventsModule,
    QueueModule,
    HealthModule,
    SetupModule,
    AuthModule,
    UsersModule,
    SecretsModule,
    IntegrationsModule,
    ResumesModule,
    OutreachModule,
    AiModule,
    NotificationsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}

