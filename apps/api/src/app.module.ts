import { Module } from '@nestjs/common';
import { SessionGuard } from './auth.js';
import { AccountsModule } from './accounts/accounts.module.js';
import { TripsController } from './trips/trips.controller.js';
import { TripsService } from './trips/trips.service.js';
import { ActivitiesController } from './activities/activities.controller.js';
import { ActivitiesService } from './activities/activities.service.js';
import { MapsController } from './maps/maps.controller.js';
import { MapsService } from './maps/maps.service.js';
import { MapsRequestGuard } from './maps/maps-request.guard.js';
import { DiscoveryController } from './discovery/discovery.controller.js';
import { DiscoveryService } from './discovery/discovery.service.js';
import { DiscoveryProviders } from './discovery/providers.js';
import { DiscoveryRequestGuard } from './discovery/discovery-request.guard.js';
import { ProviderProfileController } from './providers/provider-profile.controller.js';
import { ProviderProfileService } from './providers/provider-profile.service.js';
@Module({
  imports: [AccountsModule],
  controllers: [
    TripsController,
    ActivitiesController,
    MapsController,
    DiscoveryController,
    ProviderProfileController,
  ],
  providers: [
    SessionGuard,
    TripsService,
    ActivitiesService,
    MapsService,
    MapsRequestGuard,
    DiscoveryService,
    DiscoveryProviders,
    DiscoveryRequestGuard,
    ProviderProfileService,
  ],
})
export class AppModule {}
