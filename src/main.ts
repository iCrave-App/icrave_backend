import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NextFunction, Request, Response } from 'express';
import * as crypto from 'crypto';
import * as compression from 'compression';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/http-exception/http-exception.filter';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Enable rawBody for cryptographic Stripe & RevenueCat webhook signature verification
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const configService = app.get(ConfigService);
  const env = configService.get<string>('environment') || 'development';
  const isProd = env === 'production';

  // Trust reverse proxy (DigitalOcean App Platform / Cloudflare) for accurate client IPs
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', 1);
  expressApp.disable('x-powered-by');

  // Security headers middleware (Helmet-equivalent zero-dependency protection)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(self), microphone=(self), camera=(self)');
    if (isProd) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }
    next();
  });

  // Protect BullBoard (/queues) behind Basic Auth (or block in production if credentials are unset)
  const bullUser = configService.get<string>('security.bullBoardUser');
  const bullPass = configService.get<string>('security.bullBoardPass');
  app.use('/queues', (req: Request, res: Response, next: NextFunction) => {
    if (!bullUser || !bullPass) {
      if (isProd) {
        return res.status(403).json({ message: 'Queue dashboard disabled in production' });
      }
      return next();
    }

    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Basic ')) {
      res.setHeader('WWW-Authenticate', 'Basic realm="iCrave Queues"');
      return res.status(401).send('Authentication required');
    }

    const decoded = Buffer.from(authHeader.slice(6), 'base64').toString('utf8');
    const sepIdx = decoded.indexOf(':');
    const user = sepIdx >= 0 ? decoded.slice(0, sepIdx) : '';
    const pass = sepIdx >= 0 ? decoded.slice(sepIdx + 1) : '';

    const userBuf = Buffer.from(user);
    const expectedUserBuf = Buffer.from(bullUser);
    const passBuf = Buffer.from(pass);
    const expectedPassBuf = Buffer.from(bullPass);

    const valid =
      userBuf.length === expectedUserBuf.length &&
      passBuf.length === expectedPassBuf.length &&
      crypto.timingSafeEqual(userBuf, expectedUserBuf) &&
      crypto.timingSafeEqual(passBuf, expectedPassBuf);

    if (!valid) {
      res.setHeader('WWW-Authenticate', 'Basic realm="iCrave Queues"');
      return res.status(401).send('Invalid credentials');
    }

    return next();
  });

  app.use(compression());
  app.useGlobalFilters(new HttpExceptionFilter());

  // Environment-aware CORS whitelist
  const configuredOrigins = configService.get<string[]>('security.allowedOrigins') || [];
  const defaultProdOrigins = [
    'https://icraveapp.com',
    'https://www.icraveapp.com',
    'https://admin.icraveapp.com',
  ];
  const allowedOrigins = configuredOrigins.length > 0 ? configuredOrigins : defaultProdOrigins;

  app.enableCors({
    origin: (origin, callback) => {
      // Allow native mobile clients / server-to-server calls (no Origin header)
      if (!origin) return callback(null, true);
      if (!isProd) return callback(null, true);
      if (allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
        return callback(null, true);
      }
      logger.warn(`Blocked CORS request from unauthorized origin: ${origin}`);
      return callback(new Error('Not allowed by CORS'), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'stripe-signature', 'X-Requested-With'],
  });

  app.setGlobalPrefix('api/v1');

  const port = configService.get<number>('port') || 3000;
  await app.listen(port);
  logger.log(`iCrave Backend running in [${env}] mode on port ${port}`);
}
bootstrap();
