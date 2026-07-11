import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ConnectedAccountDto, OAuthStartDto } from '@prayatn/shared-types';
import { SecretsService } from '../secrets/secrets.service';
import {
  ConnectedAccountRecord,
  IntegrationsRepository,
} from './integrations.repository';

@Injectable()
export class OAuthService {
  constructor(
    private readonly config: ConfigService,
    private readonly repo: IntegrationsRepository,
    private readonly secrets: SecretsService,
  ) {}

  async listAccounts(userId: string): Promise<ConnectedAccountDto[]> {
    return (await this.repo.listAccounts(userId)).map(this.toDto);
  }

  createAuthorizationUrl(userId: string): OAuthStartDto {
    const clientId = this.config.get<string>('GOOGLE_OAUTH_CLIENT_ID');
    const redirectUri = this.config.get<string>('GOOGLE_OAUTH_REDIRECT_URI');
    if (!clientId || !redirectUri) {
      throw new BadRequestException('Google OAuth is not configured');
    }

    const scopes = this.config
      .get<string>('GOOGLE_OAUTH_SCOPES', '')
      .split(' ')
      .filter(Boolean);
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      access_type: 'offline',
      prompt: 'consent',
      scope: scopes.join(' '),
      state: Buffer.from(JSON.stringify({ userId })).toString('base64url'),
    });

    return {
      authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
    };
  }

  async handleCallback(code: string, state: string): Promise<void> {
    const { userId } = JSON.parse(
      Buffer.from(state, 'base64url').toString('utf8'),
    ) as { userId: string };
    const clientId = this.config.get<string>('GOOGLE_OAUTH_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_OAUTH_CLIENT_SECRET');
    const redirectUri = this.config.get<string>('GOOGLE_OAUTH_REDIRECT_URI');
    if (!clientId || !clientSecret || !redirectUri) {
      throw new BadRequestException('Google OAuth is not configured');
    }

    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenResponse.ok)
      throw new BadRequestException('Google token exchange failed');
    const token = (await tokenResponse.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
    };
    if (!token.refresh_token)
      throw new BadRequestException('Google did not return a refresh token');

    const profileResponse = await fetch(
      'https://www.googleapis.com/oauth2/v2/userinfo',
      {
        headers: { Authorization: `Bearer ${token.access_token}` },
      },
    );
    if (!profileResponse.ok)
      throw new BadRequestException('Google profile lookup failed');
    const profile = (await profileResponse.json()) as {
      id: string;
      email: string;
      name?: string;
      picture?: string;
    };

    await this.repo.upsertGoogleAccount({
      user_id: userId,
      provider: 'google',
      provider_account_id: profile.id,
      email: profile.email,
      display_name: profile.name ?? null,
      picture_url: profile.picture ?? null,
      alias: null,
      encrypted_refresh_token: this.secrets.encrypt(token.refresh_token),
      access_token_expires_at: token.expires_in
        ? new Date(Date.now() + token.expires_in * 1000)
        : null,
      scopes: token.scope?.split(' ') ?? [],
      status: 'connected',
      is_default: false,
      last_successful_sync_at: null,
      last_health_check_at: new Date(),
      last_error: null,
    });
  }

  async updateAccount(
    userId: string,
    id: string,
    alias: string | null,
    isDefault: boolean,
  ) {
    await this.repo.updateAccount(userId, id, alias, isDefault);
    return { saved: true };
  }

  async disconnect(userId: string, id: string) {
    await this.repo.deleteAccount(userId, id);
    return { disconnected: true };
  }

  async checkAccount(userId: string, id: string) {
    const account = (await this.repo.listAccounts(userId)).find(
      (item) => item.id === id,
    );
    if (!account) throw new BadRequestException('Connected account not found');

    const clientId = this.config.get<string>('GOOGLE_OAUTH_CLIENT_ID');
    const clientSecret = this.config.get<string>('GOOGLE_OAUTH_CLIENT_SECRET');
    if (!clientId || !clientSecret) {
      const lastError = 'Google OAuth credentials are not configured';
      await this.repo.updateAccountHealth(userId, id, 'error', lastError);
      return this.toDto({
        ...account,
        status: 'error',
        last_health_check_at: new Date(),
        last_error: lastError,
      });
    }

    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: this.secrets.decrypt(account.encrypted_refresh_token),
        grant_type: 'refresh_token',
      }),
    });
    const status = response.ok ? 'connected' : 'needs_reconnect';
    const lastError = response.ok ? null : 'Google token refresh failed';
    await this.repo.updateAccountHealth(userId, id, status, lastError);

    return this.toDto({
      ...account,
      status,
      last_health_check_at: new Date(),
      last_error: lastError,
    });
  }

  private toDto(record: ConnectedAccountRecord): ConnectedAccountDto {
    return {
      id: record.id,
      provider: 'google',
      email: record.email,
      displayName: record.display_name,
      pictureUrl: record.picture_url,
      alias: record.alias,
      scopes: record.scopes,
      status: record.status,
      isDefault: record.is_default,
      lastSuccessfulSyncAt:
        record.last_successful_sync_at?.toISOString() ?? null,
      lastHealthCheckAt: record.last_health_check_at?.toISOString() ?? null,
      lastError: record.last_error,
    };
  }
}
