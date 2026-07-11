import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../database/base.repository';
import { DatabaseService } from '../database/database.service';
import { randomUUID } from 'crypto';

export interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  is_read: boolean;
  created_at: Date;
}

@Injectable()
export class NotificationsRepository extends BaseRepository {
  private schemaReady = false;

  constructor(database: DatabaseService) {
    super(database);
  }

  async ensureSchema() {
    if (this.schemaReady) return;

    await this.database.query(`
      create table if not exists notifications (
        id text primary key,
        user_id text not null references users(id) on delete cascade,
        title text not null,
        message text not null,
        type text not null default 'info',
        is_read boolean not null default false,
        created_at timestamptz not null default now()
      )
    `);

    this.schemaReady = true;
  }

  async createNotification(
    userId: string,
    title: string,
    message: string,
    type: 'info' | 'success' | 'warning' | 'error',
  ): Promise<NotificationRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<NotificationRecord>(
      `
        insert into notifications (id, user_id, title, message, type)
        values ($1, $2, $3, $4, $5)
        returning *
      `,
      [id, userId, title, message, type],
    );
    return result.rows[0];
  }

  async listNotifications(userId: string): Promise<NotificationRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<NotificationRecord>(
      'select * from notifications where user_id = $1 order by created_at desc limit 50',
      [userId],
    );
    return result.rows;
  }

  async markAsRead(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'update notifications set is_read = true where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'update notifications set is_read = true where user_id = $1',
      [userId],
    );
  }
}
