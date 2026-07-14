import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { BaseRepository } from '../database/base.repository';
import { DatabaseService } from '../database/database.service';

export interface ContactRecord {
  id: string;
  user_id: string;
  name: string;
  email: string;
  organization: string | null;
  role: string | null;
  linkedin: string | null;
  website: string | null;
  phone: string | null;
  tags: string[];
  notes: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface GroupRecord {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface TemplateRecord {
  id: string;
  user_id: string;
  name: string;
  subject: string;
  body: string;
  category: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CampaignRecord {
  id: string;
  user_id: string;
  name: string;
  template_id: string | null;
  sequence_id: string | null;
  sender_account_id: string;
  status: 'draft' | 'processing' | 'completed' | 'failed' | 'scheduled';
  scheduled_at: Date | null;
  resume_id: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CampaignEmailRecord {
  id: string;
  campaign_id: string;
  contact_id: string;
  subject: string;
  body: string;
  status: 'queued' | 'sent' | 'failed';
  error: string | null;
  sent_id: string | null;
  thread_id: string | null;
  sent_at: Date | null;
  replied_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface FollowupSequenceRecord {
  id: string;
  user_id: string;
  name: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface FollowupSequenceStepRecord {
  id: string;
  sequence_id: string;
  step_number: number;
  template_id: string;
  delay_value: number;
  delay_unit: 'minutes' | 'hours' | 'days';
  created_at: Date;
  updated_at: Date;
}

export interface FollowupSequenceEnrollmentRecord {
  id: string;
  user_id: string;
  sequence_id: string;
  contact_id: string;
  sender_account_id: string;
  current_step_number: number;
  status: 'active' | 'completed' | 'paused' | 'stopped_replied';
  last_sent_at: Date | null;
  next_send_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

@Injectable()
export class OutreachRepository extends BaseRepository {
  private schemaReady = false;
  private schemaPromise: Promise<void> | null = null;

  constructor(database: DatabaseService) {
    super(database);
  }

  async ensureSchema() {
    if (this.schemaReady) return;
    if (this.schemaPromise) return this.schemaPromise;

    this.schemaPromise = (async () => {
      await this.database.query(`
        create table if not exists contacts (
          id text primary key,
          user_id text not null references users(id) on delete cascade,
          name text not null,
          email text not null,
          organization text,
          role text,
          linkedin text,
          website text,
          phone text,
          tags text[] not null default '{}',
          notes text,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now(),
          unique (user_id, email)
        )
      `);

      await this.database.query(`
        create table if not exists contact_groups (
          id text primary key,
          user_id text not null references users(id) on delete cascade,
          name text not null,
          description text,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `);

      await this.database.query(`
        create table if not exists contact_group_memberships (
          group_id text not null references contact_groups(id) on delete cascade,
          contact_id text not null references contacts(id) on delete cascade,
          primary key (group_id, contact_id)
        )
      `);

      await this.database.query(`
        create table if not exists email_templates (
          id text primary key,
          user_id text not null references users(id) on delete cascade,
          name text not null,
          subject text not null,
          body text not null,
          category text,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `);

      // Ensure connected_accounts exists first to satisfy foreign key reference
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
        create table if not exists followup_sequences (
          id text primary key,
          user_id text not null references users(id) on delete cascade,
          name text not null,
          is_active boolean not null default true,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `);

      await this.database.query(`
        create table if not exists followup_sequence_steps (
          id text primary key,
          sequence_id text not null references followup_sequences(id) on delete cascade,
          step_number integer not null,
          template_id text not null references email_templates(id) on delete cascade,
          delay_value integer not null,
          delay_unit text not null,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now(),
          unique (sequence_id, step_number)
        )
      `);

      await this.database.query(`
        create table if not exists followup_sequence_enrollments (
          id text primary key,
          user_id text not null references users(id) on delete cascade,
          sequence_id text not null references followup_sequences(id) on delete cascade,
          contact_id text not null references contacts(id) on delete cascade,
          sender_account_id text not null references connected_accounts(id) on delete cascade,
          current_step_number integer not null default 1,
          status text not null default 'active',
          last_sent_at timestamptz,
          next_send_at timestamptz,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `);

      await this.database.query(`
        create table if not exists outreach_campaigns (
          id text primary key,
          user_id text not null references users(id) on delete cascade,
          name text not null,
          template_id text references email_templates(id),
          sequence_id text references followup_sequences(id) on delete set null,
          sender_account_id text not null references connected_accounts(id) on delete cascade,
          status text not null default 'draft',
          scheduled_at timestamptz,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `);

      await this.database.query(`
        create table if not exists campaign_emails (
          id text primary key,
          campaign_id text not null references outreach_campaigns(id) on delete cascade,
          contact_id text not null references contacts(id) on delete cascade,
          subject text not null,
          body text not null,
          status text not null default 'queued',
          error text,
          sent_id text,
          thread_id text,
          sent_at timestamptz,
          replied_at timestamptz,
          created_at timestamptz not null default now(),
          updated_at timestamptz not null default now()
        )
      `);

      // Alterations for existing setups
      await this.database.query(
        'alter table outreach_campaigns add column if not exists scheduled_at timestamptz',
      );
      await this.database.query(
        'alter table outreach_campaigns add column if not exists sequence_id text references followup_sequences(id) on delete set null',
      );
      await this.database.query(
        'alter table outreach_campaigns add column if not exists resume_id text references resumes(id) on delete set null',
      );
      await this.database.query(
        'alter table outreach_campaigns alter column template_id drop not null',
      );

      await this.database.query(
        'alter table campaign_emails add column if not exists thread_id text',
      );
      await this.database.query(
        'alter table campaign_emails add column if not exists replied_at timestamptz',
      );

      // Indexes for Network/Scaling optimization
      await this.database.query('create extension if not exists pg_trgm');
      await this.database.query(
        'create index if not exists idx_contacts_search on contacts using gin (name gin_trgm_ops, email gin_trgm_ops, organization gin_trgm_ops)',
      );
      await this.database.query(
        'create index if not exists idx_contacts_tags on contacts using gin (tags)',
      );

      this.schemaReady = true;
    })();

    return this.schemaPromise;
  }

  // --- CONTACTS CRUD ---
  async listContacts(userId: string): Promise<ContactRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<ContactRecord>(
      'select * from contacts where user_id = $1 order by created_at desc',
      [userId],
    );
    return result.rows;
  }

  async searchContacts(
    userId: string,
    options: {
      page: number;
      limit: number;
      search?: string;
      tags?: string[];
      groupId?: string;
    },
  ): Promise<{ items: ContactRecord[]; total: number }> {
    await this.ensureSchema();

    const { page, limit, search, tags, groupId } = options;
    const offset = (page - 1) * limit;

    const conditions: string[] = ['user_id = $1'];
    const values: any[] = [userId];
    let placeholderIdx = 2;

    if (search) {
      conditions.push(
        `(name ilike $${placeholderIdx} or email ilike $${placeholderIdx} or organization ilike $${placeholderIdx} or role ilike $${placeholderIdx})`,
      );
      values.push(`%${search}%`);
      placeholderIdx++;
    }

    if (tags && tags.length > 0) {
      conditions.push(`tags && $${placeholderIdx}`);
      values.push(tags);
      placeholderIdx++;
    }

    if (groupId) {
      conditions.push(
        `id in (select contact_id from contact_group_memberships where group_id = $${placeholderIdx})`,
      );
      values.push(groupId);
      placeholderIdx++;
    }

    const whereClause = conditions.join(' and ');

    const countResult = await this.database.query<{ count: string }>(
      `select count(*) from contacts where ${whereClause}`,
      values,
    );
    const total = parseInt(countResult.rows[0].count, 10);

    const itemsResult = await this.database.query<ContactRecord>(
      `select * from contacts where ${whereClause} order by created_at desc limit $${placeholderIdx} offset $${placeholderIdx + 1}`,
      [...values, limit, offset],
    );

    return { items: itemsResult.rows, total };
  }

  async findContactById(
    userId: string,
    id: string,
  ): Promise<ContactRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<ContactRecord>(
      'select * from contacts where user_id = $1 and id = $2',
      [userId, id],
    );
    return result.rows[0] ?? null;
  }

  async findContactByEmail(
    userId: string,
    email: string,
  ): Promise<ContactRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<ContactRecord>(
      'select * from contacts where user_id = $1 and email = $2',
      [userId, email],
    );
    return result.rows[0] ?? null;
  }

  async createContact(input: {
    user_id: string;
    name: string;
    email: string;
    organization?: string | null;
    role?: string | null;
    linkedin?: string | null;
    website?: string | null;
    phone?: string | null;
    tags?: string[];
    notes?: string | null;
  }): Promise<ContactRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<ContactRecord>(
      `
        insert into contacts (id, user_id, name, email, organization, role, linkedin, website, phone, tags, notes)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        on conflict (user_id, email) do update set
          name = excluded.name,
          organization = excluded.organization,
          role = excluded.role,
          linkedin = excluded.linkedin,
          website = excluded.website,
          phone = excluded.phone,
          tags = excluded.tags,
          notes = excluded.notes,
          updated_at = now()
        returning *
      `,
      [
        id,
        input.user_id,
        input.name,
        input.email,
        input.organization ?? null,
        input.role ?? null,
        input.linkedin ?? null,
        input.website ?? null,
        input.phone ?? null,
        input.tags ?? [],
        input.notes ?? null,
      ],
    );
    return result.rows[0];
  }

  async updateContact(
    userId: string,
    id: string,
    update: Partial<
      Omit<ContactRecord, 'id' | 'user_id' | 'created_at' | 'updated_at'>
    >,
  ): Promise<ContactRecord> {
    await this.ensureSchema();
    const fields: string[] = [];
    const values: any[] = [userId, id];
    let placeholderIdx = 3;

    Object.entries(update).forEach(([key, val]) => {
      if (['id', 'user_id', 'created_at', 'updated_at'].includes(key)) {
        return;
      }
      fields.push(`${key} = $${placeholderIdx++}`);
      values.push(val);
    });

    if (fields.length === 0) {
      const contact = await this.findContactById(userId, id);
      if (!contact) {
        throw new Error(`Contact with ID ${id} not found`);
      }
      return contact;
    }

    const query = `
      update contacts
      set ${fields.join(', ')}, updated_at = now()
      where user_id = $1 and id = $2
      returning *
    `;

    const result = await this.database.query<ContactRecord>(query, values);
    return result.rows[0];
  }

  async deleteContact(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from contacts where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  async bulkDeleteContacts(userId: string, ids: string[]): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from contacts where user_id = $1 and id = any($2)',
      [userId, ids],
    );
  }

  // --- GROUPS CRUD ---
  async listGroups(userId: string): Promise<GroupRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<GroupRecord>(
      'select * from contact_groups where user_id = $1 order by name asc',
      [userId],
    );
    return result.rows;
  }

  async createGroup(
    userId: string,
    name: string,
    description?: string | null,
  ): Promise<GroupRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<GroupRecord>(
      `
        insert into contact_groups (id, user_id, name, description)
        values ($1, $2, $3, $4)
        returning *
      `,
      [id, userId, name, description ?? null],
    );
    return result.rows[0];
  }

  async renameGroup(userId: string, id: string, name: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'update contact_groups set name = $3, updated_at = now() where user_id = $1 and id = $2',
      [userId, id, name],
    );
  }

  async deleteGroup(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from contact_groups where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  async listGroupMembers(
    userId: string,
    groupId: string,
  ): Promise<ContactRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<ContactRecord>(
      `
        select c.* from contacts c
        join contact_group_memberships m on c.id = m.contact_id
        where c.user_id = $1 and m.group_id = $2
        order by c.name asc
      `,
      [userId, groupId],
    );
    return result.rows;
  }

  async addContactToGroup(groupId: string, contactId: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      `
        insert into contact_group_memberships (group_id, contact_id)
        values ($1, $2)
        on conflict do nothing
      `,
      [groupId, contactId],
    );
  }

  async removeContactFromGroup(
    groupId: string,
    contactId: string,
  ): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from contact_group_memberships where group_id = $1 and contact_id = $2',
      [groupId, contactId],
    );
  }

  // --- TEMPLATES CRUD ---
  async listTemplates(userId: string): Promise<TemplateRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<TemplateRecord>(
      'select * from email_templates where user_id = $1 order by name asc',
      [userId],
    );
    return result.rows;
  }

  async findTemplateById(
    userId: string,
    id: string,
  ): Promise<TemplateRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<TemplateRecord>(
      'select * from email_templates where user_id = $1 and id = $2',
      [userId, id],
    );
    return result.rows[0] ?? null;
  }

  async createTemplate(input: {
    user_id: string;
    name: string;
    subject: string;
    body: string;
    category?: string | null;
  }): Promise<TemplateRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<TemplateRecord>(
      `
        insert into email_templates (id, user_id, name, subject, body, category)
        values ($1, $2, $3, $4, $5, $6)
        returning *
      `,
      [
        id,
        input.user_id,
        input.name,
        input.subject,
        input.body,
        input.category ?? null,
      ],
    );
    return result.rows[0];
  }

  async updateTemplate(
    userId: string,
    id: string,
    update: Partial<
      Omit<TemplateRecord, 'id' | 'user_id' | 'created_at' | 'updated_at'>
    >,
  ): Promise<TemplateRecord> {
    await this.ensureSchema();
    const fields: string[] = [];
    const values: any[] = [userId, id];
    let placeholderIdx = 3;

    Object.entries(update).forEach(([key, val]) => {
      fields.push(`${key} = $${placeholderIdx++}`);
      values.push(val);
    });

    const query = `
      update email_templates
      set ${fields.join(', ')}, updated_at = now()
      where user_id = $1 and id = $2
      returning *
    `;
    const result = await this.database.query<TemplateRecord>(query, values);
    return result.rows[0];
  }

  async deleteTemplate(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from email_templates where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  // --- CAMPAIGNS CRUD ---
  async listCampaignes(userId: string): Promise<
    (CampaignRecord & {
      total: number;
      sent: number;
      failed: number;
      queued: number;
    })[]
  > {
    await this.ensureSchema();
    const result = await this.database.query<
      CampaignRecord & {
        total: string;
        sent: string;
        failed: string;
        queued: string;
      }
    >(
      `
        select c.*,
          count(e.id) as total,
          count(case when e.status = 'sent' then 1 end) as sent,
          count(case when e.status = 'failed' then 1 end) as failed,
          count(case when e.status = 'queued' then 1 end) as queued
        from outreach_campaigns c
        left join campaign_emails e on c.id = e.campaign_id
        where c.user_id = $1
        group by c.id
        order by c.created_at desc
      `,
      [userId],
    );
    return result.rows.map((row) => ({
      ...row,
      total: Number(row.total),
      sent: Number(row.sent),
      failed: Number(row.failed),
      queued: Number(row.queued),
    }));
  }

  async createCampaign(input: {
    user_id: string;
    name: string;
    template_id: string | null;
    sequence_id?: string | null;
    sender_account_id: string;
    status?: CampaignRecord['status'];
    scheduled_at?: Date | null;
    resume_id?: string | null;
  }): Promise<CampaignRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<CampaignRecord>(
      `
        insert into outreach_campaigns (id, user_id, name, template_id, sequence_id, sender_account_id, status, scheduled_at, resume_id)
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        returning *
      `,
      [
        id,
        input.user_id,
        input.name,
        input.template_id ?? null,
        input.sequence_id ?? null,
        input.sender_account_id,
        input.status ?? 'draft',
        input.scheduled_at ?? null,
        input.resume_id ?? null,
      ],
    );
    return result.rows[0];
  }

  async updateCampaignStatus(
    userId: string,
    id: string,
    status: CampaignRecord['status'],
  ): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'update outreach_campaigns set status = $3, updated_at = now() where user_id = $1 and id = $2',
      [userId, id, status],
    );
  }

  async updateCampaignSchedule(
    userId: string,
    id: string,
    scheduledAt: Date | null,
    status: CampaignRecord['status'],
  ): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'update outreach_campaigns set scheduled_at = $3, status = $4, updated_at = now() where user_id = $1 and id = $2',
      [userId, id, scheduledAt, status],
    );
  }

  async deleteCampaign(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from outreach_campaigns where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  // --- SEQUENCES CRUD ---
  async listSequences(userId: string): Promise<FollowupSequenceRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<FollowupSequenceRecord>(
      'select * from followup_sequences where user_id = $1 order by name asc',
      [userId],
    );
    return result.rows;
  }

  async findSequenceById(
    userId: string,
    id: string,
  ): Promise<FollowupSequenceRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<FollowupSequenceRecord>(
      'select * from followup_sequences where user_id = $1 and id = $2',
      [userId, id],
    );
    return result.rows[0] ?? null;
  }

  async createSequence(
    userId: string,
    name: string,
  ): Promise<FollowupSequenceRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<FollowupSequenceRecord>(
      `
        insert into followup_sequences (id, user_id, name)
        values ($1, $2, $3)
        returning *
      `,
      [id, userId, name],
    );
    return result.rows[0];
  }

  async updateSequence(
    userId: string,
    id: string,
    name: string,
    isActive: boolean,
  ): Promise<FollowupSequenceRecord> {
    await this.ensureSchema();
    const result = await this.database.query<FollowupSequenceRecord>(
      `
        update followup_sequences
        set name = $3, is_active = $4, updated_at = now()
        where user_id = $1 and id = $2
        returning *
      `,
      [userId, id, name, isActive],
    );
    return result.rows[0];
  }

  async deleteSequence(userId: string, id: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from followup_sequences where user_id = $1 and id = $2',
      [userId, id],
    );
  }

  // --- SEQUENCE STEPS ---
  async listSequenceSteps(
    sequenceId: string,
  ): Promise<FollowupSequenceStepRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<FollowupSequenceStepRecord>(
      'select * from followup_sequence_steps where sequence_id = $1 order by step_number asc',
      [sequenceId],
    );
    return result.rows;
  }

  async deleteSequenceSteps(sequenceId: string): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      'delete from followup_sequence_steps where sequence_id = $1',
      [sequenceId],
    );
  }

  async createSequenceStep(
    sequenceId: string,
    stepNumber: number,
    templateId: string,
    delayValue: number,
    delayUnit: 'minutes' | 'hours' | 'days',
  ): Promise<FollowupSequenceStepRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<FollowupSequenceStepRecord>(
      `
        insert into followup_sequence_steps (id, sequence_id, step_number, template_id, delay_value, delay_unit)
        values ($1, $2, $3, $4, $5, $6)
        returning *
      `,
      [id, sequenceId, stepNumber, templateId, delayValue, delayUnit],
    );
    return result.rows[0];
  }

  // --- SEQUENCE ENROLLMENTS ---
  async enrollInSequence(
    userId: string,
    sequenceId: string,
    contactId: string,
    senderAccountId: string,
    nextSendAt: Date | null,
  ): Promise<FollowupSequenceEnrollmentRecord> {
    await this.ensureSchema();
    const id = randomUUID();
    const result = await this.database.query<FollowupSequenceEnrollmentRecord>(
      `
        insert into followup_sequence_enrollments (id, user_id, sequence_id, contact_id, sender_account_id, next_send_at)
        values ($1, $2, $3, $4, $5, $6)
        returning *
      `,
      [id, userId, sequenceId, contactId, senderAccountId, nextSendAt],
    );
    return result.rows[0];
  }

  async listActiveEnrollments(): Promise<FollowupSequenceEnrollmentRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<FollowupSequenceEnrollmentRecord>(
      "select * from followup_sequence_enrollments where status = 'active' and next_send_at <= now()",
    );
    return result.rows;
  }

  async updateEnrollment(
    id: string,
    update: Partial<
      Omit<
        FollowupSequenceEnrollmentRecord,
        'id' | 'user_id' | 'created_at' | 'updated_at'
      >
    >,
  ): Promise<void> {
    await this.ensureSchema();
    const fields: string[] = [];
    const values: any[] = [id];
    let idx = 2;
    Object.entries(update).forEach(([k, v]) => {
      fields.push(`${k} = $${idx++}`);
      values.push(v);
    });
    await this.database.query(
      `update followup_sequence_enrollments set ${fields.join(', ')}, updated_at = now() where id = $1`,
      values,
    );
  }

  async getEnrollmentForContact(
    userId: string,
    sequenceId: string,
    contactId: string,
  ): Promise<FollowupSequenceEnrollmentRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<FollowupSequenceEnrollmentRecord>(
      'select * from followup_sequence_enrollments where user_id = $1 and sequence_id = $2 and contact_id = $3',
      [userId, sequenceId, contactId],
    );
    return result.rows[0] ?? null;
  }

  async getActiveEnrollmentForContact(
    userId: string,
    contactId: string,
  ): Promise<FollowupSequenceEnrollmentRecord | null> {
    await this.ensureSchema();
    const result = await this.database.query<FollowupSequenceEnrollmentRecord>(
      "select * from followup_sequence_enrollments where user_id = $1 and contact_id = $2 and status = 'active'",
      [userId, contactId],
    );
    return result.rows[0] ?? null;
  }

  // --- CAMPAIGN EMAILS ---
  async addCampaignEmails(
    emails: {
      campaign_id: string;
      contact_id: string;
      subject: string;
      body: string;
    }[],
  ): Promise<void> {
    await this.ensureSchema();
    for (const email of emails) {
      const id = randomUUID();
      await this.database.query(
        `
          insert into campaign_emails (id, campaign_id, contact_id, subject, body, status)
          values ($1, $2, $3, $4, $5, 'queued')
        `,
        [id, email.campaign_id, email.contact_id, email.subject, email.body],
      );
    }
  }

  async getQueuedEmailsForCampaign(
    campaignId: string,
  ): Promise<CampaignEmailRecord[]> {
    await this.ensureSchema();
    const result = await this.database.query<CampaignEmailRecord>(
      `select * from campaign_emails where campaign_id = $1 and status = 'queued'`,
      [campaignId],
    );
    return result.rows;
  }

  async updateCampaignEmailStatus(
    id: string,
    status: CampaignEmailRecord['status'],
    sentId?: string | null,
    error?: string | null,
    threadId?: string | null,
  ): Promise<void> {
    await this.ensureSchema();
    await this.database.query(
      `
        update campaign_emails
        set status = $2, sent_id = $3, error = $4, thread_id = coalesce($5, thread_id), sent_at = case when $2 = 'sent' then now() else sent_at end, updated_at = now()
        where id = $1
      `,
      [id, status, sentId ?? null, error ?? null, threadId ?? null],
    );
  }

  // --- OUTREACH DASHBOARD STATS ---
  async getDashboardStats(userId: string) {
    await this.ensureSchema();
    const result = await this.database.query<{
      active_campaigns: string;
      emails_queued: string;
      emails_sent: string;
      failed_deliveries: string;
    }>(
      `
        select
          count(distinct case when c.status = 'processing' then c.id end) as active_campaigns,
          count(case when e.status = 'queued' then 1 end) as emails_queued,
          count(case when e.status = 'sent' then 1 end) as emails_sent,
          count(case when e.status = 'failed' then 1 end) as failed_deliveries
        from outreach_campaigns c
        left join campaign_emails e on c.id = e.campaign_id
        where c.user_id = $1
      `,
      [userId],
    );
    return {
      activeCampaigns: Number(result.rows[0]?.active_campaigns || 0),
      emailsQueued: Number(result.rows[0]?.emails_queued || 0),
      emailsSent: Number(result.rows[0]?.emails_sent || 0),
      failedDeliveries: Number(result.rows[0]?.failed_deliveries || 0),
    };
  }

  // --- ANALYTICS ---

  async getCampaignAnalytics(userId: string) {
    await this.ensureSchema();
    const result = await this.database.query<{
      id: string;
      name: string;
      status: string;
      total: string;
      sent: string;
      failed: string;
      created_at: Date;
    }>(
      `
        select
          c.id, c.name, c.status, c.created_at,
          count(e.id)::text as total,
          count(case when e.status = 'sent' then 1 end)::text as sent,
          count(case when e.status = 'failed' then 1 end)::text as failed
        from outreach_campaigns c
        left join campaign_emails e on c.id = e.campaign_id
        where c.user_id = $1
        group by c.id
        order by c.created_at desc
      `,
      [userId],
    );
    return result.rows.map((r) => ({
      id: r.id,
      name: r.name,
      status: r.status,
      total: Number(r.total),
      sent: Number(r.sent),
      failed: Number(r.failed),
      successRate:
        Number(r.total) > 0
          ? Math.round((Number(r.sent) / Number(r.total)) * 100)
          : 0,
      createdAt: r.created_at,
    }));
  }

  async getContactAnalytics(userId: string) {
    await this.ensureSchema();
    const result = await this.database.query<{
      id: string;
      name: string;
      email: string;
      emails_sent: string;
      last_contacted: Date | null;
    }>(
      `
        select
          ct.id, ct.name, ct.email,
          count(e.id)::text as emails_sent,
          max(e.sent_at) as last_contacted
        from contacts ct
        left join campaign_emails e on ct.id = e.contact_id and e.status = 'sent'
        where ct.user_id = $1
        group by ct.id
        order by max(e.sent_at) desc nulls last
      `,
      [userId],
    );
    return result.rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      emailsSent: Number(r.emails_sent),
      lastContacted: r.last_contacted,
    }));
  }

  async getTemplateAnalytics(
    userId: string,
    startDate?: string,
    endDate?: string,
  ) {
    await this.ensureSchema();
    let query = `
      select
        t.id, t.name, t.subject,
        count(distinct c.id)::text as times_used,
        count(case when e.status = 'sent' then 1 end)::text as sent,
        count(case when e.status = 'failed' then 1 end)::text as failed,
        count(case when e.replied_at is not null then 1 end)::text as replied
      from email_templates t
      left join outreach_campaigns c on t.id = c.template_id and c.user_id = $1
      left join campaign_emails e on c.id = e.campaign_id
    `;

    const params: any[] = [userId];
    let placeholderIdx = 2;
    const filters: string[] = [];

    if (startDate) {
      filters.push(`e.sent_at >= $${placeholderIdx++}`);
      params.push(new Date(startDate));
    }
    if (endDate) {
      filters.push(`e.sent_at <= $${placeholderIdx++}`);
      params.push(new Date(endDate));
    }

    query += ` where t.user_id = $1`;
    if (filters.length > 0) {
      query += ` and ${filters.join(' and ')}`;
    }

    query += `
      group by t.id
      order by count(distinct c.id) desc
    `;

    const result = await this.database.query<{
      id: string;
      name: string;
      subject: string;
      times_used: string;
      sent: string;
      failed: string;
      replied: string;
    }>(query, params);

    return result.rows.map((r) => {
      const timesUsed = Number(r.times_used);
      const sent = Number(r.sent);
      const failed = Number(r.failed);
      const replied = Number(r.replied);
      const total = sent + failed;
      return {
        id: r.id,
        name: r.name,
        subject: r.subject,
        timesUsed,
        sent,
        failed,
        replies: replied,
        replyRate: sent > 0 ? Math.round((replied / sent) * 100) : 0,
        successRate: total > 0 ? Math.round((sent / total) * 100) : 0,
      };
    });
  }

  async getOverallAnalytics(userId: string) {
    await this.ensureSchema();
    const overview = await this.database.query<{
      total_campaigns: string;
      total_contacts: string;
      total_emails_sent: string;
      total_emails_failed: string;
      total_templates: string;
      total_ai_personalizations: string;
    }>(
      `
        select
          (select count(*) from outreach_campaigns where user_id = $1)::text as total_campaigns,
          (select count(*) from contacts where user_id = $1)::text as total_contacts,
          (select count(*) from campaign_emails e join outreach_campaigns c on e.campaign_id = c.id where c.user_id = $1 and e.status = 'sent')::text as total_emails_sent,
          (select count(*) from campaign_emails e join outreach_campaigns c on e.campaign_id = c.id where c.user_id = $1 and e.status = 'failed')::text as total_emails_failed,
          (select count(*) from email_templates where user_id = $1)::text as total_templates,
          (select count(*) from ai_activity_history where user_id = $1)::text as total_ai_personalizations
      `,
      [userId],
    );

    // Daily email trend (last 30 days)
    const trend = await this.database.query<{
      day: string;
      sent: string;
      failed: string;
    }>(
      `
        select
          to_char(e.sent_at, 'YYYY-MM-DD') as day,
          count(case when e.status = 'sent' then 1 end)::text as sent,
          count(case when e.status = 'failed' then 1 end)::text as failed
        from campaign_emails e
        join outreach_campaigns c on e.campaign_id = c.id
        where c.user_id = $1
          and e.sent_at >= now() - interval '30 days'
        group by to_char(e.sent_at, 'YYYY-MM-DD')
        order by day asc
      `,
      [userId],
    );

    const row = overview.rows[0];
    const totalSent = Number(row?.total_emails_sent || 0);
    const totalFailed = Number(row?.total_emails_failed || 0);
    const totalEmails = totalSent + totalFailed;

    return {
      totalCampaigns: Number(row?.total_campaigns || 0),
      totalContacts: Number(row?.total_contacts || 0),
      totalEmailsSent: totalSent,
      totalEmailsFailed: totalFailed,
      totalTemplates: Number(row?.total_templates || 0),
      totalAiPersonalizations: Number(row?.total_ai_personalizations || 0),
      overallSuccessRate:
        totalEmails > 0 ? Math.round((totalSent / totalEmails) * 100) : 0,
      dailyTrend: trend.rows.map((t) => ({
        day: t.day,
        sent: Number(t.sent),
        failed: Number(t.failed),
      })),
    };
  }

  async getContactTimeline(userId: string, contactId: string) {
    await this.ensureSchema();
    const result = await this.database.query<{
      email_id: string;
      campaign_name: string;
      subject: string;
      status: string;
      sent_at: Date | null;
      created_at: Date;
    }>(
      `
        select
          e.id as email_id,
          c.name as campaign_name,
          e.subject,
          e.status,
          e.sent_at,
          e.created_at
        from campaign_emails e
        join outreach_campaigns c on e.campaign_id = c.id
        where c.user_id = $1 and e.contact_id = $2
        order by e.created_at desc
      `,
      [userId, contactId],
    );
    return result.rows.map((r) => ({
      emailId: r.email_id,
      campaignName: r.campaign_name,
      subject: r.subject,
      status: r.status,
      sentAt: r.sent_at,
      createdAt: r.created_at,
    }));
  }

  // --- RECENT LISTS FOR DASHBOARD ---

  async getRecentCampaigns(userId: string, limit = 5) {
    await this.ensureSchema();
    const result = await this.database.query<CampaignRecord>(
      `select * from outreach_campaigns where user_id = $1 order by created_at desc limit $2`,
      [userId, limit],
    );
    return result.rows;
  }
}
