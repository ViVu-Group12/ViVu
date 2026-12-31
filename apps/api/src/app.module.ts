import { Module } from '@nestjs/common';
import { SessionGuard } from './auth.js';
import { AccountsModule } from './accounts/accounts.module.js';
import { HealthController } from './health/health.controller.js';
import { TripsController } from './trips/trips.controller.js';
import { CollaborationController } from './trips/collaboration.controller.js';
import { CollaborationService } from './trips/collaboration.service.js';
import { TripsService } from './trips/trips.service.js';
import { ActivitiesController } from './activities/activities.controller.js';
import { ActivitiesService } from './activities/activities.service.js';
import { OrderingRequestGuard } from './activities/ordering-request.guard.js';
import {
  ORDERING_SUGGESTION_PROVIDER,
  OpenAiOrderingSuggestionProvider,
} from './activities/ordering-suggestion.provider.js';
import { MapsController } from './maps/maps.controller.js';
import { MapsService } from './maps/maps.service.js';
import { MapsRequestGuard } from './maps/maps-request.guard.js';
import { ReviewsController } from './reviews/reviews.controller.js';
import { ReviewsRequestGuard } from './reviews/reviews-request.guard.js';
import { ReviewsService } from './reviews/reviews.service.js';
import { DiscoveryRecordCatalog } from './reviews/discovery-records.js';
import { PrivateEvidenceStorage } from './reviews/evidence-storage.js';
import { DiscoveryController } from './discovery/discovery.controller.js';
import { DiscoveryRequestGuard } from './discovery/discovery-request.guard.js';
import { DiscoveryService } from './discovery/discovery.service.js';
import { DiscoveryProviders } from './discovery/providers.js';
import { CatalogDiscoveryController } from './discovery/catalog-discovery.controller.js';
import { CatalogDiscoveryService } from './discovery/catalog-discovery.service.js';
import { ProviderServicesController } from './providers/provider-services.controller.js';
import {
  PLACE_MATCH_LOOKUP,
  ProviderServicesService,
} from './providers/provider-services.service.js';
import { ExpensesController } from './expenses/expenses.controller.js';
import { ExpensesService } from './expenses/expenses.service.js';
import { ModerationModule } from './moderation/moderation.module.js';
import { PgListingStore, PgReviewStore } from './moderation/pg-moderation.stores.js';
import { ProviderProfileController } from './providers/provider-profile.controller.js';
import { ProviderProfileService } from './providers/provider-profile.service.js';
import { ReviewSummaryModule } from './review-summary/review-summary.module.js';
import { PgPublicReviewSource } from './review-summary/pg-public-review.source.js';
import { AdminApprovalController } from './admin-approval/admin-approval.controller.js';
import { AdminApprovalService } from './admin-approval/admin-approval.service.js';
@Module({
  imports: [
    AccountsModule,
    ModerationModule.register({ listing: PgListingStore, review: PgReviewStore }),
    ReviewSummaryModule.register(PgPublicReviewSource),
  ],
  controllers: [
    HealthController,
    TripsController,
    CollaborationController,
    ActivitiesController,
    MapsController,
    DiscoveryController,
    CatalogDiscoveryController,
    ReviewsController,
    ExpensesController,
    ProviderProfileController,
    ProviderServicesController,
    AdminApprovalController,
  ],
  providers: [
    SessionGuard,
    TripsService,
    CollaborationService,
    ActivitiesService,
    OrderingRequestGuard,
    { provide: ORDERING_SUGGESTION_PROVIDER, useClass: OpenAiOrderingSuggestionProvider },
    MapsService,
    MapsRequestGuard,
    DiscoveryRequestGuard,
    DiscoveryRecordCatalog,
    PrivateEvidenceStorage,
    ReviewsRequestGuard,
    ReviewsService,
    DiscoveryService,
    DiscoveryProviders,
    CatalogDiscoveryService,
    ExpensesService,
    ProviderProfileService,
    { provide: PLACE_MATCH_LOOKUP, useValue: null },
    ProviderServicesService,
    AdminApprovalService,
  ],
})
export class AppModule {}
