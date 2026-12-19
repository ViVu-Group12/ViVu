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
import { DiscoveryRequestGuard } from './discovery/discovery-request.guard.js';
import { DiscoveryService } from './discovery/discovery.service.js';
import { DiscoveryProviders } from './discovery/providers.js';
import { CatalogDiscoveryController } from './discovery/catalog-discovery.controller.js';
import { CatalogDiscoveryService } from './discovery/catalog-discovery.service.js';
import { AdminApprovalController } from './admin-approval/admin-approval.controller.js';
import { AdminApprovalService } from './admin-approval/admin-approval.service.js';
import { DecisionAuditWriter } from './admin-approval/decision-audit.writer.js';
@Module({
  imports: [AccountsModule],
  controllers: [
    TripsController,
    ActivitiesController,
    MapsController,
    DiscoveryController,
    CatalogDiscoveryController,
    AdminApprovalController,
  ],
  providers: [
    SessionGuard,
    TripsService,
    ActivitiesService,
    MapsService,
    MapsRequestGuard,
    DiscoveryRequestGuard,
    DiscoveryService,
    DiscoveryProviders,
    CatalogDiscoveryService,
    AdminApprovalService,
    DecisionAuditWriter,
  ],
})
export class AppModule {}
