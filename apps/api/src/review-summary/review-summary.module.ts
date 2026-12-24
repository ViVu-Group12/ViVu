import {
  Controller,
  Injectable,
  UseGuards,
  type CanActivate,
  type ExecutionContext,
  Get,
  Module,
  Param,
  ServiceUnavailableException,
  type DynamicModule,
  type Type,
} from '@nestjs/common';
import {
  PUBLIC_REVIEW_SOURCE,
  REVIEW_SUMMARY_MODEL,
  ReviewSummaryService,
  type PublicReviewSource,
} from './review-summary.service.js';
import { OpenAiReviewSummaryModel } from './openai-review-summary.model.js';

import type { Request } from 'express';
import { SessionGuard, type Principal } from '../auth.js';
import { AccountsModule } from '../accounts/accounts.module.js';
import { RateLimiter } from '../accounts/rate-limit.js';

@Injectable()
class SummaryRequestGuard implements CanActivate {
  constructor(private readonly limits: RateLimiter) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request & { principal: Principal }>();
    await this.limits.check('reviewSummary', 'account:' + request.principal.id);
    await this.limits.check(
      'reviewSummaryIp',
      'ip:' + (request.ip || request.socket.remoteAddress || 'unknown'),
    );
    return true;
  }
}

@Controller('v1/discovery')
@UseGuards(SessionGuard, SummaryRequestGuard)
class ReviewSummaryController {
  constructor(private readonly summaries: ReviewSummaryService) {}

  @Get(':recordId/review-summary')
  async getSummary(@Param('recordId') recordId: string) {
    const summary = await this.summaries.get(recordId);
    if (summary.status === 'UNAVAILABLE') {
      throw new ServiceUnavailableException({
        code: 'REVIEW_SUMMARY_UNAVAILABLE',
        message: 'Summary unavailable. See original reviews.',
      });
    }
    return summary;
  }
}

@Module({})
export class ReviewSummaryModule {
  static register(
    source: Type<PublicReviewSource>,
    imports: DynamicModule['imports'] = [],
  ): DynamicModule {
    return {
      module: ReviewSummaryModule,
      imports: [AccountsModule, ...imports],
      controllers: [ReviewSummaryController],
      providers: [
        SessionGuard,
        SummaryRequestGuard,
        ReviewSummaryService,
        { provide: PUBLIC_REVIEW_SOURCE, useClass: source },
        { provide: REVIEW_SUMMARY_MODEL, useClass: OpenAiReviewSummaryModel },
      ],
      exports: [ReviewSummaryService],
    };
  }
}
