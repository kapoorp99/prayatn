import { ConflictException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import type { SetupStatusDto, UserDto } from '@prayatn/shared-types';
import { UsersRepository } from '../users/users.repository';

@Injectable()
export class SetupService {
  constructor(private readonly users: UsersRepository) {}

  async getStatus(): Promise<SetupStatusDto> {
    try {
      return {
        available: !(await this.users.hasAnyUsers()),
      };
    } catch (error) {
      // If table relation doesn't exist yet, setup is available
      return {
        available: true,
      };
    }
  }

  async createInitialAdmin(
    username: string,
    fullName: string,
    password: string,
  ): Promise<UserDto> {
    if (await this.users.hasAnyUsers()) {
      throw new ConflictException('Setup has already been completed');
    }

    const user = await this.users.createUser(
      username,
      fullName,
      await bcrypt.hash(password, 12),
      'admin',
    );

    return {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
    };
  }
}
