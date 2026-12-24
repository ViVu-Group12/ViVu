import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { Principal } from '../auth.js';
import { RateLimiter } from '../accounts/rate-limit.js';

@Injectable()
export class OrderingRequestGuard implements CanActivate {
  constructor(@Inject(RateLimiter) private readonly limits: RateLimiter) {}

  async canActivate(context: ExecutionContext) {
    // SessionGuard runs first so anonymous traffic cannot exhaust LLM assistance quota.
    const request = context.switchToHttp().getRequest<Request & { principal: Principal }>();
    await this.limits.check('orderingSuggestion', `account:${request.principal.id}`);
    await this.limits.check(
      'orderingSuggestionIp',
      `ip:${request.ip || request.socket.remoteAddress || 'unknown'}`,
    );
    return true;
  }
}
