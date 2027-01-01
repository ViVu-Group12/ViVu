import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { ROOT, settings } from './config.js';
import { RateLimiter } from './accounts/rate-limit.js';
import { AccountError } from './accounts/errors.js';
import { HttpErrorFilter, failureStatus } from './http-error.filter.js';

export function configureApp(app: INestApplication) {
  const config = settings(),
    server = app.getHttpAdapter().getInstance();
  server.disable('x-powered-by');
  server.set('trust proxy', config.trustProxy);
  app.use((request: Request, response: Response, next: NextFunction) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    if (request.path.toLowerCase().startsWith('/api/')) {
      response.setHeader('Cache-Control', 'no-store');
      const bearerOnly =
        /^Bearer [A-Za-z0-9_-]{43}$/i.test(request.headers.authorization ?? '') &&
        request.headers.cookie === undefined;
      const hasBody =
        request.headers['transfer-encoding'] !== undefined ||
        Number(request.headers['content-length'] ?? 0) > 0;
      const isReviewEvidenceUpload =
        request.method === 'POST' &&
        /^\/api\/discovery\/[^/]+\/review-evidence\/?$/i.test(request.path);
      const validContentType = isReviewEvidenceUpload
        ? /^multipart\/form-data(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')
        : /^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '');
      if (
        !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
        ((!bearerOnly &&
          (request.headers.origin !== config.origin ||
            request.headers['x-vivu-request'] !== '1')) ||
          (hasBody && !validContentType))
      ) {
        response.status(403).json({
          code: 'CSRF_REJECTED',
          message: 'This request origin or content type is not permitted.',
        });
        return;
      }
    }
    next();
  });
  // Charge accepted route aliases once, before malformed/oversized body rejection.
  const routes: Record<string, 'register' | 'login' | 'verify' | 'resend' | 'google'> = {
    '/api/v1/auth/registration/start': 'register',
    '/api/v1/auth/register': 'register',
    '/api/v1/auth/login': 'login',
    '/api/v1/auth/verify-email': 'verify',
    '/api/v1/auth/verification/resend': 'resend',
    '/api/v1/auth/google/start': 'google',
  };
  app.use(async (request: Request, response: Response, next: NextFunction) => {
    const group =
      request.method === 'POST'
        ? routes[request.path.toLowerCase().replace(/\/+$/, '')]
        : undefined;
    if (!group) {
      next();
      return;
    }
    try {
      await app
        .get(RateLimiter)
        .check(group, request.ip || request.socket.remoteAddress || 'unknown');
      next();
    } catch (error) {
      if (error instanceof AccountError) {
        if (error.retryAfter) response.setHeader('Retry-After', String(error.retryAfter));
        response.status(error.getStatus()).json(error.getResponse());
      } else {
        const status = failureStatus(error);
        response.status(status).json({
          code: status === 503 ? 'SERVICE_UNAVAILABLE' : 'INTERNAL_SERVER_ERROR',
          message: 'The service is temporarily unavailable.',
        });
      }
    }
  });
  const parseJson = express.json({ limit: '16kb' });
  app.use((request: Request, response: Response, next: NextFunction) =>
    parseJson(request, response, (error?: unknown) => {
      if (error) {
        const oversized = (error as { type?: string }).type === 'entity.too.large';
        response.status(oversized ? 413 : 400).json({
          code: oversized ? 'PAYLOAD_TOO_LARGE' : 'VALIDATION_ERROR',
          message: oversized
            ? 'Use a JSON request smaller than 16 KiB.'
            : 'The request body must be valid JSON.',
        });
        return;
      }
      next();
    }),
  );
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
  app.useGlobalFilters(new HttpErrorFilter());
  const publicDirectory = resolve(ROOT, 'apps/web/dist');
  if (existsSync(resolve(publicDirectory, 'index.html'))) {
    app.use(express.static(publicDirectory, { index: false, dotfiles: 'deny' }));
    server.get(['/', '/login', '/register', '/trips'], (_request: Request, response: Response) =>
      response.sendFile('index.html', { root: publicDirectory }),
    );
  }
}
