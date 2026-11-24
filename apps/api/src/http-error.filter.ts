import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse();
    const request = host.switchToHttp().getRequest();
    const status =
      error instanceof HttpException ? error.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = error instanceof HttpException ? error.getResponse() : null;
    const message = typeof body === 'string' ? body : (body as any)?.message;
    const normalized = Array.isArray(message) ? message.join('; ') : message;

    if (status >= 500) {
      this.logger.error(
        `[${request.method} ${request.url}] ${error instanceof Error ? error.stack || error.message : JSON.stringify(error)}`,
      );
    }

    const fallbackMessage = (error as Error)?.message || 'Unexpected server error';
    response.status(status).json({
      code: (error as any)?.code ?? HttpStatus[status] ?? 'INTERNAL_SERVER_ERROR',
      message: normalized ?? fallbackMessage,
      requestId: request.headers['x-request-id'] ?? randomUUID(),
    });
  }
}
