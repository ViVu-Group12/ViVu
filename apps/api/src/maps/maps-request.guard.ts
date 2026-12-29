import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { Principal } from '../auth.js';
import { RateLimiter } from '../accounts/rate-limit.js';

@Injectable()
export class MapsRequestGuard implements CanActivate {
  constructor(@Inject(RateLimiter) private readonly limits: RateLimiter) {}
  async canActivate(context: ExecutionContext) {
    // SessionGuard runs first, so anonymous requests cannot consume paid-provider quota.
    const request = context.switchToHttp().getRequest<Request & { principal: Principal }>();
    const operation = request.params.activityId
      ? 'mapRoute'
      : request.params.placeId
        ? 'mapDetail'
        : 'mapSearch';
    await this.limits.check(operation, `account:${request.principal.id}`);
    await this.limits.check(
      `${operation}Ip`,
      `ip:${request.ip || request.socket.remoteAddress || 'unknown'}`,
    );
    return true;
  }
}
