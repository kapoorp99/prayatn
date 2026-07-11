import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AiService } from './ai.service';
import { AiRepository } from './ai.repository';

describe('AiService Regression Suite', () => {
  let databaseMock: any;
  let secretsMock: any;
  let repository: AiRepository;
  let service: AiService;

  beforeEach(() => {
    databaseMock = {
      query: vi.fn(async (sql: string, params?: any[]) => {
        // Stub all CREATE TABLE / schema queries
        if (
          sql.toLowerCase().includes('create table') ||
          sql.toLowerCase().includes('alter table') ||
          sql.toLowerCase().includes('create unique index')
        ) {
          return { rows: [], rowCount: 0 };
        }
        return { rows: [], rowCount: 0 };
      }),
      transaction: vi.fn(),
    };

    secretsMock = {
      encrypt: vi.fn((val: string) => `enc_${val}`),
      decrypt: vi.fn((val: string) => val.replace('enc_', '')),
    };

    repository = new AiRepository(databaseMock);
    service = new AiService(repository, secretsMock);
  });

  describe('Professional Profile CRUD', () => {
    it('should return empty lists if profile does not exist', async () => {
      const profile = await service.getProfile('user-1');

      expect(profile.skills).toEqual([]);
      expect(profile.experience).toEqual([]);
      expect(databaseMock.query).toHaveBeenCalledWith(
        'select * from professional_profiles where user_id = $1',
        ['user-1']
      );
    });

    it('should map database record fields correctly into DTO structure', async () => {
      const dbRecord = {
        id: 'prof-id',
        user_id: 'user-1',
        skills: ['NodeJS', 'TypeScript'],
        experience: [{ company: 'Google', role: 'SWE', startDate: '2020', endDate: '2023', description: 'Code' }],
        education: [],
        projects: [],
        certifications: [],
        portfolio_links: [],
        social_links: [],
      };
      
      databaseMock.query.mockImplementation(async (sql: string) => {
        if (sql.toLowerCase().includes('select * from professional_profiles')) {
          return { rows: [dbRecord], rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      });

      const profile = await service.getProfile('user-1');

      expect(profile.skills).toContain('NodeJS');
      expect(profile.experience[0].company).toBe('Google');
    });

    it('should save/update profile through upsert', async () => {
      const updatedProfile = {
        skills: ['NestJS'],
        experience: [],
        education: [],
        projects: [],
        certifications: [],
        portfolioLinks: [],
        socialLinks: [],
      };

      databaseMock.query.mockImplementation(async (sql: string) => {
        if (sql.toLowerCase().includes('insert into professional_profiles')) {
          return {
            rows: [{
              user_id: 'user-1',
              skills: ['NestJS'],
              experience: [],
              education: [],
              projects: [],
              certifications: [],
              portfolio_links: [],
              social_links: [],
            }],
            rowCount: 1
          };
        }
        return { rows: [], rowCount: 0 };
      });

      const result = await service.updateProfile('user-1', updatedProfile);

      expect(result.skills).toContain('NestJS');
    });
  });

  describe('AI Preferences', () => {
    it('should return default preferences if none exist in database', async () => {
      const prefs = await service.getPreferences('user-1');

      expect(prefs.defaultModel).toBe('gemini-2.5-flash');
      expect(prefs.writingTone).toBe('professional');
      expect(prefs.creativityLevel).toBe(0.7);
    });

    it('should save and update preferences correctly', async () => {
      const newPrefs = {
        defaultModel: 'gemini-2.5-pro',
        writingTone: 'casual',
        creativityLevel: 0.9,
        responseLength: 'short' as const,
      };

      databaseMock.query.mockImplementation(async (sql: string) => {
        if (sql.toLowerCase().includes('insert into ai_preferences')) {
          return {
            rows: [{
              default_model: 'gemini-2.5-pro',
              writing_tone: 'casual',
              creativity_level: 0.9,
              response_length: 'short',
            }],
            rowCount: 1
          };
        }
        return { rows: [], rowCount: 0 };
      });

      const result = await service.updatePreferences('user-1', newPrefs);

      expect(result.defaultModel).toBe('gemini-2.5-pro');
      expect(result.writingTone).toBe('casual');
      expect(result.creativityLevel).toBe(0.9);
      expect(result.responseLength).toBe('short');
    });
  });

  describe('AI Activity History', () => {
    it('should return array of history records mapped to DTO format', async () => {
      const records = [
        {
          id: 'hist-1',
          agent_type: 'resume',
          action: 'optimize',
          input_context: { section: 'exp' },
          output_text: 'optimized content',
          created_at: new Date('2026-07-08T12:00:00Z'),
        },
      ];
      databaseMock.query.mockImplementation(async (sql: string) => {
        if (sql.toLowerCase().includes('select * from ai_activity_history')) {
          return { rows: records, rowCount: 1 };
        }
        return { rows: [], rowCount: 0 };
      });

      const history = await service.getActivityHistory('user-1');

      expect(history).toHaveLength(1);
      expect(history[0].id).toBe('hist-1');
      expect(history[0].agentType).toBe('resume');
      expect(history[0].outputText).toBe('optimized content');
    });
  });
});
