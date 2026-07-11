import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bullmq';
import { randomUUID } from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AiProviderService } from '../integrations/ai-provider.service';
import { QueueService } from '../queue/queue.service';
import { SecretsService } from '../secrets/secrets.service';
import { ResumesRepository } from './resumes.repository';

import type {
  ResumeDto,
  ResumeVersionDto,
  JobDescriptionDto,
  ResumeAnalysisDto,
} from '@prayatn/shared-types';
import {
  ResumeRecord,
  ResumeVersionRecord,
  JobDescriptionRecord,
  ResumeAnalysisRecord,
} from './resumes.repository';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { PDFParse } = require('pdf-parse');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const mammoth = require('mammoth');

@Injectable()
export class ResumesService implements OnModuleInit {
  private readonly logger = new Logger(ResumesService.name);
  private readonly uploadDir = join(process.cwd(), 'uploads', 'resumes');

  constructor(
    private readonly repo: ResumesRepository,
    private readonly aiProvider: AiProviderService,
    private readonly queue: QueueService,
    private readonly secrets: SecretsService,
    private readonly config: ConfigService,
  ) {}

  mapResume(record: ResumeRecord): ResumeDto {
    return {
      id: record.id,
      name: record.name,
      fileSize: record.file_size,
      mimeType: record.mime_type,
      parsedText: record.parsed_text,
      parsedSections: record.parsed_sections,
      parsingStatus: record.parsing_status,
      parsingError: record.parsing_error,
      driveFileId: record.drive_file_id,
      createdAt: record.created_at.toISOString(),
      updatedAt: record.updated_at.toISOString(),
    };
  }

  mapResumeVersion(record: ResumeVersionRecord): ResumeVersionDto {
    return {
      id: record.id,
      resumeId: record.resume_id,
      versionNumber: record.version_number,
      name: record.name,
      filePath: record.file_path,
      parsedText: record.parsed_text,
      parsedSections: record.parsed_sections,
      createdAt: record.created_at.toISOString(),
      updatedAt: record.updated_at.toISOString(),
    };
  }

  mapJobDescription(record: JobDescriptionRecord): JobDescriptionDto {
    return {
      id: record.id,
      title: record.title,
      company: record.company,
      rawText: record.raw_text,
      url: record.url,
      createdAt: record.created_at.toISOString(),
      updatedAt: record.updated_at.toISOString(),
    };
  }

  mapResumeAnalysis(record: ResumeAnalysisRecord): ResumeAnalysisDto {
    return {
      id: record.id,
      resumeId: record.resume_id,
      resumeVersionId: record.resume_version_id,
      jobDescriptionId: record.job_description_id,
      atsScore: record.ats_score,
      keywordMatches: record.keyword_matches || [],
      missingSkills: record.missing_skills || [],
      suggestions: record.suggestions || [],
      createdAt: record.created_at.toISOString(),
    };
  }

  async onModuleInit() {
    await mkdir(this.uploadDir, { recursive: true });
    // Register BullMQ background optimizer job handler
    this.queue.registerHandler('optimize-resume', (job) =>
      this.handleOptimizationJob(job),
    );
  }

  // Resume CRUD
  async listResumes(userId: string) {
    return this.repo.listResumes(userId);
  }

  async getResume(userId: string, id: string) {
    const resume = await this.repo.findResumeById(userId, id);
    if (!resume) throw new NotFoundException('Resume not found');
    return resume;
  }

  async uploadResume(
    userId: string,
    name: string,
    fileBuffer: Buffer,
    mimeType: string,
  ) {
    const fileId = randomUUID();
    const extension = mimeType === 'application/pdf' ? '.pdf' : '.docx';
    const filePath = join(this.uploadDir, `${fileId}${extension}`);

    await writeFile(filePath, fileBuffer);

    // Try to upload to Google Drive if configured
    const driveFileId = await this.uploadToGoogleDrive(
      userId,
      name,
      fileBuffer,
      mimeType,
    );

    const resume = await this.repo.createResume({
      user_id: userId,
      name,
      file_path: filePath,
      file_size: fileBuffer.length,
      mime_type: mimeType,
      drive_file_id: driveFileId,
    });

    // Run parsing in the background
    void this.triggerParsing(userId, resume.id);

    return resume;
  }

  async renameResume(userId: string, id: string, name: string) {
    await this.getResume(userId, id);
    await this.repo.renameResume(userId, id, name);
    return { success: true };
  }

  async deleteResume(userId: string, id: string) {
    const resume = await this.getResume(userId, id);
    try {
      await unlink(resume.file_path);
    } catch (err) {
      this.logger.error(`Failed to delete resume file: ${resume.file_path}`, err);
    }
    await this.repo.deleteResume(userId, id);
    return { success: true };
  }

  async downloadResumeFile(userId: string, id: string) {
    const resume = await this.getResume(userId, id);
    const buffer = await readFile(resume.file_path);
    return {
      buffer,
      name: resume.name,
      mimeType: resume.mime_type,
    };
  }

  // Parse Text and Sections
  async triggerParsing(userId: string, id: string) {
    const resume = await this.getResume(userId, id);
    await this.repo.updateResumeParsing(id, { status: 'processing' });

    try {
      // 1. Extract raw text locally
      let rawText = '';
      if (resume.mime_type === 'application/pdf') {
        const fileBuffer = await readFile(resume.file_path);
        const parser = new PDFParse({ data: new Uint8Array(fileBuffer) });
        await parser.load();
        const data = await parser.getText();
        rawText = data.text;
      } else {
        const res = await mammoth.extractRawText({
          path: resume.file_path,
        });
        rawText = res.value;
      }

      if (!rawText || !rawText.trim()) {
        throw new Error('Extracted text is empty');
      }

      // 2. Use Gemini to segment sections
      const sections = await this.extractSectionsWithAI(userId, rawText);

      await this.repo.updateResumeParsing(id, {
        status: 'completed',
        text: rawText,
        sections,
      });
    } catch (err: any) {
      this.logger.error(`Parsing failed for resume ${id}: ${err.message}`, err);
      await this.repo.updateResumeParsing(id, {
        status: 'failed',
        error: err.message || 'Unknown parsing error',
      });
    }
  }

  private async extractSectionsWithAI(userId: string, rawText: string) {
    const key = await this.getGeminiKey(userId);
    const model = 'gemini-2.5-flash';

    const prompt = `
      Identify and extract structured sections from the following resume text.
      Return a JSON object containing the fields: 'summary', 'skills', 'experience', 'education', and 'projects'.
      Categorize sections accurately. Clean up formatting, removing symbols.
      
      Resume text:
      ${rawText}
    `;

    const schema = {
      type: 'OBJECT',
      properties: {
        summary: { type: 'STRING' },
        skills: { type: 'ARRAY', items: { type: 'STRING' } },
        experience: { type: 'ARRAY', items: { type: 'STRING' } },
        education: { type: 'ARRAY', items: { type: 'STRING' } },
        projects: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['summary', 'skills', 'experience', 'education', 'projects'],
    };

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: schema,
          },
        }),
      },
    );

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini section extraction failed: ${errText}`);
    }

    const resJson = await response.json();
    const textOut = resJson.candidates?.[0]?.content?.parts?.[0]?.text;
    return JSON.parse(textOut);
  }

  // Resume Versions
  async listVersions(userId: string, resumeId: string) {
    await this.getResume(userId, resumeId);
    return this.repo.listVersions(userId, resumeId);
  }

  async createVersion(
    userId: string,
    resumeId: string,
    name: string,
    text: string,
    sections: Record<string, any>,
  ) {
    await this.getResume(userId, resumeId);
    return this.repo.createVersion({
      resume_id: resumeId,
      user_id: userId,
      name,
      parsed_text: text,
      parsed_sections: sections,
    });
  }

  async restoreVersion(userId: string, resumeId: string, versionId: string) {
    await this.getResume(userId, resumeId);
    await this.repo.restoreVersion(userId, resumeId, versionId);
    return { success: true };
  }

  // Job Descriptions CRUD
  async listJobDescriptions(userId: string) {
    return this.repo.listJobDescriptions(userId);
  }

  async getJobDescription(userId: string, id: string) {
    const jd = await this.repo.findJobDescriptionById(userId, id);
    if (!jd) throw new NotFoundException('Job description not found');
    return jd;
  }

  async createJobDescription(
    userId: string,
    title: string,
    company: string | null,
    rawText: string,
    url: string | null,
  ) {
    return this.repo.createJobDescription({
      user_id: userId,
      title,
      company,
      raw_text: rawText,
      url,
    });
  }

  async updateJobDescription(
    userId: string,
    id: string,
    title: string,
    company: string | null,
    rawText: string,
    url: string | null,
  ) {
    await this.getJobDescription(userId, id);
    return this.repo.updateJobDescription(userId, id, {
      title,
      company,
      raw_text: rawText,
      url,
    });
  }

  async deleteJobDescription(userId: string, id: string) {
    await this.getJobDescription(userId, id);
    await this.repo.deleteJobDescription(userId, id);
    return { success: true };
  }

  // Resume Analyses CRUD
  async listAnalyses(userId: string, resumeId?: string) {
    return this.repo.listAnalyses(userId, resumeId);
  }

  async getAnalysis(userId: string, id: string) {
    const analysis = await this.repo.findAnalysisById(userId, id);
    if (!analysis) throw new NotFoundException('Analysis not found');
    return analysis;
  }

  async analyzeResume(
    userId: string,
    resumeId: string,
    jobDescriptionId: string,
    versionId?: string,
  ) {
    const resume = await this.getResume(userId, resumeId);
    const jd = await this.getJobDescription(userId, jobDescriptionId);

    let resumeText = resume.parsed_text || '';
    if (versionId) {
      const ver = await this.repo.findVersionById(userId, resumeId, versionId);
      if (ver) {
        resumeText = ver.parsed_text || '';
      }
    }

    if (!resumeText) {
      throw new BadRequestException('Resume must be parsed before analysis');
    }

    const key = await this.getGeminiKey(userId);
    const model = 'gemini-2.5-flash';

    const prompt = `
      You are an expert ATS (Applicant Tracking System) reviewer.
      Compare the following resume text with the job description.
      Identify keyword matches, missing skills/keywords, and output an ATS alignment score from 0 to 100.
      Provide constructive suggestions to optimize the resume.
      
      Resume content:
      ${resumeText}
      
      Job Description content:
      ${jd.raw_text}
    `;

    const schema = {
      type: 'OBJECT',
      properties: {
        atsScore: { type: 'INTEGER' },
        keywordMatches: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              keyword: { type: 'STRING' },
              matched: { type: 'BOOLEAN' },
            },
            required: ['keyword', 'matched'],
          },
        },
        missingSkills: { type: 'ARRAY', items: { type: 'STRING' } },
        suggestions: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['atsScore', 'keywordMatches', 'missingSkills', 'suggestions'],
    };

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: schema,
          },
        }),
      },
    );

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini analysis failed: ${errText}`);
    }

    const resJson = await response.json();
    const textOut = resJson.candidates?.[0]?.content?.parts?.[0]?.text;
    const result = JSON.parse(textOut);

    return this.repo.createAnalysis({
      user_id: userId,
      resume_id: resumeId,
      resume_version_id: versionId || null,
      job_description_id: jobDescriptionId,
      ats_score: result.atsScore,
      keyword_matches: result.keywordMatches,
      missing_skills: result.missingSkills,
      suggestions: result.suggestions,
      raw_analysis: textOut,
    });
  }

  // Resume Optimization
  async queueOptimization(
    userId: string,
    resumeId: string,
    jobDescriptionId: string,
    versionId?: string,
    instructions?: string,
  ) {
    const job = await this.queue.addJob('optimize-resume', {
      userId,
      resumeId,
      jobDescriptionId,
      versionId,
      instructions,
    });
    return { jobId: job.id };
  }

  async getOptimizationJobStatus(userId: string, jobId: string) {
    const job = await this.queue.getJob(jobId);
    if (!job) throw new NotFoundException('Job not found');

    const state = await job.getState();
    const returnValue = job.returnvalue as any;
    const failedReason = job.failedReason;

    return {
      id: job.id,
      status: state === 'completed' ? 'completed' : state === 'failed' ? 'failed' : 'processing',
      optimizedText: returnValue?.optimizedText,
      error: failedReason || returnValue?.error,
    };
  }

  private async handleOptimizationJob(job: Job) {
    const { userId, resumeId, jobDescriptionId, versionId, instructions } = job.data;
    try {
      const resume = await this.getResume(userId, resumeId);
      const jd = await this.getJobDescription(userId, jobDescriptionId);

      let resumeText = resume.parsed_text || '';
      if (versionId) {
        const ver = await this.repo.findVersionById(userId, resumeId, versionId);
        if (ver) {
          resumeText = ver.parsed_text || '';
        }
      }

      if (!resumeText) {
        throw new Error('Resume is empty or unparsed');
      }

      const key = await this.getGeminiKey(userId);
      const model = 'gemini-2.5-pro'; // Pro handles rewriting/optimization much better

      const prompt = `
        You are a world-class professional resume writer.
        Optimize the following resume text to match the job description.
        Emphasize achievements, key accomplishments, and match relevant skills naturally.
        Do NOT invent any fictional details or modify real facts, but restructure and rewrite descriptions.
        Keep the output in clean, readable markdown format.
        
        Optional Guidelines:
        ${instructions || 'No additional instructions.'}
        
        Resume text:
        ${resumeText}
        
        Job Description:
        ${jd.raw_text}
      `;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
          }),
        },
      );

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Gemini optimization failed: ${errText}`);
      }

      const resJson = await response.json();
      const optimizedText = resJson.candidates?.[0]?.content?.parts?.[0]?.text;

      // Extract sections again from the optimized resume to keep sections structured
      let optimizedSections = resume.parsed_sections;
      try {
        optimizedSections = await this.extractSectionsWithAI(userId, optimizedText);
      } catch (err) {
        this.logger.warn('Failed to parse sections of optimized resume', err);
      }

      return {
        optimizedText,
        optimizedSections,
      };
    } catch (err: any) {
      return {
        error: err.message || 'Gemini optimization failed',
      };
    }
  }

  async saveOptimizedVersion(
    userId: string,
    resumeId: string,
    name: string,
    text: string,
    sections: Record<string, any>,
  ) {
    return this.createVersion(userId, resumeId, name, text, sections);
  }

  async getStats(userId: string) {
    return this.repo.getStats(userId);
  }

  // Utilities
  private async getGeminiKey(userId: string): Promise<string> {
    const config = await this.aiProvider.getGeminiConfig(userId);
    if (!config.configured) {
      throw new BadRequestException(
        'Gemini API key is not configured. Please go to Settings > AI Providers to configure it.',
      );
    }
    const stored = await this.repo.ensureSchema().then(() =>
      this.repo.listResumes(userId).then(async () => {
        // Just querying database directly to prevent module circular dependencies
        const result = await this.repo['database'].query<{
          encrypted_api_key: string | null;
        }>(
          'select encrypted_api_key from ai_provider_configs where user_id = $1 and provider = $2',
          [userId, 'gemini'],
        );
        return result.rows[0]?.encrypted_api_key;
      }),
    );
    if (!stored) {
      throw new BadRequestException('Gemini key not found');
    }
    return this.secrets.decrypt(stored);
  }

  async uploadToGoogleDrive(
    userId: string,
    name: string,
    fileBuffer: Buffer,
    mimeType: string,
  ): Promise<string | null> {
    try {
      // 1. Fetch connected account
      const accountResult = await this.repo['database'].query<{
        encrypted_refresh_token: string;
        scopes: string[];
      }>(
        `select encrypted_refresh_token, scopes from connected_accounts where user_id = $1 and provider = $2`,
        [userId, 'google'],
      );
      const account = accountResult.rows[0];
      if (!account) return null;

      const hasDriveScope = account.scopes.some(s => s.includes('drive'));
      if (!hasDriveScope) return null;

      // 2. Get client credentials
      const clientId = this.config.get<string>('GOOGLE_OAUTH_CLIENT_ID');
      const clientSecret = this.config.get<string>('GOOGLE_OAUTH_CLIENT_SECRET');
      if (!clientId || !clientSecret) return null;

      // 3. Refresh access token
      const refreshToken = this.secrets.decrypt(account.encrypted_refresh_token);
      const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        }),
      });

      if (!tokenResponse.ok) {
        this.logger.error(`Failed to refresh Google token for Drive upload`);
        return null;
      }

      const tokenData = await tokenResponse.json() as { access_token: string };
      const accessToken = tokenData.access_token;

      // 4. Upload to Google Drive using multipart upload
      const boundary = 'prayatn_multipart_boundary';
      const metadata = {
        name: name,
        mimeType: mimeType,
      };

      const metadataPart = [
        `--${boundary}`,
        'Content-Type: application/json; charset=UTF-8',
        '',
        JSON.stringify(metadata),
        '',
      ].join('\r\n');

      const fileHeaderPart = [
        `--${boundary}`,
        `Content-Type: ${mimeType}`,
        '',
        '',
      ].join('\r\n');

      const footerPart = `\r\n--${boundary}--`;

      const requestBody = Buffer.concat([
        Buffer.from(metadataPart, 'utf8'),
        Buffer.from(fileHeaderPart, 'utf8'),
        fileBuffer,
        Buffer.from(footerPart, 'utf8'),
      ]);

      const uploadResponse = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
            'Content-Length': requestBody.length.toString(),
          },
          body: requestBody,
        },
      );

      if (!uploadResponse.ok) {
        const errText = await uploadResponse.text();
        this.logger.error(`Google Drive upload failed: ${errText}`);
        return null;
      }

      const uploadData = await uploadResponse.json() as { id: string };
      this.logger.log(`Successfully uploaded resume to Google Drive: ${uploadData.id}`);

      // Update last sync time
      await this.repo['database'].query(
        'update connected_accounts set last_successful_sync_at = now() where user_id = $1 and provider = $2',
        [userId, 'google'],
      );

      return uploadData.id;
    } catch (err) {
      this.logger.error('Error uploading to Google Drive', err);
      return null;
    }
  }
}
