import { Inject, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { Principal } from '../auth.js';
import { RateLimiter } from '../accounts/rate-limit.js';

@Injectable()
export class ReviewsRequestGuard implements CanActivate {
  constructor(@Inject(RateLimiter) private readonly limits: RateLimiter) {}

  async canActivate(context: ExecutionContext) {
    // SessionGuard runs first, so anonymous requests cannot consume authenticated quota.
    const request = context.switchToHttp().getRequest<Request & { principal: Principal }>();
    const normalizedPath = request.path.toLowerCase().replace(/\/+$/, '');
    const isUpload = normalizedPath.endsWith('/review-evidence');
    const accountGroup = isUpload ? 'reviewEvidenceUpload' : 'reviewSubmit';
    const ipGroup = isUpload ? 'reviewEvidenceUploadIp' : 'reviewSubmitIp';
    await this.limits.check(accountGroup, `account:${request.principal.id}`);
    await this.limits.check(
      ipGroup,
      `ip:${request.ip || request.socket.remoteAddress || 'unknown'}`,
    );
    return true;
  }
}
