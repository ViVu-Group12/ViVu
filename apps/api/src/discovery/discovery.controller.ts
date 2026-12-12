import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { SessionGuard } from '../auth.js';
import { DiscoveryRequestGuard } from './discovery-request.guard.js';
import { DiscoveryService } from './discovery.service.js';

/** Authenticated catalog reads with IP rate limiting; no write or booking endpoints. */
@Controller('v1/discovery')
@UseGuards(SessionGuard, DiscoveryRequestGuard)
export class DiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}
  @Get('records') list(@Query() query: Record<string, unknown>) {
    return this.discovery.list(query);
  }
  @Get('regions') regions() {
    return this.discovery.regions();
  }
  @Get(':recordId/contacts') contacts(@Param('recordId') id: string) {
    return this.discovery.contacts(id);
  }
  @Get(':recordId') detail(@Param('recordId') id: string) {
    return this.discovery.detail(id);
  }
}
