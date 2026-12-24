import { Module } from '@nestjs/common';
import { SessionGuard } from './auth.js';
import { AccountsModule } from './accounts/accounts.module.js';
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
import { DiscoveryController } from './discovery/discovery.controller.js';
import { DiscoveryRequestGuard } from './discovery/discovery-request.guard.js';
import { DiscoveryService } from './discovery/discovery.service.js';
import { DiscoveryProviders } from './discovery/providers.js';
import { CatalogDiscoveryController } from './discovery/catalog-discovery.controller.js';
import { CatalogDiscoveryService } from './discovery/catalog-discovery.service.js';
@Module({
  imports: [AccountsModule],
  controllers: [
    TripsController,
    CollaborationController,
    ActivitiesController,
    MapsController,
    DiscoveryController,
    CatalogDiscoveryController,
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
    DiscoveryService,
    DiscoveryProviders,
    CatalogDiscoveryService,
  ],
})
export class AppModule {}
