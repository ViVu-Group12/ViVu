import { Controller, Get, Inject, Param, Query, UseGuards } from '@nestjs/common';
import { MapsService } from './maps.service.js';
import { SessionGuard } from '../auth.js';
import { MapsRequestGuard } from './maps-request.guard.js';

// Live external lookups require a session and shared account/IP request budgets.
@Controller('v1/maps/places')
@UseGuards(SessionGuard, MapsRequestGuard)
export class MapsController {
  constructor(@Inject(MapsService) private readonly maps: MapsService) {}

  @Get()
  search(@Query() query: Record<string, unknown>) {
    return this.maps.search(query);
  }

  @Get(':placeId')
  detail(@Param('placeId') placeId: string) {
    return this.maps.detail(placeId);
  }
}
