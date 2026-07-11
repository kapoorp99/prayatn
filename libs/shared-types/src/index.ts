export enum AppEnvironment {
  Development = 'development',
  Test = 'test',
  Production = 'production',
}

export interface ApiResponse<T> {
  data: T;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  timestamp: string;
  services: Record<string, 'up' | 'down'>;
}

export interface UserDto {
  id: string;
  username: string;
  fullName: string;
  role: 'admin' | 'user';
}

export interface SetupStatusDto {
  available: boolean;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
}

export interface AuthSessionDto extends AuthTokensDto {
  user: UserDto;
}

export interface ConnectedAccountDto {
  id: string;
  provider: 'google';
  email: string;
  displayName: string | null;
  pictureUrl: string | null;
  alias: string | null;
  scopes: string[];
  status: 'connected' | 'needs_reconnect' | 'error';
  isDefault: boolean;
  lastSuccessfulSyncAt: string | null;
  lastHealthCheckAt: string | null;
  lastError: string | null;
}

export interface OAuthStartDto {
  authorizationUrl: string;
}

export interface AiProviderConfigDto {
  provider: 'gemini';
  configured: boolean;
  defaultModel: string | null;
  status: 'configured' | 'not_configured' | 'error';
  lastHealthCheckAt: string | null;
  lastError: string | null;
}

export interface ApplicationPreferencesDto {
  theme: 'system' | 'light' | 'dark';
  timezone: string;
  language: string;
  dateFormat: string;
  notificationsEnabled: boolean;
  defaultResumeFolder: string | null;
  defaultDownloadFolder: string | null;
}

export interface IntegrationHealthDto {
  googleAccounts: ConnectedAccountDto[];
  aiProvider: AiProviderConfigDto;
}

export interface ResumeDto {
  id: string;
  name: string;
  fileSize: number;
  mimeType: string;
  parsedText: string | null;
  parsedSections: Record<string, any> | null;
  parsingStatus: 'pending' | 'processing' | 'completed' | 'failed';
  parsingError: string | null;
  driveFileId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeVersionDto {
  id: string;
  resumeId: string;
  versionNumber: number;
  name: string;
  filePath: string | null;
  parsedText: string | null;
  parsedSections: Record<string, any> | null;
  createdAt: string;
  updatedAt: string;
}

export interface JobDescriptionDto {
  id: string;
  title: string;
  company: string | null;
  rawText: string;
  url: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ResumeAnalysisDto {
  id: string;
  resumeId: string;
  resumeVersionId: string | null;
  jobDescriptionId: string;
  atsScore: number;
  keywordMatches: Array<{ keyword: string; matched: boolean }>;
  missingSkills: string[];
  suggestions: string[];
  createdAt: string;
}

export interface ResumeOptimizationJobDto {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  error?: string;
  optimizedText?: string;
}

export interface ResumeWorkspaceStatsDto {
  resumeCount: number;
  jobDescriptionCount: number;
  analysisCount: number;
}

export interface ExperienceItemDto {
  company: string;
  role: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface EducationItemDto {
  school: string;
  degree: string;
  fieldOfStudy: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface ProjectItemDto {
  name: string;
  description: string;
  url?: string;
  technologies: string[];
}

export interface CertificationItemDto {
  name: string;
  issuer: string;
  date: string;
  url?: string;
}

export interface PortfolioLinkDto {
  label: string;
  url: string;
}

export interface SocialLinkDto {
  platform: string;
  url: string;
}

export interface ProfessionalProfileDto {
  skills: string[];
  experience: ExperienceItemDto[];
  education: EducationItemDto[];
  projects: ProjectItemDto[];
  certifications: CertificationItemDto[];
  portfolioLinks: PortfolioLinkDto[];
  socialLinks: SocialLinkDto[];
}

export interface AiPreferencesDto {
  defaultModel: string;
  writingTone: string;
  creativityLevel: number;
  responseLength: 'short' | 'medium' | 'long';
}

export interface AiActivityDto {
  id: string;
  agentType: string;
  action: string;
  inputContext: any;
  outputText: string;
  createdAt: string;
}

