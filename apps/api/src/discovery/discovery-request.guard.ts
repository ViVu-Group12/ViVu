import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { RateLimiter } from '../accounts/rate-limit.js';

@Injectable()
export class DiscoveryRequestGuard implements CanActivate {
  constructor(@Inject(RateLimiter) private readonly limits: RateLimiter) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    await this.limits.check(
      'discoverySearchIp',
      `ip:${request.ip || request.socket.remoteAddress || 'unknown'}`,
    );
    return true;
  }
}
