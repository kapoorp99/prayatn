import { Injectable } from '@nestjs/common';
import { BaseRepository } from '../database/base.repository';
import { DatabaseService } from '../database/database.service';
import { randomUUID } from 'crypto';

export interface ProfessionalProfileRecord {
  id: string;
  user_id: string;
  skills: string[];
  experience: any[];
  education: any[];
  projects: any[];
  certifications: any[];
  portfolio_links: any[];
  social_links: any[];
  created_at: Date;
  updated_at: Date;
}

export interface AiPreferencesRecord {
  id: string;
  user_id: string;
  default_model: string;
  writing_tone: string;
  creativity_level: number;
  response_length: string;
  created_at: Date;
  updated_at: Date;
}

export interface AiActivityRecord {
  id: string;
  user_id: string;
  agent_type: string;
  action: string;
  input_context: any;
  output_text: string;
  created_at: Date;
}

@Injectable()
export class AiRepository extends BaseRepository {
  private schemaReady = false;

  constructor(database: DatabaseService) {
    super(database);
  }

  async ensureSchema() {
    if (this.schemaReady) return;

    await this.database.query(`
      create table if not exists professional_profiles (
        id text primary key,
        user_id text not null unique references users(id) on delete cascade,
        skills text[] not null default '{}',
        experience jsonb not null default '[]',
        education jsonb not null default '[]',
        projects jsonb not null default '[]',
        certifications jsonb not null default '[]',
        portfolio_links jsonb not null default '[]',
        social_links jsonb not null default '[]',
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `);

    await this.database.query(`
      create table if not exists ai_preferences (
        id text primary key,
        user_id text not null unique references users(id) on delete cascade,
        default_model text not null default 'gemini-2.5-flash',
        writing_tone text not null default 'professional',
        creativity_level numeric not null default 0.7,
        response_length text not null default 'medium',
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `);

    await this.database.query(`
      create table if not exists ai_activity_history (
        id text primary key,
        user_id text not null references users(id) on delete cascade,
        agent_type text not null,
        action text not null,
        input_context jsonb not null default '{}',
        output_text text not null,
        created_at timestamptz not null default now()
      )
    `);

    this.schemaReady = true;
  }

  // Professional Profile CRUD
  async getProfile(userId: string): Promise<ProfessionalProfileRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<ProfessionalProfileRecord>(
      'select * from professional_profiles where user_id = $1',
      [userId],
    );
    return result.rows[0] ?? null;
  }

  async upsertProfile(
    userId: string,
    profile: Partial<Omit<ProfessionalProfileRecord, 'id' | 'user_id' | 'created_at' | 'updated_at'>>,
  ): Promise<ProfessionalProfileRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<ProfessionalProfileRecord>(
      `
        insert into professional_profiles (
          id, user_id, skills, experience, education, projects, certifications, portfolio_links, social_links
        ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        on conflict (user_id) do update set
          skills = coalesce(excluded.skills, professional_profiles.skills),
          experience = coalesce(excluded.experience, professional_profiles.experience),
          education = coalesce(excluded.education, professional_profiles.education),
          projects = coalesce(excluded.projects, professional_profiles.projects),
          certifications = coalesce(excluded.certifications, professional_profiles.certifications),
          portfolio_links = coalesce(excluded.portfolio_links, professional_profiles.portfolio_links),
          social_links = coalesce(excluded.social_links, professional_profiles.social_links),
          updated_at = now()
        returning *
      `,
      [
        id,
        userId,
        profile.skills ?? [],
        JSON.stringify(profile.experience ?? []),
        JSON.stringify(profile.education ?? []),
        JSON.stringify(profile.projects ?? []),
        JSON.stringify(profile.certifications ?? []),
        JSON.stringify(profile.portfolio_links ?? []),
        JSON.stringify(profile.social_links ?? []),
      ],
    );
    return result.rows[0];
  }

  // AI Preferences
  async getPreferences(userId: string): Promise<AiPreferencesRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<AiPreferencesRecord>(
      'select * from ai_preferences where user_id = $1',
      [userId],
    );
    return result.rows[0] ?? null;
  }

  async upsertPreferences(
    userId: string,
    prefs: Partial<Omit<AiPreferencesRecord, 'id' | 'user_id' | 'created_at' | 'updated_at'>>,
  ): Promise<AiPreferencesRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<AiPreferencesRecord>(
      `
        insert into ai_preferences (
          id, user_id, default_model, writing_tone, creativity_level, response_length
        ) values ($1, $2, $3, $4, $5, $6)
        on conflict (user_id) do update set
          default_model = coalesce(excluded.default_model, ai_preferences.default_model),
          writing_tone = coalesce(excluded.writing_tone, ai_preferences.writing_tone),
          creativity_level = coalesce(excluded.creativity_level, ai_preferences.creativity_level),
          response_length = coalesce(excluded.response_length, ai_preferences.response_length),
          updated_at = now()
        returning *
      `,
      [
        id,
        userId,
        prefs.default_model ?? 'gemini-2.5-flash',
        prefs.writing_tone ?? 'professional',
        prefs.creativity_level ?? 0.7,
        prefs.response_length ?? 'medium',
      ],
    );
    return result.rows[0];
  }

  // AI Activity History
  async getHistory(userId: string): Promise<AiActivityRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<AiActivityRecord>(
      'select * from ai_activity_history where user_id = $1 order by created_at desc',
      [userId],
    );
    return result.rows;
  }

  async addHistoryEntry(
    userId: string,
    agentType: string,
    action: string,
    inputContext: any,
    outputText: string,
  ): Promise<AiActivityRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<AiActivityRecord>(
      `
        insert into ai_activity_history (id, user_id, agent_type, action, input_context, output_text)
        values ($1, $2, $3, $4, $5, $6)
        returning *
      `,
      [id, userId, agentType, action, JSON.stringify(inputContext), outputText],
    );
    return result.rows[0];
  }
}
