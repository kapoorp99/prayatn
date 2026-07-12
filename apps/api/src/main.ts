import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app/app.module';
import { GlobalExceptionFilter } from './app/common/global-exception.filter';
import { ResponseInterceptor } from './app/common/response.interceptor';

async function bootstrap() {
  // Validate required environment variables on startup
  const requiredEnv = ['DATABASE_URL', 'JWT_SECRET', 'APP_ENCRYPTION_KEY'];
  const missingEnv = requiredEnv.filter((key) => !process.env[key]);
  if (missingEnv.length > 0) {
    console.error(
      `[Startup Failure] Missing required environment variables: ${missingEnv.join(', ')}`,
    );
    process.exit(1);
  }

  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));

  // Enable CORS
  app.enableCors({ origin: true, credentials: true });

  // Custom Security Headers Middleware (Helmet equivalent)
  app.use((req: any, res: any, next: any) => {
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');

    const origin = req.headers.origin;
    if (origin && origin.startsWith('chrome-extension://')) {
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader(
        'Content-Security-Policy',
        `default-src 'self' ${origin}; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';`,
      );
    } else {
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';",
      );
    }
    next();
  });

  // Custom In-Memory Rate Limiting Middleware
  const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
  app.use((req: any, res: any, next: any) => {
    const ip =
      req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const now = Date.now();
    const windowMs = 60 * 1000; // 1 minute
    const maxRequests = 300; // 300 requests/minute

    const client = rateLimitMap.get(ip as string);
    if (!client || now > client.resetTime) {
      rateLimitMap.set(ip as string, { count: 1, resetTime: now + windowMs });
      next();
    } else {
      client.count += 1;
      if (client.count > maxRequests) {
        res.status(429).json({
          statusCode: 429,
          message: 'Too many requests from this IP, please try again later.',
        });
      } else {
        next();
      }
    }
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
}

void bootstrap();
