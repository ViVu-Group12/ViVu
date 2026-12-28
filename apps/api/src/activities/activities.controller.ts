import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentPrincipal, SessionGuard } from '../auth.js';
import type { Principal } from '../auth.js';
import { MapsService } from '../maps/maps.service.js';
import { MapsRequestGuard } from '../maps/maps-request.guard.js';
import { ActivitiesService } from './activities.service.js';
import {
  ActivityDeleteDto,
  ActivityOrderWriteDto,
  ActivityWriteDto,
  OrderingSelectionDto,
  RouteQueryDto,
} from './dto.js';
import { OrderingRequestGuard } from './ordering-request.guard.js';

@Controller('trips/:tripId')
@UseGuards(SessionGuard)
export class ActivitiesController {
  constructor(
    private readonly activities: ActivitiesService,
    private readonly maps: MapsService,
  ) {}

  @Get('days/:dayId/routes/:activityId')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(MapsRequestGuard)
  async route(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('dayId', ParseUUIDPipe) dayId: string,
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Query() query: RouteQueryDto,
  ) {
    const { origin, destination } = await this.activities.routeEndpoints(
      p.id,
      tripId,
      dayId,
      activityId,
      Number(query.expectedVersion),
    );
    return this.maps.directions(origin, destination, query.vehicle);
  }

  @Get('itinerary') itinerary(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
  ) {
    return this.activities.itinerary(p.id, tripId);
  }
  @Post('days/:dayId/activities') create(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('dayId', ParseUUIDPipe) dayId: string,
    @Body() dto: ActivityWriteDto,
  ) {
    return this.activities.create(p.id, tripId, dayId, dto);
  }
  @Patch('activities/:activityId') update(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: ActivityWriteDto,
  ) {
    return this.activities.update(p.id, tripId, activityId, dto);
  }
  @Delete('activities/:activityId') @HttpCode(204) remove(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('activityId', ParseUUIDPipe) activityId: string,
    @Body() dto: ActivityDeleteDto,
  ) {
    return this.activities.remove(p.id, tripId, activityId, dto.expectedVersion);
  }
  @Post('days/:dayId/ordering-suggestions')
  @HttpCode(200)
  @UseGuards(OrderingRequestGuard)
  suggestOrder(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('dayId', ParseUUIDPipe) dayId: string,
    @Body() dto: OrderingSelectionDto,
  ) {
    return this.activities.suggestOrder(p.id, tripId, dayId, dto);
  }
  @Patch('days/:dayId/activity-order')
  applyOrder(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) tripId: string,
    @Param('dayId', ParseUUIDPipe) dayId: string,
    @Body() dto: ActivityOrderWriteDto,
  ) {
    return this.activities.applyOrder(p.id, tripId, dayId, dto);
  }
}
