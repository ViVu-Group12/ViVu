import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentPrincipal, SessionGuard } from '../auth.js';
import type { Principal } from '../auth.js';
import { ActivitiesService } from './activities.service.js';
import {
  ActivityDeleteDto,
  ActivityOrderWriteDto,
  ActivityWriteDto,
  OrderingSelectionDto,
} from './dto.js';
import { OrderingRequestGuard } from './ordering-request.guard.js';

@Controller('trips/:tripId')
@UseGuards(SessionGuard)
export class ActivitiesController {
  constructor(private readonly activities: ActivitiesService) {}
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
