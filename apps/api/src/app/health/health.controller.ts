import { Controller, Get, Res, UseGuards } from '@nestjs/common';
import type { HealthResponse } from '@prayatn/shared-types';
import { DatabaseService } from '../database/database.service';
import { QueueService } from '../queue/queue.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

@Controller()
export class HealthController {
  constructor(
    private readonly database: DatabaseService,
    private readonly queue: QueueService,
  ) {}

  @Get('health')
  health(): HealthResponse {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        api: 'up',
      },
    };
  }

  @Get('ready')
  async ready(): Promise<HealthResponse> {
    const [databaseUp, queueUp] = await Promise.all([
      this.database.healthCheck().catch(() => false),
      this.queue.healthCheck().catch(() => false),
    ]);

    return {
      status: databaseUp && queueUp ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      services: {
        database: databaseUp ? 'up' : 'down',
        queue: queueUp ? 'up' : 'down',
      },
    };
  }

  @Get('version')
  version() {
    return {
      version: '0.1.0',
      commitHash: process.env.COMMIT_HASH || 'a1b2c3d',
      buildDate: process.env.BUILD_DATE || new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
    };
  }

  @Get('health/diagnostics')
  @UseGuards(JwtAuthGuard)
  async diagnostics(@CurrentUser('sub') userId: string) {
    const startDb = Date.now();
    const databaseUp = await this.database.healthCheck().catch(() => false);
    const dbLatency = databaseUp ? Date.now() - startDb : 0;

    const startRedis = Date.now();
    const redisUp = await this.queue.healthCheck().catch(() => false);
    const redisLatency = redisUp ? Date.now() - startRedis : 0;

    // Queue metrics (detailed per configured queue)
    let queueMetrics = { name: 'default', waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0, paused: 0 };
    if (redisUp) {
      try {
        const counts = await this.queue.getJobCounts();
        queueMetrics = {
          name: 'default',
          waiting: counts.waiting || 0,
          active: counts.active || 0,
          completed: counts.completed || 0,
          failed: counts.failed || 0,
          delayed: counts.delayed || 0,
          paused: counts.paused || 0,
        };
      } catch (e) {
        // ignore
      }
    }

    const eventBusUp = true;

    // Fetch Last Activities
    let lastGmailActivity: string | null = null;
    let lastDriveActivity: string | null = null;
    let lastAiActivity: string | null = null;

    try {
      const gmailActRes = await this.database.query<any>(
        "select max(sent_at) as last_sent from campaign_emails where status = 'sent'"
      );
      if (gmailActRes.rows[0]?.last_sent) {
        lastGmailActivity = new Date(gmailActRes.rows[0].last_sent).toISOString();
      }
    } catch (e) {
      // Ignore
    }

    try {
      const driveActRes = await this.database.query<any>(
        "select max(created_at) as last_created from resumes where file_path like '%drive%' or name like '%drive%'"
      );
      if (driveActRes.rows[0]?.last_created) {
        lastDriveActivity = new Date(driveActRes.rows[0].last_created).toISOString();
      }
    } catch (e) {
      // Ignore
    }

    try {
      const aiActRes = await this.database.query<any>(
        'select max(created_at) as last_ai from ai_activity_history where user_id = $1',
        [userId]
      );
      if (aiActRes.rows[0]?.last_ai) {
        lastAiActivity = new Date(aiActRes.rows[0].last_ai).toISOString();
      }
    } catch (e) {
      // Ignore
    }

    // Google integration check
    let googleOAuth = { status: 'Missing Configuration', lastCheck: null as string | null };
    let gmail = { status: 'Missing Configuration', lastCheck: null as string | null };
    let googleDrive = { status: 'Missing Configuration', lastCheck: null as string | null };

    const oauthClientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
    const oauthClientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;

    if (oauthClientId && oauthClientSecret) {
      googleOAuth.status = 'Configured';
      gmail.status = 'Configured';
      googleDrive.status = 'Configured';

      try {
        const googleResult = await this.database.query<any>(
          'select status, scopes, last_health_check_at, last_successful_sync_at from connected_accounts where user_id = $1 and provider = $2 limit 1',
          [userId, 'google'],
        );
        if (googleResult.rows.length > 0) {
          const acc = googleResult.rows[0];
          const checkTime = acc.last_health_check_at ? new Date(acc.last_health_check_at).toISOString() : new Date().toISOString();
          
          if (!lastGmailActivity && acc.last_successful_sync_at) {
            lastGmailActivity = new Date(acc.last_successful_sync_at).toISOString();
          }
          if (!lastDriveActivity && acc.last_successful_sync_at) {
            lastDriveActivity = new Date(acc.last_successful_sync_at).toISOString();
          }

          if (acc.status === 'needs_reconnect' || acc.status === 'error') {
            googleOAuth.status = 'Authorization Required';
            gmail.status = 'Authorization Required';
            googleDrive.status = 'Authorization Required';
          } else if (acc.status === 'connected') {
            googleOAuth.status = 'Connected';
            googleOAuth.lastCheck = checkTime;

            const scopesStr = acc.scopes ? acc.scopes.join(' ') : '';
            const hasGmail = scopesStr.includes('gmail');
            const hasDrive = scopesStr.includes('drive');

            if (hasGmail) {
              gmail.status = 'Connected';
              gmail.lastCheck = checkTime;
            } else {
              gmail.status = 'Missing Configuration';
            }

            if (hasDrive) {
              googleDrive.status = 'Connected';
              googleDrive.lastCheck = checkTime;
            } else {
              googleDrive.status = 'Missing Configuration';
            }
          }
        }
      } catch (e) {
        // Ignore if table doesn't exist
      }
    }

    // Gemini AI provider config
    let gemini = { status: 'Missing Configuration', lastCheck: null as string | null };
    if (process.env.GEMINI_API_KEY || process.env.AI_API_KEY) {
      gemini.status = 'Configured';
    }

    try {
      const geminiResult = await this.database.query<any>(
        'select status, last_health_check_at from ai_provider_configs where user_id = $1 and provider = $2 limit 1',
        [userId, 'gemini'],
      );
      if (geminiResult.rows.length > 0) {
        const conf = geminiResult.rows[0];
        const checkTime = conf.last_health_check_at ? new Date(conf.last_health_check_at).toISOString() : new Date().toISOString();
        if (conf.status === 'configured') {
          gemini.status = 'Connected';
          gemini.lastCheck = checkTime;
        } else if (conf.status === 'error') {
          gemini.status = 'Authorization Required';
        }
      }
    } catch (e) {
      // Ignore if table doesn't exist
    }

    // Determine overall status
    let overallStatus = 'healthy';
    if (!databaseUp || !redisUp) {
      overallStatus = 'error';
    } else if (
      googleOAuth.status === 'Authorization Required' ||
      gemini.status === 'Authorization Required'
    ) {
      overallStatus = 'warning';
    } else if (
      googleOAuth.status === 'Missing Configuration' ||
      gemini.status === 'Missing Configuration'
    ) {
      overallStatus = 'warning';
    }

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      commitHash: process.env.COMMIT_HASH || 'a1b2c3d',
      buildDate: process.env.BUILD_DATE || new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      nodeVersion: process.version,
      services: {
        api: { status: 'healthy', latency: 0, uptime: process.uptime() },
        database: { status: databaseUp ? 'healthy' : 'error', latency: dbLatency },
        redis: { status: redisUp ? 'healthy' : 'error', latency: redisLatency },
        eventBus: { status: eventBusUp ? 'healthy' : 'error', latency: 0 },
      },
      integrations: {
        googleOAuth,
        gmail,
        googleDrive,
        gemini,
      },
      activities: {
        lastGmailActivity,
        lastDriveActivity,
        lastAiActivity,
      },
      queues: [queueMetrics],
    };
  }

  @Get('health/diagnostics/download')
  @UseGuards(JwtAuthGuard)
  async downloadDiagnostics(@Res() res: any) {
    let packageJson: any = {};
    try {
      const packagePath = join(process.cwd(), 'package.json');
      packageJson = JSON.parse(readFileSync(packagePath, 'utf8'));
    } catch (e) {
      // ignore
    }

    const envKeys = [
      'PORT',
      'DATABASE_URL',
      'REDIS_URL',
      'JWT_SECRET',
      'APP_ENCRYPTION_KEY',
      'GOOGLE_OAUTH_CLIENT_ID',
      'GOOGLE_OAUTH_CLIENT_SECRET',
      'GOOGLE_OAUTH_REDIRECT_URI',
    ];
    const envSummary: Record<string, string> = {};
    for (const key of envKeys) {
      envSummary[key] = process.env[key] ? 'configured' : 'missing';
    }

    const report = {
      name: 'Prayatn Diagnostics',
      version: packageJson.version || '0.1.0',
      commitHash: process.env.COMMIT_HASH || 'a1b2c3d',
      buildDate: process.env.BUILD_DATE || new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        uptime: process.uptime(),
      },
      environmentSummary: envSummary,
      dependencies: packageJson.dependencies || {},
      devDependencies: packageJson.devDependencies || {},
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename=prayatn-diagnostic-report.json');
    res.status(200).send(JSON.stringify(report, null, 2));
  }
}
