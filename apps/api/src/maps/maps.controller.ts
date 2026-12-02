import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { MapsService } from './maps.service.js';

// These endpoints only return public external place data; they never access private trips.
@Controller('v1/maps/places')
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
