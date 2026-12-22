import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { RateLimiter } from '../accounts/rate-limit.js';

@Injectable()
export class DiscoveryRequestGuard implements CanActivate {
  constructor(@Inject(RateLimiter) private readonly limits: RateLimiter) {}
  async canActivate(context: ExecutionContext) {
    // SessionGuard runs first, so anonymous requests are denied before rate-limit, LLM/provider or DB work.
    const request = context.switchToHttp().getRequest<Request>();
    const path = request.path || '';
    const operation = request.params.recordId
      ? 'discoveryDetailIp'
      : path.includes('/v1/discovery')
        ? 'discoveryCatalogSearchIp'
        : 'discoverySearchIp';
    await this.limits.check(
      operation,
      `ip:${request.ip || request.socket.remoteAddress || 'unknown'}`,
    );
    return true;
  }
}
