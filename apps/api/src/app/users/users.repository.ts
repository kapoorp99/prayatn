import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { BaseRepository } from '../database/base.repository';
import { DatabaseService } from '../database/database.service';
import type { RefreshTokenRecord, UserRecord } from './user-record';

@Injectable()
export class UsersRepository extends BaseRepository {
  private schemaReady = false;
  private schemaPromise: Promise<void> | null = null;

  constructor(database: DatabaseService) {
    super(database);
  }

  async ensureSchema() {
    if (this.schemaReady) {
      return;
    }
    if (this.schemaPromise) {
      return this.schemaPromise;
    }

    this.schemaPromise = (async () => {
      await this.database.query(`
        create table if not exists users (
          id text primary key,
          username text not null,
          normalized_username text not null unique,
          full_name text not null,
          password_hash text not null,
          role text not null default 'user',
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `);

      await this.database.query(
        'alter table users add column if not exists username text',
      );
      await this.database.query(
        'alter table users add column if not exists normalized_username text',
      );
      await this.database.query(
        'alter table users add column if not exists full_name text',
      );
      await this.database.query(`
        update users
        set
          username = coalesce(username, regexp_replace(lower(full_name), '[^a-z0-9]+', '_', 'g')),
          normalized_username = coalesce(normalized_username, regexp_replace(lower(full_name), '[^a-z0-9]+', '_', 'g')),
          full_name = coalesce(full_name, username)
        where username is null
          or normalized_username is null
          or full_name is null
      `);
      await this.database.query(
        'create unique index if not exists users_normalized_username_idx on users (normalized_username)',
      );

      await this.database.query(`
        create table if not exists refresh_tokens (
          id text primary key,
          user_id text not null references users(id) on delete cascade,
          token_hash text not null,
          expires_at timestamptz not null,
          revoked_at timestamptz,
          created_at timestamptz not null default now()
        )
      `);

      this.schemaReady = true;
    })();

    return this.schemaPromise;
  }

  async hasAnyUsers(): Promise<boolean> {
    await this.ensureSchema();
    const result = await this.database.query('select 1 from users limit 1');
    return (result.rowCount ?? 0) > 0;
  }

  async createUser(
    username: string,
    fullName: string,
    passwordHash: string,
    role: 'admin' | 'user',
  ): Promise<UserRecord> {
    await this.ensureSchema();
    const normalizedUsername = username.trim().toLowerCase();
    const result = await this.database.query<UserRecord>(
      `
        insert into users (id, username, normalized_username, full_name, password_hash, role)
        values ($1, $2, $3, $4, $5, $6)
        returning *
      `,
      [
        randomUUID(),
        username.trim(),
        normalizedUsername,
        fullName.trim(),
        passwordHash,
        role,
      ],
    );

    return result.rows[0];
  }

  async findByUsername(username: string): Promise<UserRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<UserRecord>(
      'select * from users where normalized_username = $1',
      [username.trim().toLowerCase()],
    );
    return result.rows[0] ?? null;
  }

  async findById(id: string): Promise<UserRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<UserRecord>(
      'select * from users where id = $1',
      [id],
    );
    return result.rows[0] ?? null;
  }

  async updateProfile(
    id: string,
    username: string,
    fullName: string,
  ): Promise<UserRecord> {
    await this.ensureSchema();
    const result = await this.database.query<UserRecord>(
      `
        update users
        set username = $2, normalized_username = $3, full_name = $4, updated_at = now()
        where id = $1
        returning *
      `,
      [id, username.trim(), username.trim().toLowerCase(), fullName.trim()],
    );
    return result.rows[0];
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'update users set password_hash = $2, updated_at = now() where id = $1',
      [id, passwordHash],
    );
  }

  async createRefreshToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
  ): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      `
        insert into refresh_tokens (id, user_id, token_hash, expires_at)
        values ($1, $2, $3, $4)
      `,
      [randomUUID(), userId, tokenHash, expiresAt],
    );
  }

  async findActiveRefreshTokens(userId: string): Promise<RefreshTokenRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<RefreshTokenRecord>(
      `
        select *
        from refresh_tokens
        where user_id = $1 and revoked_at is null and expires_at > now()
        order by created_at desc
      `,
      [userId],
    );
    return result.rows;
  }

  async revokeRefreshToken(id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'update refresh_tokens set revoked_at = now() where id = $1',
      [id],
    );
  }
}
