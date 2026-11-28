import { Module } from '@nestjs/common';
import { Database } from './database.js';
import { SessionGuard } from './auth.js';
import { TripsController } from './trips/trips.controller.js';
import { TripsService } from './trips/trips.service.js';
import { DiscoveryController } from './discovery/discovery.controller.js';
import { DiscoveryService } from './discovery/discovery.service.js';
import { DiscoveryProviders } from './discovery/providers.js';
@Module({
  controllers: [TripsController, DiscoveryController],
  providers: [Database, SessionGuard, TripsService, DiscoveryService, DiscoveryProviders],
})
export class AppModule {}
