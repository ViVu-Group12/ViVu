import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { AccountError } from './accounts/errors.js';

export function failureStatus(error: unknown) {
  const code = (error as { code?: string })?.code;
  const dependency =
    typeof code === 'string' &&
    (/^08[0-9A-Z]{3}$/.test(code) ||
      [
        'ECONNREFUSED',
        'ECONNRESET',
        'ETIMEDOUT',
        'ENOTFOUND',
        'EPIPE',
        '57P01',
        '57P02',
        '57P03',
        '53300',
      ].includes(code));
  return error instanceof HttpException ? error.getStatus() : dependency ? 503 : 500;
}

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    const request = host.switchToHttp().getRequest();
    const requestId = randomUUID();
    const status = failureStatus(error);
    const payload = error instanceof HttpException ? error.getResponse() : undefined;
    const body =
      typeof payload === 'object' && payload !== null ? (payload as Record<string, unknown>) : {};
    const message = typeof payload === 'string' ? payload : body.message;
    if (error instanceof AccountError && error.retryAfter)
      response.setHeader('Retry-After', String(error.retryAfter));
    if (status >= 500) {
      // Keep main's server diagnostics without logging exception payloads or OAuth queries.
      this.logger.error({
        event: 'request_failed',
        requestId,
        status,
        method: request.method,
        route: request.route?.path ?? 'unmatched',
      });
    }
    response.status(status).json({
      code:
        typeof body.code === 'string' ? body.code : HttpStatus[status] || 'INTERNAL_SERVER_ERROR',
      message: Array.isArray(message)
        ? message.join('; ')
        : typeof message === 'string'
          ? message
          : 'The service is temporarily unavailable.',
      ...(body.fieldErrors ? { fieldErrors: body.fieldErrors } : {}),
      requestId,
    });
  }
}
