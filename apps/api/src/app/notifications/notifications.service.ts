import { Injectable, OnModuleInit } from '@nestjs/common';
import { NotificationsRepository, NotificationRecord } from './notifications.repository';
import { EventBusService } from '../events/event-bus.service';

@Injectable()
export class NotificationsService implements OnModuleInit {
  constructor(
    private readonly repo: NotificationsRepository,
    private readonly eventBus: EventBusService,
  ) {}

  onModuleInit() {
    // Subscribe to reply received events
    this.eventBus.subscribe('reply.received', async (event: any) => {
      try {
        const { userId, contactName } = event.payload;
        await this.createNotification(
          userId,
          'New Reply Received',
          `New email reply received from ${contactName}!`,
          'success',
        );
      } catch (err) {
        console.error('Failed to handle reply.received event for notifications', err);
      }
    });

    // Subscribe to failed emails events
    this.eventBus.subscribe('email.failed', async (event: any) => {
      try {
        const { userId, contactName, error } = event.payload;
        await this.createNotification(
          userId,
          'Outreach Delivery Failed',
          `Outreach email to ${contactName} failed: ${error}`,
          'error',
        );
      } catch (err) {
        console.error('Failed to handle email.failed event for notifications', err);
      }
    });

    // Subscribe to campaign completed events
    this.eventBus.subscribe('campaign.completed', async (event: any) => {
      try {
        const { userId, campaignName } = event.payload;
        await this.createNotification(
          userId,
          'Campaign Completed',
          `Outreach campaign "${campaignName}" has finished sending all emails.`,
          'success',
        );
      } catch (err) {
        console.error('Failed to handle campaign.completed event for notifications', err);
      }
    });

    // Subscribe to AI personalization or resume optimization tasks
    this.eventBus.subscribe('ai.task_completed', async (event: any) => {
      try {
        const { userId, taskName } = event.payload;
        await this.createNotification(
          userId,
          'AI Task Completed',
          `AI task "${taskName}" completed successfully.`,
          'info',
        );
      } catch (err) {
        console.error('Failed to handle ai.task_completed event for notifications', err);
      }
    });
  }

  async createNotification(
    userId: string,
    title: string,
    message: string,
    type: 'info' | 'success' | 'warning' | 'error',
  ): Promise<NotificationRecord> {
    return this.repo.createNotification(userId, title, message, type);
  }

  async listNotifications(userId: string): Promise<NotificationRecord[]> {
    return this.repo.listNotifications(userId);
  }

  async markAsRead(userId: string, id: string): Promise<void> {
    await this.repo.markAsRead(userId, id);
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.repo.markAllAsRead(userId);
  }
}
