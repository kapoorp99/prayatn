import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { SetupService } from './setup.service';

class CreateInitialAdminDto {
  @IsString()
  @MinLength(3)
  @MaxLength(40)
  username!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(80)
  fullName!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

@Controller('setup')
export class SetupController {
  constructor(private readonly setup: SetupService) {}

  @Get('status')
  getStatus() {
    return this.setup.getStatus();
  }

  @Post()
  createInitialAdmin(@Body() body: CreateInitialAdminDto) {
    return this.setup.createInitialAdmin(
      body.username,
      body.fullName,
      body.password,
    );
  }
}
