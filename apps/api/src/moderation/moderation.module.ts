import {
  Body,
  Controller,
  Get,
  HttpCode,
  Module,
  Param,
  Post,
  Query,
  UseGuards,
  type DynamicModule,
  type Type,
} from '@nestjs/common';
import { Type as TransformType } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';
import { AccountsModule } from '../accounts/accounts.module.js';
import { CurrentPrincipal, SessionGuard, type Principal } from '../auth.js';
import {
  LISTING_MODERATION_STORE,
  MAX_MODERATION_REASON_LENGTH,
  REVIEW_MODERATION_STORE,
  ModerationService,
  type Decision,
  type ModerationAction,
  type ListingModerationStore,
  type ListingPageRequest,
  type ListingStatus,
  type ReviewModerationStore,
  type ReviewPageRequest,
  type Visibility,
} from './moderation.service.js';
import { ModerationPersistence } from './moderation.persistence.js';

class PageDto {
  @TransformType(() => Number)
  @IsInt()
  @Min(1)
  @Max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
  page = 1;

  @TransformType(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}

class ListingQueueDto extends PageDto implements ListingPageRequest {
  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED'])
  status?: ListingStatus;

  @IsOptional()
  @IsIn(['VISIBLE', 'HIDDEN'])
  visibility?: Visibility;
}

class ReviewQueueDto extends PageDto implements ReviewPageRequest {
  @IsOptional()
  @IsIn(['VISIBLE', 'HIDDEN'])
  status?: Visibility;
}

class DecisionDto implements Decision {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedVersion!: number;

  @IsIn(['HIDE', 'RESTORE'])
  action!: ModerationAction;

  @IsString()
  @MaxLength(MAX_MODERATION_REASON_LENGTH)
  @Matches(/\S/)
  reason!: string;
}

@Controller('admin')
@UseGuards(SessionGuard)
class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

  @Get('services')
  listListings(@CurrentPrincipal() principal: Principal, @Query() query: ListingQueueDto) {
    return this.moderation.listListings(principal, query);
  }

  @Get('reviews')
  listReviews(@CurrentPrincipal() principal: Principal, @Query() query: ReviewQueueDto) {
    return this.moderation.listReviews(principal, query);
  }

  @Post('services/:serviceId/moderation')
  @HttpCode(200)
  moderateListing(
    @CurrentPrincipal() principal: Principal,
    @Param('serviceId') serviceId: string,
    @Body() decision: DecisionDto,
  ) {
    return this.moderation.decide(principal, 'LISTING', serviceId, decision);
  }

  @Post('reviews/:reviewId/moderation')
  @HttpCode(200)
  moderateReview(
    @CurrentPrincipal() principal: Principal,
    @Param('reviewId') reviewId: string,
    @Body() decision: DecisionDto,
  ) {
    return this.moderation.decide(principal, 'REVIEW', reviewId, decision);
  }
}

@Module({})
export class ModerationModule {
  static register(stores: {
    listing: Type<ListingModerationStore>;
    review: Type<ReviewModerationStore>;
    imports?: DynamicModule['imports'];
  }): DynamicModule {
    return {
      module: ModerationModule,
      imports: [AccountsModule, ...(stores.imports ?? [])],
      controllers: [ModerationController],
      providers: [
        SessionGuard,
        ModerationService,
        ModerationPersistence,
        { provide: LISTING_MODERATION_STORE, useClass: stores.listing },
        { provide: REVIEW_MODERATION_STORE, useClass: stores.review },
      ],
      exports: [ModerationPersistence],
    };
  }
}
