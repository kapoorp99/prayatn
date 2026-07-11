import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ResumesService } from './resumes.service';

class RenameResumeDto {
  @IsString()
  @IsNotEmpty()
  name!: string;
}

class CreateVersionDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  text!: string;

  @IsNotEmpty()
  sections!: Record<string, any>;
}

class CreateJdDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsOptional()
  company?: string;

  @IsString()
  @IsNotEmpty()
  rawText!: string;

  @IsString()
  @IsOptional()
  url?: string;
}

class AnalyzeResumeDto {
  @IsString()
  @IsNotEmpty()
  jobDescriptionId!: string;

  @IsString()
  @IsOptional()
  versionId?: string;
}

class OptimizeResumeDto {
  @IsString()
  @IsNotEmpty()
  jobDescriptionId!: string;

  @IsString()
  @IsOptional()
  versionId?: string;

  @IsString()
  @IsOptional()
  instructions?: string;
}

@UseGuards(JwtAuthGuard)
@Controller('resumes')
export class ResumesController {
  constructor(private readonly service: ResumesService) {}

  @Get()
  async list(@CurrentUser('sub') userId: string) {
    const resumes = await this.service.listResumes(userId);
    return resumes.map((r) => this.service.mapResume(r));
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @CurrentUser('sub') userId: string,
    @UploadedFile() file: any, // Express.Multer.File
  ) {
    const resume = await this.service.uploadResume(
      userId,
      file.originalname,
      file.buffer,
      file.mimetype,
    );
    return this.service.mapResume(resume);
  }

  @Get('stats')
  stats(@CurrentUser('sub') userId: string) {
    return this.service.getStats(userId);
  }

  @Get('optimization/jobs/:jobId')
  jobStatus(
    @CurrentUser('sub') userId: string,
    @Param('jobId') jobId: string,
  ) {
    return this.service.getOptimizationJobStatus(userId, jobId);
  }

  @Get(':id')
  async get(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    const resume = await this.service.getResume(userId, id);
    return this.service.mapResume(resume);
  }

  @Patch(':id')
  rename(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() body: RenameResumeDto,
  ) {
    return this.service.renameResume(userId, id, body.name);
  }

  @Delete(':id')
  remove(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.deleteResume(userId, id);
  }

  @Get(':id/download')
  async download(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const file = await this.service.downloadResumeFile(userId, id);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(file.name)}"`,
    );
    res.send(file.buffer);
  }

  @Post(':id/parse')
  parse(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    void this.service.triggerParsing(userId, id);
    return { success: true };
  }

  // Versions
  @Get(':id/versions')
  async listVersions(
    @CurrentUser('sub') userId: string,
    @Param('id') resumeId: string,
  ) {
    const versions = await this.service.listVersions(userId, resumeId);
    return versions.map((v) => this.service.mapResumeVersion(v));
  }

  @Post(':id/versions')
  async createVersion(
    @CurrentUser('sub') userId: string,
    @Param('id') resumeId: string,
    @Body() body: CreateVersionDto,
  ) {
    const version = await this.service.createVersion(
      userId,
      resumeId,
      body.name,
      body.text,
      body.sections,
    );
    return this.service.mapResumeVersion(version);
  }

  @Post(':id/versions/:versionId/restore')
  restoreVersion(
    @CurrentUser('sub') userId: string,
    @Param('id') resumeId: string,
    @Param('versionId') versionId: string,
  ) {
    return this.service.restoreVersion(userId, resumeId, versionId);
  }

  // Analysis
  @Post(':id/analyze')
  async analyze(
    @CurrentUser('sub') userId: string,
    @Param('id') resumeId: string,
    @Body() body: AnalyzeResumeDto,
  ) {
    const analysis = await this.service.analyzeResume(
      userId,
      resumeId,
      body.jobDescriptionId,
      body.versionId,
    );
    return this.service.mapResumeAnalysis(analysis);
  }

  @Get(':id/analyses')
  async analyses(
    @CurrentUser('sub') userId: string,
    @Param('id') resumeId: string,
  ) {
    const analyses = await this.service.listAnalyses(userId, resumeId);
    return analyses.map((a) => this.service.mapResumeAnalysis(a));
  }

  // Optimization
  @Post(':id/optimize')
  optimize(
    @CurrentUser('sub') userId: string,
    @Param('id') resumeId: string,
    @Body() body: OptimizeResumeDto,
  ) {
    return this.service.queueOptimization(
      userId,
      resumeId,
      body.jobDescriptionId,
      body.versionId,
      body.instructions,
    );
  }

  @Post(':id/optimize/save')
  async saveOptimized(
    @CurrentUser('sub') userId: string,
    @Param('id') resumeId: string,
    @Body() body: CreateVersionDto,
  ) {
    const version = await this.service.saveOptimizedVersion(
      userId,
      resumeId,
      body.name,
      body.text,
      body.sections,
    );
    return this.service.mapResumeVersion(version);
  }
}

@UseGuards(JwtAuthGuard)
@Controller('job-descriptions')
export class JobDescriptionsController {
  constructor(private readonly service: ResumesService) {}

  @Get()
  async list(@CurrentUser('sub') userId: string) {
    const jds = await this.service.listJobDescriptions(userId);
    return jds.map((jd) => this.service.mapJobDescription(jd));
  }

  @Get(':id')
  async get(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    const jd = await this.service.getJobDescription(userId, id);
    return this.service.mapJobDescription(jd);
  }

  @Post()
  async create(@CurrentUser('sub') userId: string, @Body() body: CreateJdDto) {
    const jd = await this.service.createJobDescription(
      userId,
      body.title,
      body.company ?? null,
      body.rawText,
      body.url ?? null,
    );
    return this.service.mapJobDescription(jd);
  }

  @Put(':id')
  async update(
    @CurrentUser('sub') userId: string,
    @Param('id') id: string,
    @Body() body: CreateJdDto,
  ) {
    const jd = await this.service.updateJobDescription(
      userId,
      id,
      body.title,
      body.company ?? null,
      body.rawText,
      body.url ?? null,
    );
    return this.service.mapJobDescription(jd);
  }

  @Delete(':id')
  remove(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    return this.service.deleteJobDescription(userId, id);
  }
}

@UseGuards(JwtAuthGuard)
@Controller('analyses')
export class AnalysesController {
  constructor(private readonly service: ResumesService) {}

  @Get()
  async list(@CurrentUser('sub') userId: string) {
    const analyses = await this.service.listAnalyses(userId);
    return analyses.map((a) => this.service.mapResumeAnalysis(a));
  }

  @Get(':id')
  async get(@CurrentUser('sub') userId: string, @Param('id') id: string) {
    const analysis = await this.service.getAnalysis(userId, id);
    return this.service.mapResumeAnalysis(analysis);
  }
}
