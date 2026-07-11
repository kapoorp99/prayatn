import { Injectable } from '@nestjs/common';
import type { ApplicationPreferencesDto } from '@prayatn/shared-types';
import { DatabaseService } from '../database/database.service';
import { IntegrationsRepository } from './integrations.repository';

@Injectable()
export class PreferencesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly integrations: IntegrationsRepository,
  ) {}

  async get(userId: string): Promise<ApplicationPreferencesDto> {
    await this.integrations.ensureSchema();
    const result = await this.database.query<any>(
      'select * from application_preferences where user_id = $1',
      [userId],
    );
    const row = result.rows[0];
    return {
      theme: row?.theme ?? 'system',
      timezone: row?.timezone ?? 'Asia/Calcutta',
      language: row?.language ?? 'en',
      dateFormat: row?.date_format ?? 'dd/MM/yyyy',
      notificationsEnabled: row?.notifications_enabled ?? true,
      defaultResumeFolder: row?.default_resume_folder ?? null,
      defaultDownloadFolder: row?.default_download_folder ?? null,
    };
  }

  async save(
    userId: string,
    input: ApplicationPreferencesDto,
  ): Promise<ApplicationPreferencesDto> {
    await this.integrations.ensureSchema();
    await this.database.query(
      `
        insert into application_preferences (
          user_id, theme, timezone, language, date_format, notifications_enabled, default_resume_folder, default_download_folder
        )
        values ($1,$2,$3,$4,$5,$6,$7,$8)
        on conflict (user_id)
        do update set theme = excluded.theme, timezone = excluded.timezone, language = excluded.language,
          date_format = excluded.date_format, notifications_enabled = excluded.notifications_enabled,
          default_resume_folder = excluded.default_resume_folder, default_download_folder = excluded.default_download_folder,
          updated_at = now()
      `,
      [
        userId,
        input.theme,
        input.timezone,
        input.language,
        input.dateFormat,
        input.notificationsEnabled,
        input.defaultResumeFolder,
        input.defaultDownloadFolder,
      ],
    );
    return this.get(userId);
  }
}
