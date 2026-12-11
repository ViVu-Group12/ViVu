import { Controller, Get, Param, Query } from '@nestjs/common';
import { DiscoveryService } from './discovery.service.js';

/** Public catalog reads; no write or booking endpoints. */
@Controller('v1/discovery')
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
