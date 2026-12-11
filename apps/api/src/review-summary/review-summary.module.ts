import {
  Controller,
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

@Controller('v1/discovery')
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
      imports,
      controllers: [ReviewSummaryController],
      providers: [
        ReviewSummaryService,
        { provide: PUBLIC_REVIEW_SOURCE, useClass: source },
        { provide: REVIEW_SUMMARY_MODEL, useClass: OpenAiReviewSummaryModel },
      ],
      exports: [ReviewSummaryService],
    };
  }
}
