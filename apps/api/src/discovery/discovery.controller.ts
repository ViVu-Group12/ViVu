import { BadRequestException, Body, Controller, HttpCode, Post, Res } from '@nestjs/common';
import { DiscoveryService } from './discovery.service.js';
import { parseRequest } from './validation.js';

@Controller('discovery')
export class DiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}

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
