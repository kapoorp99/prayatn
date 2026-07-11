import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import type { UserDto } from '@prayatn/shared-types';
import { UsersRepository } from './users.repository';
import type { UserRecord } from './user-record';

@Injectable()
export class UsersService {
  constructor(private readonly users: UsersRepository) {}

  toDto(user: UserRecord): UserDto {
    return {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
    };
  }

  async getCurrentUser(userId: string): Promise<UserDto> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return this.toDto(user);
  }

  async updateProfile(
    userId: string,
    username: string,
    fullName: string,
  ): Promise<UserDto> {
    const existing = await this.users.findByUsername(username);
    if (existing && existing.id !== userId) {
      throw new ConflictException('Username is already taken');
    }

    return this.toDto(
      await this.users.updateProfile(userId, username, fullName),
    );
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    await this.users.updatePassword(userId, await bcrypt.hash(newPassword, 12));
  }
}
