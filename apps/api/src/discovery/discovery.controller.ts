import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Inject,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { SessionGuard } from '../auth.js';
import { DiscoveryService } from './discovery.service.js';
import { DiscoveryRequestGuard } from './discovery-request.guard.js';
import { parseRequest } from './validation.js';

@Controller('discovery')
@UseGuards(SessionGuard, DiscoveryRequestGuard)
export class DiscoveryController {
  constructor(@Inject(DiscoveryService) private readonly discovery: DiscoveryService) {}

  @Post('search')
  @HttpCode(200)
  async search(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: { status(code: number): unknown },
  ) {
    let request;
    try {
      request = parseRequest(body);
    } catch {
      throw new BadRequestException('Invalid discovery request or filters.');
    }
    const result = await this.discovery.search(request);
    if (result.status === 'unavailable') response.status(503);
    return result;
  }
}
