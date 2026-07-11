import { Injectable } from '@nestjs/common';
import type { AiProviderConfigDto } from '@prayatn/shared-types';
import { SecretsService } from '../secrets/secrets.service';
import { DatabaseService } from '../database/database.service';
import { IntegrationsRepository } from './integrations.repository';

@Injectable()
export class AiProviderService {
  constructor(
    private readonly database: DatabaseService,
    private readonly secrets: SecretsService,
    private readonly integrations: IntegrationsRepository,
  ) {}

  async getGeminiConfig(userId: string): Promise<AiProviderConfigDto> {
    await this.integrations.ensureSchema();
    const result = await this.database.query<{
      encrypted_api_key: string | null;
      default_model: string | null;
      status: 'configured' | 'not_configured' | 'error';
      last_health_check_at: Date | null;
      last_error: string | null;
    }>(
      'select * from ai_provider_configs where user_id = $1 and provider = $2',
      [userId, 'gemini'],
    );
    const row = result.rows[0];
    return {
      provider: 'gemini',
      configured: Boolean(row?.encrypted_api_key),
      defaultModel: row?.default_model ?? null,
      status: row?.status ?? 'not_configured',
      lastHealthCheckAt: row?.last_health_check_at?.toISOString() ?? null,
      lastError: row?.last_error ?? null,
    };
  }

  async saveGeminiConfig(
    userId: string,
    apiKey: string,
    defaultModel: string,
  ): Promise<AiProviderConfigDto> {
    await this.integrations.ensureSchema();
    await this.database.query(
      `
        insert into ai_provider_configs (user_id, provider, encrypted_api_key, default_model, status, last_health_check_at, last_error)
        values ($1, 'gemini', $2, $3, 'configured', now(), null)
        on conflict (user_id, provider)
        do update set encrypted_api_key = excluded.encrypted_api_key, default_model = excluded.default_model,
          status = 'configured', last_health_check_at = now(), last_error = null, updated_at = now()
      `,
      [userId, this.secrets.encrypt(apiKey), defaultModel],
    );
    return this.getGeminiConfig(userId);
  }

  async testGemini(userId: string, apiKey?: string, defaultModel?: string) {
    const configured = await this.getGeminiConfig(userId);
    const stored = await this.database.query<{ encrypted_api_key: string | null }>(
      'select encrypted_api_key from ai_provider_configs where user_id = $1 and provider = $2',
      [userId, 'gemini'],
    );
    const key =
      apiKey ||
      (stored.rows[0]?.encrypted_api_key
        ? this.secrets.decrypt(stored.rows[0].encrypted_api_key)
        : '');
    const healthy = key.length > 0;
    let lastError: string | null = healthy ? null : 'Gemini API key is required';

    if (healthy) {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
      );
      lastError = response.ok ? null : 'Gemini connection test failed';
    }

    return {
      provider: 'gemini',
      status: healthy && !lastError ? 'configured' : 'error',
      defaultModel:
        defaultModel ?? configured.defaultModel ?? 'gemini-2.5-flash',
      lastHealthCheckAt: new Date().toISOString(),
      lastError,
    };
  }

  async deleteGeminiConfig(userId: string): Promise<void> {
    await this.integrations.ensureSchema();
    await this.database.query(
      'delete from ai_provider_configs where user_id = $1 and provider = $2',
      [userId, 'gemini'],
    );
  }
}
