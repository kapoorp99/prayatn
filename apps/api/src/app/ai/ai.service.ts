import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { AiRepository, ProfessionalProfileRecord, AiPreferencesRecord, AiActivityRecord } from './ai.repository';
import { SecretsService } from '../secrets/secrets.service';
import {
  ProfessionalProfileDto,
  AiPreferencesDto,
  AiActivityDto,
} from '@prayatn/shared-types';

@Injectable()
export class AiService {
  constructor(
    private readonly repo: AiRepository,
    private readonly secrets: SecretsService,
  ) {}

  // Helpers to map database records to DTOs
  private mapProfile(record: ProfessionalProfileRecord | null): ProfessionalProfileDto {
    if (!record) {
      return {
        skills: [],
        experience: [],
        education: [],
        projects: [],
        certifications: [],
        portfolioLinks: [],
        socialLinks: [],
      };
    }
    return {
      skills: record.skills || [],
      experience: record.experience || [],
      education: record.education || [],
      projects: record.projects || [],
      certifications: record.certifications || [],
      portfolioLinks: record.portfolio_links || [],
      socialLinks: record.social_links || [],
    };
  }

  private mapPreferences(record: AiPreferencesRecord | null): AiPreferencesDto {
    if (!record) {
      return {
        defaultModel: 'gemini-2.5-flash',
        writingTone: 'professional',
        creativityLevel: 0.7,
        responseLength: 'medium',
      };
    }
    return {
      defaultModel: record.default_model,
      writingTone: record.writing_tone,
      creativityLevel: Number(record.creativity_level),
      responseLength: record.response_length as any,
    };
  }

  private mapActivity(record: AiActivityRecord): AiActivityDto {
    return {
      id: record.id,
      agentType: record.agent_type,
      action: record.action,
      inputContext: record.input_context,
      outputText: record.output_text,
      createdAt: record.created_at.toISOString(),
    };
  }

  // Profile
  async getProfile(userId: string): Promise<ProfessionalProfileDto> {
    const profile = await this.repo.getProfile(userId);
    return this.mapProfile(profile);
  }

  async updateProfile(userId: string, dto: Partial<ProfessionalProfileDto>): Promise<ProfessionalProfileDto> {
    const dbProfile = await this.repo.upsertProfile(userId, {
      skills: dto.skills,
      experience: dto.experience,
      education: dto.education,
      projects: dto.projects,
      certifications: dto.certifications,
      portfolio_links: dto.portfolioLinks,
      social_links: dto.socialLinks,
    });
    return this.mapProfile(dbProfile);
  }

  // Preferences
  async getPreferences(userId: string): Promise<AiPreferencesDto> {
    const prefs = await this.repo.getPreferences(userId);
    return this.mapPreferences(prefs);
  }

  async updatePreferences(userId: string, dto: Partial<AiPreferencesDto>): Promise<AiPreferencesDto> {
    const prefs = await this.repo.upsertPreferences(userId, {
      default_model: dto.defaultModel,
      writing_tone: dto.writingTone,
      creativity_level: dto.creativityLevel,
      response_length: dto.responseLength,
    });
    return this.mapPreferences(prefs);
  }

  // Activity History
  async getActivityHistory(userId: string): Promise<AiActivityDto[]> {
    const history = await this.repo.getHistory(userId);
    return history.map((h) => this.mapActivity(h));
  }

  // Helper to fetch Gemini API Key
  private async getGeminiKey(userId: string): Promise<string> {
    const result = await this.repo['database'].query<{
      encrypted_api_key: string | null;
    }>(
      'select encrypted_api_key from ai_provider_configs where user_id = $1 and provider = $2',
      [userId, 'gemini'],
    );
    const key = result.rows[0]?.encrypted_api_key;
    if (!key) {
      throw new BadRequestException('Please configure your Gemini API Key in Settings first.');
    }
    return this.secrets.decrypt(key);
  }

  // Helper to query Gemini
  private async callGemini(
    userId: string,
    prompt: string,
    systemInstruction?: string,
    schema?: any,
  ): Promise<string> {
    const apiKey = await this.getGeminiKey(userId);
    const prefs = await this.getPreferences(userId);
    const model = prefs.defaultModel || 'gemini-2.5-flash';

    const body: any = {
      contents: [{ parts: [{ text: prompt }] }],
    };

    if (systemInstruction) {
      body.systemInstruction = {
        parts: [{ text: systemInstruction }],
      };
    }

    if (schema) {
      body.generationConfig = {
        responseMimeType: 'application/json',
        responseSchema: schema,
      };
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Gemini API call failed: ${errText}`);
    }

    const resJson = await response.json();
    const output = resJson.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!output) {
      throw new Error('Gemini API returned an empty output');
    }
    return output;
  }

  // Epic 1: Import details from parsed resume
  async importFromResume(userId: string, resumeId: string): Promise<ProfessionalProfileDto> {
    // 1. Fetch resume
    const resResult = await this.repo['database'].query<{
      parsed_text: string | null;
      parsed_sections: any;
    }>('select parsed_text, parsed_sections from resumes where user_id = $1 and id = $2', [
      userId,
      resumeId,
    ]);
    const resume = resResult.rows[0];
    if (!resume) throw new NotFoundException('Resume not found');

    const textToParse = resume.parsed_text || JSON.stringify(resume.parsed_sections || {});
    if (!textToParse) {
      throw new BadRequestException('Resume has no text content parsed yet.');
    }

    // Use Gemini to structure the resume text into the Professional Profile DTO
    const prompt = `Analyze the following resume content and extract the details strictly matching the schema structure.
Resume Content:
${textToParse}`;

    const systemInstruction = `You are an expert AI parser. You must parse resume text and return structured JSON representing professional profile fields:
- skills: array of strings
- experience: array of objects { company, role, startDate, endDate, description }
- education: array of objects { school, degree, fieldOfStudy, startDate, endDate, description }
- projects: array of objects { name, description, url, technologies }
- certifications: array of objects { name, issuer, date, url }
- portfolioLinks: array of objects { label, url }
- socialLinks: array of objects { platform, url }`;

    const schema = {
      type: 'OBJECT',
      properties: {
        skills: { type: 'ARRAY', items: { type: 'STRING' } },
        experience: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              company: { type: 'STRING' },
              role: { type: 'STRING' },
              startDate: { type: 'STRING' },
              endDate: { type: 'STRING' },
              description: { type: 'STRING' },
            },
            required: ['company', 'role', 'startDate', 'endDate', 'description'],
          },
        },
        education: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              school: { type: 'STRING' },
              degree: { type: 'STRING' },
              fieldOfStudy: { type: 'STRING' },
              startDate: { type: 'STRING' },
              endDate: { type: 'STRING' },
              description: { type: 'STRING' },
            },
            required: ['school', 'degree', 'fieldOfStudy', 'startDate', 'endDate', 'description'],
          },
        },
        projects: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              name: { type: 'STRING' },
              description: { type: 'STRING' },
              url: { type: 'STRING' },
              technologies: { type: 'ARRAY', items: { type: 'STRING' } },
            },
            required: ['name', 'description', 'technologies'],
          },
        },
        certifications: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              name: { type: 'STRING' },
              issuer: { type: 'STRING' },
              date: { type: 'STRING' },
              url: { type: 'STRING' },
            },
            required: ['name', 'issuer', 'date'],
          },
        },
        portfolioLinks: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              label: { type: 'STRING' },
              url: { type: 'STRING' },
            },
            required: ['label', 'url'],
          },
        },
        socialLinks: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              platform: { type: 'STRING' },
              url: { type: 'STRING' },
            },
            required: ['platform', 'url'],
          },
        },
      },
      required: ['skills', 'experience', 'education', 'projects', 'certifications', 'portfolioLinks', 'socialLinks'],
    };

    const parsedJsonStr = await this.callGemini(userId, prompt, systemInstruction, schema);
    const parsedData = JSON.parse(parsedJsonStr);

    // Save to database
    return this.updateProfile(userId, parsedData);
  }

  // Epic 2: AI Resume Assistant
  async optimizeResumeSection(
    userId: string,
    resumeText: string,
    section: string,
    jobDescriptionText?: string,
  ): Promise<string> {
    const prefs = await this.getPreferences(userId);
    const tone = prefs.writingTone || 'professional';
    const length = prefs.responseLength || 'medium';

    const prompt = `Optimize the following text from a resume. Make sure it is highly professional, clear, and highlights achievements.
Text:
${resumeText}

${section ? `Target Section Focus: ${section}` : ''}
${jobDescriptionText ? `Target Job Description to align with:\n${jobDescriptionText}` : ''}
Writing Tone: ${tone}
Target Length: ${length}`;

    const output = await this.callGemini(
      userId,
      prompt,
      'You are a professional resume rewriting agent. Write optimized text and output only the optimized content, without any markdown enclosing backticks or prefix commentary.'
    );

    await this.repo.addHistoryEntry(userId, 'resume', 'optimize_section', { section, hasJd: !!jobDescriptionText }, output);
    return output.trim();
  }

  // Epic 3: AI Outreach Assistant
  async generateOutreach(
    userId: string,
    contactName: string,
    contactInfo: string,
    campaignTemplateBody: string,
    subjectTemplate: string,
  ): Promise<{ subject: string; body: string }> {
    const profile = await this.getProfile(userId);
    const prefs = await this.getPreferences(userId);

    const prompt = `Generate a personalized email subject and body for a recruiter or contact.
Contact Name: ${contactName}
Contact Details: ${contactInfo}
My Profile Summary:
- Experience: ${JSON.stringify(profile.experience)}
- Skills: ${profile.skills.join(', ')}

Email Template Subject: ${subjectTemplate}
Email Template Body: ${campaignTemplateBody}

Writing Tone: ${prefs.writingTone}
Creativity Level: ${prefs.creativityLevel}`;

    const schema = {
      type: 'OBJECT',
      properties: {
        subject: { type: 'STRING' },
        body: { type: 'STRING' },
      },
      required: ['subject', 'body'],
    };

    const resultStr = await this.callGemini(
      userId,
      prompt,
      'You are an expert recruitment outreach assistant. Personalize the templates based on the recipient details and my professional profile.',
      schema
    );

    const result = JSON.parse(resultStr);
    await this.repo.addHistoryEntry(
      userId,
      'outreach',
      'generate_outreach',
      { contactName },
      `Subject: ${result.subject}\n\n${result.body}`
    );
    return result;
  }

  // Epic 4: AI Writing Assistant
  async assistWriting(
    userId: string,
    text: string,
    action: 'rewrite' | 'grammar' | 'tone' | 'expand' | 'shorten' | 'summarize',
    options?: { targetTone?: string },
  ): Promise<string> {
    const prefs = await this.getPreferences(userId);
    const targetTone = options?.targetTone || prefs.writingTone || 'professional';

    let prompt = '';
    switch (action) {
      case 'rewrite':
        prompt = `Rewrite the following text to make it more engaging and clear:\n${text}`;
        break;
      case 'grammar':
        prompt = `Correct the grammar, spelling, and punctuation of the following text while keeping its meaning intact:\n${text}`;
        break;
      case 'tone':
        prompt = `Adjust the tone of the following text to be ${targetTone}:\n${text}`;
        break;
      case 'expand':
        prompt = `Expand the following content by adding relevant details and professional context:\n${text}`;
        break;
      case 'shorten':
        prompt = `Shorten the following content while preserving the core message and professionalism:\n${text}`;
        break;
      case 'summarize':
        prompt = `Provide a concise summary of the following content:\n${text}`;
        break;
    }

    const output = await this.callGemini(
      userId,
      prompt,
      'You are a professional writing assistant. Respond only with the updated/revised text, without commentary or markdown containers.'
    );

    await this.repo.addHistoryEntry(userId, 'writing', action, { textLength: text.length }, output);
    return output.trim();
  }
}
