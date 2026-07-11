import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { BaseRepository } from '../database/base.repository';
import { DatabaseService } from '../database/database.service';

export interface ResumeRecord {
  id: string;
  user_id: string;
  name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  parsed_text: string | null;
  parsed_sections: Record<string, any> | null;
  parsing_status: 'pending' | 'processing' | 'completed' | 'failed';
  parsing_error: string | null;
  drive_file_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface ResumeVersionRecord {
  id: string;
  resume_id: string;
  user_id: string;
  version_number: number;
  name: string;
  file_path: string | null;
  parsed_text: string | null;
  parsed_sections: Record<string, any> | null;
  created_at: Date;
  updated_at: Date;
}

export interface JobDescriptionRecord {
  id: string;
  user_id: string;
  title: string;
  company: string | null;
  raw_text: string;
  url: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface ResumeAnalysisRecord {
  id: string;
  user_id: string;
  resume_id: string;
  resume_version_id: string | null;
  job_description_id: string;
  ats_score: number;
  keyword_matches: Array<{ keyword: string; matched: boolean }>;
  missing_skills: string[];
  suggestions: string[];
  raw_analysis: string;
  created_at: Date;
}

@Injectable()
export class ResumesRepository extends BaseRepository {
  private schemaReady = false;

  constructor(database: DatabaseService) {
    super(database);
  }

  async ensureSchema() {
    if (this.schemaReady) return;

    await this.database.query(`
      create table if not exists resumes (
        id text primary key,
        user_id text not null references users(id) on delete cascade,
        name text not null,
        file_path text not null,
        file_size integer not null,
        mime_type text not null,
        parsed_text text,
        parsed_sections jsonb,
        parsing_status text not null default 'pending',
        parsing_error text,
        drive_file_id text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `);

    await this.database.query(`
      alter table resumes add column if not exists drive_file_id text;
    `);

    await this.database.query(`
      create table if not exists resume_versions (
        id text primary key,
        resume_id text not null references resumes(id) on delete cascade,
        user_id text not null references users(id) on delete cascade,
        version_number integer not null,
        name text not null,
        file_path text,
        parsed_text text,
        parsed_sections jsonb,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        unique (resume_id, version_number)
      )
    `);

    await this.database.query(`
      create table if not exists job_descriptions (
        id text primary key,
        user_id text not null references users(id) on delete cascade,
        title text not null,
        company text,
        raw_text text not null,
        url text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )
    `);

    await this.database.query(`
      create table if not exists resume_analyses (
        id text primary key,
        user_id text not null references users(id) on delete cascade,
        resume_id text not null references resumes(id) on delete cascade,
        resume_version_id text references resume_versions(id) on delete set null,
        job_description_id text not null references job_descriptions(id) on delete cascade,
        ats_score integer not null,
        keyword_matches jsonb not null,
        missing_skills jsonb not null,
        suggestions jsonb not null,
        raw_analysis text not null,
        created_at timestamptz not null default now()
      )
    `);

    this.schemaReady = true;
  }

  // Resumes CRUD
  async createResume(input: {
    user_id: string;
    name: string;
    file_path: string;
    file_size: number;
    mime_type: string;
    drive_file_id?: string | null;
  }): Promise<ResumeRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<ResumeRecord>(
      `
        insert into resumes (id, user_id, name, file_path, file_size, mime_type, parsing_status, drive_file_id)
        values ($1, $2, $3, $4, $5, $6, 'pending', $7)
        returning *
      `,
      [
        id,
        input.user_id,
        input.name,
        input.file_path,
        input.file_size,
        input.mime_type,
        input.drive_file_id ?? null,
      ],
    );
    return result.rows[0];
  }

  async findResumeById(userId: string, id: string): Promise<ResumeRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<ResumeRecord>(
      'select * from resumes where user_id = $1 and id = $2',
      [userId, id],
    );
    return result.rows[0] ?? null;
  }

  async listResumes(userId: string): Promise<ResumeRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<ResumeRecord>(
      'select * from resumes where user_id = $1 order by created_at desc',
      [userId],
    );
    return result.rows;
  }

  async updateResumeParsing(
    id: string,
    update: {
      status: 'pending' | 'processing' | 'completed' | 'failed';
      text?: string | null;
      sections?: Record<string, any> | null;
      error?: string | null;
    },
  ): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      `
        update resumes
        set
          parsing_status = $2,
          parsed_text = coalesce($3, parsed_text),
          parsed_sections = coalesce($4, parsed_sections),
          parsing_error = $5,
          updated_at = now()
        where id = $1
      `,
      [id, update.status, update.text ?? null, update.sections ? JSON.stringify(update.sections) : null, update.error ?? null],
    );
  }

  async renameResume(userId: string, id: string, name: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'update resumes set name = $3, updated_at = now() where user_id = $1 and id = $2',
      [userId, id, name],
    );
  }

  async deleteResume(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from resumes where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  // Resume Versions
  async createVersion(input: {
    resume_id: string;
    user_id: string;
    name: string;
    file_path?: string | null;
    parsed_text: string | null;
    parsed_sections: Record<string, any> | null;
  }): Promise<ResumeVersionRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const countResult = await this.database.query<{ count: string }>(
      'select count(*) as count from resume_versions where resume_id = $1',
      [input.resume_id],
    );
    const nextVer = Number(countResult.rows[0].count) + 1;

    const result = await this.database.query<ResumeVersionRecord>(
      `
        insert into resume_versions (id, resume_id, user_id, version_number, name, file_path, parsed_text, parsed_sections)
        values ($1, $2, $3, $4, $5, $6, $7, $8)
        returning *
      `,
      [
        id,
        input.resume_id,
        input.user_id,
        nextVer,
        input.name,
        input.file_path ?? null,
        input.parsed_text,
        input.parsed_sections ? JSON.stringify(input.parsed_sections) : null,
      ],
    );
    return result.rows[0];
  }

  async listVersions(userId: string, resumeId: string): Promise<ResumeVersionRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<ResumeVersionRecord>(
      'select * from resume_versions where user_id = $1 and resume_id = $2 order by version_number desc',
      [userId, resumeId],
    );
    return result.rows;
  }

  async findVersionById(userId: string, resumeId: string, versionId: string): Promise<ResumeVersionRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<ResumeVersionRecord>(
      'select * from resume_versions where user_id = $1 and resume_id = $2 and id = $3',
      [userId, resumeId, versionId],
    );
    return result.rows[0] ?? null;
  }

  async restoreVersion(userId: string, resumeId: string, versionId: string): Promise<void> {
    await this.ensureSchema();
    const version = await this.findVersionById(userId, resumeId, versionId);
    if (!version) return;

    await this.database.query(
      `
        update resumes
        set
          parsed_text = $3,
          parsed_sections = $4,
          updated_at = now()
        where user_id = $1 and id = $2
      `,
      [userId, resumeId, version.parsed_text, version.parsed_sections ? JSON.stringify(version.parsed_sections) : null],
    );
  }

  // Job Descriptions CRUD
  async createJobDescription(input: {
    user_id: string;
    title: string;
    company: string | null;
    raw_text: string;
    url: string | null;
  }): Promise<JobDescriptionRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<JobDescriptionRecord>(
      `
        insert into job_descriptions (id, user_id, title, company, raw_text, url)
        values ($1, $2, $3, $4, $5, $6)
        returning *
      `,
      [id, input.user_id, input.title, input.company, input.raw_text, input.url],
    );
    return result.rows[0];
  }

  async updateJobDescription(
    userId: string,
    id: string,
    input: {
      title: string;
      company: string | null;
      raw_text: string;
      url: string | null;
    },
  ): Promise<JobDescriptionRecord> {
    await this.ensureSchema();
    const result = await this.database.query<JobDescriptionRecord>(
      `
        update job_descriptions
        set title = $3, company = $4, raw_text = $5, url = $6, updated_at = now()
        where user_id = $1 and id = $2
        returning *
      `,
      [userId, id, input.title, input.company, input.raw_text, input.url],
    );
    return result.rows[0];
  }

  async findJobDescriptionById(userId: string, id: string): Promise<JobDescriptionRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<JobDescriptionRecord>(
      'select * from job_descriptions where user_id = $1 and id = $2',
      [userId, id],
    );
    return result.rows[0] ?? null;
  }

  async listJobDescriptions(userId: string): Promise<JobDescriptionRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<JobDescriptionRecord>(
      'select * from job_descriptions where user_id = $1 order by created_at desc',
      [userId],
    );
    return result.rows;
  }

  async deleteJobDescription(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from job_descriptions where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  // Analyses CRUD
  async createAnalysis(input: {
    user_id: string;
    resume_id: string;
    resume_version_id: string | null;
    job_description_id: string;
    ats_score: number;
    keyword_matches: Array<{ keyword: string; matched: boolean }>;
    missing_skills: string[];
    suggestions: string[];
    raw_analysis: string;
  }): Promise<ResumeAnalysisRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<ResumeAnalysisRecord>(
      `
        insert into resume_analyses (
          id, user_id, resume_id, resume_version_id, job_description_id,
          ats_score, keyword_matches, missing_skills, suggestions, raw_analysis
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        returning *
      `,
      [
        id,
        input.user_id,
        input.resume_id,
        input.resume_version_id,
        input.job_description_id,
        input.ats_score,
        JSON.stringify(input.keyword_matches),
        JSON.stringify(input.missing_skills),
        JSON.stringify(input.suggestions),
        input.raw_analysis,
      ],
    );
    return result.rows[0];
  }

  async listAnalyses(userId: string, resumeId?: string): Promise<ResumeAnalysisRecord[]> {
    await this.ensureSchema();
    let query = 'select * from resume_analyses where user_id = $1';
    const params = [userId];
    if (resumeId) {
      query += ' and resume_id = $2';
      params.push(resumeId);
    }
    query += ' order by created_at desc';
    const result = await this.database.query<ResumeAnalysisRecord>(query, params);
    return result.rows;
  }

  async findAnalysisById(userId: string, id: string): Promise<ResumeAnalysisRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<ResumeAnalysisRecord>(
      'select * from resume_analyses where user_id = $1 and id = $2',
      [userId, id],
    );
    return result.rows[0] ?? null;
  }

  async getStats(userId: string): Promise<{ resumeCount: number; jobDescriptionCount: number; analysisCount: number }> {
    await this.ensureSchema();
    const resumes = await this.database.query<{ count: string }>('select count(*) as count from resumes where user_id = $1', [userId]);
    const jds = await this.database.query<{ count: string }>('select count(*) as count from job_descriptions where user_id = $1', [userId]);
    const analyses = await this.database.query<{ count: string }>('select count(*) as count from resume_analyses where user_id = $1', [userId]);
    return {
      resumeCount: Number(resumes.rows[0].count),
      jobDescriptionCount: Number(jds.rows[0].count),
      analysisCount: Number(analyses.rows[0].count),
    };
  }
}
