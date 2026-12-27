import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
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
import { CreateTripDto, UpdateTripDto } from './dto.js';
import { TripsService } from './trips.service.js';
@Controller('trips')
@UseGuards(SessionGuard)
export class TripsController {
  constructor(private readonly trips: TripsService) {}
  @Get() list(
    @CurrentPrincipal() p: Principal,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    const parsedPage = Math.max(1, Number(page) || 1),
      parsedSize = Math.min(100, Math.max(1, Number(pageSize) || 20));
    return this.trips.list(p.id, parsedPage, parsedSize);
  }
  @Post() create(@CurrentPrincipal() p: Principal, @Body() dto: CreateTripDto) {
    return this.trips.create(p.id, dto);
  }
  @Get(':tripId') get(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) id: string,
  ) {
    return this.trips.get(p.id, id);
  }
  @Patch(':tripId') update(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTripDto,
  ) {
    return this.trips.update(p.id, id, dto);
  }
  @Delete(':tripId') @HttpCode(204) remove(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) id: string,
    @Headers('x-confirm-delete') confirmation?: string,
  ) {
    return this.trips.remove(p.id, id, confirmation);
  }
}
