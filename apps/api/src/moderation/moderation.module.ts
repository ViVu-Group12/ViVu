import {
  Body,
  Controller,
  HttpCode,
  Module,
  Param,
  Post,
  UseGuards,
  type DynamicModule,
  type Type,
} from '@nestjs/common';
import { IsIn, IsInt, IsString, Matches, Max, Min } from 'class-validator';
import { AccountsModule } from '../accounts/accounts.module.js';
import { CurrentPrincipal, SessionGuard, type Principal } from '../auth.js';
import {
  LISTING_MODERATION_STORE,
  REVIEW_MODERATION_STORE,
  ModerationService,
  type Decision,
  type ModerationAction,
  type ModerationStore,
} from './moderation.service.js';

class DecisionDto implements Decision {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedVersion!: number;

  @IsIn(['HIDE', 'RESTORE'])
  action!: ModerationAction;

  @IsString()
  @Matches(/\S/)
  reason!: string;
}

@Controller('v1/admin')
@UseGuards(SessionGuard)
class ModerationController {
  constructor(private readonly moderation: ModerationService) {}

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
    listing: Type<ModerationStore>;
    review: Type<ModerationStore>;
    imports?: DynamicModule['imports'];
  }): DynamicModule {
    return {
      module: ModerationModule,
      imports: [AccountsModule, ...(stores.imports ?? [])],
      controllers: [ModerationController],
      providers: [
        SessionGuard,
        ModerationService,
        { provide: LISTING_MODERATION_STORE, useClass: stores.listing },
        { provide: REVIEW_MODERATION_STORE, useClass: stores.review },
      ],
    };
  }
}
