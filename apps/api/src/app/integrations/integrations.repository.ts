import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { BaseRepository } from '../database/base.repository';
import { DatabaseService } from '../database/database.service';

export interface ConnectedAccountRecord {
  id: string;
  user_id: string;
  provider: 'google';
  provider_account_id: string;
  email: string;
  display_name: string | null;
  picture_url: string | null;
  alias: string | null;
  encrypted_refresh_token: string;
  access_token_expires_at: Date | null;
  scopes: string[];
  status: 'connected' | 'needs_reconnect' | 'error';
  is_default: boolean;
  last_successful_sync_at: Date | null;
  last_health_check_at: Date | null;
  last_error: string | null;
}

@Injectable()
export class IntegrationsRepository extends BaseRepository {
  private schemaReady = false;

  constructor(database: DatabaseService) {
    super(database);
  }

  async ensureSchema() {
    if (this.schemaReady) return;

    await this.database.query(`
      create table if not exists connected_accounts (
        id text primary key,
        user_id text not null references users(id) on delete cascade,
        provider text not null,
        provider_account_id text not null,
        email text not null,
        display_name text,
        picture_url text,
        alias text,
        encrypted_refresh_token text not null,
        access_token_expires_at timestamptz,
        scopes text[] not null default '{}',
        status text not null default 'connected',
        is_default boolean not null default false,
        last_successful_sync_at timestamptz,
        last_health_check_at timestamptz,
        last_error text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        unique (user_id, provider, provider_account_id)
      )
    `);

    await this.database.query(`
      create table if not exists ai_provider_configs (
        user_id text not null references users(id) on delete cascade,
        provider text not null,
        encrypted_api_key text,
        default_model text,
        status text not null default 'not_configured',
        last_health_check_at timestamptz,
        last_error text,
        updated_at timestamptz not null default now(),
        primary key (user_id, provider)
      )
    `);

    await this.database.query(`
      create table if not exists application_preferences (
        user_id text primary key references users(id) on delete cascade,
        theme text not null default 'system',
        timezone text not null default 'Asia/Calcutta',
        language text not null default 'en',
        date_format text not null default 'dd/MM/yyyy',
        notifications_enabled boolean not null default true,
        default_resume_folder text,
        default_download_folder text,
        updated_at timestamptz not null default now()
      )
    `);

    this.schemaReady = true;
  }

  async listAccounts(userId: string): Promise<ConnectedAccountRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<ConnectedAccountRecord>(
      'select * from connected_accounts where user_id = $1 order by is_default desc, email asc',
      [userId],
    );
    return result.rows;
  }

  async upsertGoogleAccount(
    input: Omit<ConnectedAccountRecord, 'id'>,
  ): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      `
        insert into connected_accounts (
          id, user_id, provider, provider_account_id, email, display_name, picture_url, alias,
          encrypted_refresh_token, access_token_expires_at, scopes, status, is_default,
          last_successful_sync_at, last_health_check_at, last_error
        )
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
        on conflict (user_id, provider, provider_account_id)
        do update set
          email = excluded.email,
          display_name = excluded.display_name,
          picture_url = excluded.picture_url,
          encrypted_refresh_token = excluded.encrypted_refresh_token,
          access_token_expires_at = excluded.access_token_expires_at,
          scopes = excluded.scopes,
          status = excluded.status,
          last_health_check_at = excluded.last_health_check_at,
          last_error = excluded.last_error,
          updated_at = now()
      `,
      [
        randomUUID(),
        input.user_id,
        input.provider,
        input.provider_account_id,
        input.email,
        input.display_name,
        input.picture_url,
        input.alias,
        input.encrypted_refresh_token,
        input.access_token_expires_at,
        input.scopes,
        input.status,
        input.is_default,
        input.last_successful_sync_at,
        input.last_health_check_at,
        input.last_error,
      ],
    );
  }

  async updateAccount(
    userId: string,
    id: string,
    alias: string | null,
    isDefault: boolean,
  ): Promise<void> {
    await this.ensureSchema();
    if (isDefault) {
      await this.database.query(
        'update connected_accounts set is_default = false where user_id = $1 and provider = $2',
        [userId, 'google'],
      );
    }
    await this.database.query(
      'update connected_accounts set alias = $3, is_default = $4, updated_at = now() where user_id = $1 and id = $2',
      [userId, id, alias, isDefault],
    );
  }

  async deleteAccount(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from connected_accounts where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  async updateAccountHealth(
    userId: string,
    id: string,
    status: 'connected' | 'needs_reconnect' | 'error',
    lastError: string | null,
  ): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      `
        update connected_accounts
        set status = $3, last_health_check_at = now(), last_error = $4, updated_at = now()
        where user_id = $1 and id = $2
      `,
      [userId, id, status, lastError],
    );
  }
}
