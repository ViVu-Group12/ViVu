import { Controller, Get, HttpStatus, Inject, Logger, Optional, Res } from '@nestjs/common';
import { Database } from '../database.js';

export const HEALTH_QUERY_TIMEOUT_MS = 5000;
export const HEALTH_QUERY_TIMEOUT_TOKEN = Symbol('HEALTH_QUERY_TIMEOUT_MS');

type HealthResponse = {
  setHeader(name: string, value: string): unknown;
  status(code: number): { json(body: unknown): unknown };
};

@Controller('health')
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly db: Database,
    @Optional()
    @Inject(HEALTH_QUERY_TIMEOUT_TOKEN)
    private readonly timeoutMs = HEALTH_QUERY_TIMEOUT_MS,
  ) {}

  @Get()
  async check(@Res() res: HealthResponse): Promise<void> {
    res.setHeader('Cache-Control', 'no-store');
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const queryPromise = this.db.pool.query('SELECT 1');
      queryPromise.catch(() => undefined);
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error('Database health check timed out')),
          this.timeoutMs,
        );
      });
      await Promise.race([queryPromise, timeoutPromise]);
      res.status(HttpStatus.OK).json({ status: 'ok', database: 'up' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(`Health check failed: ${message}`);
      res.status(HttpStatus.SERVICE_UNAVAILABLE).json({ status: 'error', database: 'down' });
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }
}
