import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import * as jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import type { AuthSessionDto, AuthTokensDto } from '@prayatn/shared-types';
import { UsersRepository } from '../users/users.repository';
import type { UserRecord } from '../users/user-record';
import type { JwtPayload } from './jwt-payload';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly config: ConfigService,
  ) {}

  async login(username: string, password: string): Promise<AuthSessionDto> {
    const user = await this.users.findByUsername(username);
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new UnauthorizedException('Invalid username or password');
    }

    return {
      user: this.toUserDto(user),
      ...(await this.issueTokens(user)),
    };
  }

  async refresh(refreshToken: string): Promise<AuthSessionDto> {
    const userId = this.parseRefreshToken(refreshToken);
    const user = await this.users.findById(userId);
    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const records = await this.users.findActiveRefreshTokens(user.id);
    for (const record of records) {
      if (await bcrypt.compare(refreshToken, record.token_hash)) {
        await this.users.revokeRefreshToken(record.id);
        return {
          user: this.toUserDto(user),
          ...(await this.issueTokens(user)),
        };
      }
    }

    throw new UnauthorizedException('Invalid refresh token');
  }

  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const userId = this.parseRefreshToken(refreshToken);
    const records = await this.users.findActiveRefreshTokens(userId);
    for (const record of records) {
      if (await bcrypt.compare(refreshToken, record.token_hash)) {
        await this.users.revokeRefreshToken(record.id);
        return;
      }
    }
  }

  verifyAccessToken(token: string): JwtPayload {
    try {
      return jwt.verify(token, this.jwtSecret()) as JwtPayload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  async issueTokens(user: UserRecord): Promise<AuthTokensDto> {
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
    };
    const expiresIn = this.config.get<string>(
      'JWT_ACCESS_TOKEN_TTL',
      '15m',
    ) as SignOptions['expiresIn'];
    const accessToken = jwt.sign(payload, this.jwtSecret(), { expiresIn });
    const refreshToken = `${user.id}.${randomBytes(48).toString('base64url')}`;
    const refreshDays = Number(
      this.config.get<string>('REFRESH_TOKEN_DAYS', '7'),
    );
    const expiresAt = new Date(Date.now() + refreshDays * 24 * 60 * 60 * 1000);

    await this.users.createRefreshToken(
      user.id,
      await bcrypt.hash(refreshToken, 12),
      expiresAt,
    );

    return { accessToken, refreshToken };
  }

  private parseRefreshToken(refreshToken: string): string {
    const [userId] = refreshToken.split('.');
    if (!userId) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return userId;
  }

  private jwtSecret(): string {
    return this.config.get<string>('JWT_SECRET', 'dev-only-change-me');
  }

  private toUserDto(user: UserRecord) {
    return {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
    };
  }
}
