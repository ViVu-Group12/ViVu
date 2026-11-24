import { Module } from '@nestjs/common';
import { Database } from './database.js';
import { SessionGuard } from './auth.js';
import { TripsController } from './trips/trips.controller.js';
import { TripsService } from './trips/trips.service.js';
@Module({ controllers: [TripsController], providers: [Database, SessionGuard, TripsService] })
export class AppModule {}
