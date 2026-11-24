import { Module } from '@nestjs/common';
import { SessionGuard } from './auth.js';
import { AccountsModule } from './accounts/accounts.module.js';
import { TripsController } from './trips/trips.controller.js';
import { TripsService } from './trips/trips.service.js';
@Module({
  imports: [AccountsModule],
  controllers: [TripsController],
  providers: [SessionGuard, TripsService],
})
export class AppModule {}
