import { Module } from '@nestjs/common';
import { SetupController } from './setup.controller';
import { SetupService } from './setup.service';
import { UsersRepository } from '../users/users.repository';

@Module({
  controllers: [SetupController],
  providers: [SetupService, UsersRepository],
})
export class SetupModule {}
