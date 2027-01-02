import { CatalogDiscoveryService } from '../discovery/catalog-discovery.service.js';
import {
  BadRequestException,
  Controller,
  Get,
  Inject,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MapsService } from './maps.service.js';
import { SessionGuard } from '../auth.js';
import { MapsRequestGuard } from './maps-request.guard.js';

// Live external lookups require a session and shared account/IP request budgets.
@Controller('v1/maps/places')
@UseGuards(SessionGuard, MapsRequestGuard)
export class MapsController {
  constructor(
    @Inject(MapsService) private readonly maps: MapsService,
    @Inject(CatalogDiscoveryService) private readonly catalog: CatalogDiscoveryService,
  ) {}

  @Get()
  async search(@Query() query: Record<string, unknown>) {
    const { explore, ...input } = query;
    if (explore !== undefined && explore !== 'true' && explore !== 'false')
      throw new BadRequestException('Invalid Explore flag.');
    const result = await this.maps.search(input);
    if (explore !== 'true') return result;
    const matches = await this.catalog.resolveGoong(result.items.map((item) => item.id));
    return {
      ...result,
      items: result.items.flatMap((item) => {
        const catalog = matches.get(item.id);
        if (catalog === null) return [];
        return [catalog ? { ...item, catalog } : item];
      }),
    };
  }

  @Get(':placeId')
  detail(@Param('placeId') placeId: string) {
    return this.maps.detail(placeId);
  }
}
