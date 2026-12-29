import {
  Body,
  Controller,
  Get,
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
import { MapsRequestGuard } from '../maps/maps-request.guard.js';
import {
  PlaceMatchDto,
  ServiceDraftDto,
  ServiceEditDto,
  ServicePageQueryDto,
  VersionInputDto,
} from './dto.js';
import { ProviderServicesService } from './provider-services.service.js';

@Controller('providers/services')
@UseGuards(SessionGuard)
export class ProviderServicesController {
  constructor(private readonly services: ProviderServicesService) {}

  @Get()
  list(@CurrentPrincipal() p: Principal, @Query() query: ServicePageQueryDto) {
    return this.services.list(p.id, query.page, query.pageSize);
  }

  @Post()
  create(@CurrentPrincipal() p: Principal, @Body() dto: ServiceDraftDto) {
    return this.services.create(p.id, dto);
  }

  @Get(':serviceId')
  get(@CurrentPrincipal() p: Principal, @Param('serviceId', ParseUUIDPipe) serviceId: string) {
    return this.services.get(p.id, serviceId);
  }

  @Patch(':serviceId')
  update(
    @CurrentPrincipal() p: Principal,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @Body() dto: ServiceEditDto,
  ) {
    return this.services.update(p.id, serviceId, dto);
  }

  @Post(':serviceId/submission')
  @HttpCode(200)
  submit(
    @CurrentPrincipal() p: Principal,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @Body() dto: VersionInputDto,
  ) {
    return this.services.submit(p.id, serviceId, dto.expectedVersion);
  }

  @Post(':serviceId/archive')
  @HttpCode(200)
  archive(
    @CurrentPrincipal() p: Principal,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @Body() dto: VersionInputDto,
  ) {
    return this.services.archive(p.id, serviceId, dto.expectedVersion);
  }

  @Get(':serviceId/place-candidates')
  @UseGuards(MapsRequestGuard)
  placeCandidates(
    @CurrentPrincipal() p: Principal,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
  ) {
    return this.services.lookupPlaceCandidates(p.id, serviceId);
  }

  @Patch(':serviceId/place-match')
  confirmPlaceMatch(
    @CurrentPrincipal() p: Principal,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @Body() dto: PlaceMatchDto,
  ) {
    return this.services.confirmPlaceMatch(p.id, serviceId, dto);
  }
}
