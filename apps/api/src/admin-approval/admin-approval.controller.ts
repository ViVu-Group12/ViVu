import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentPrincipal, SessionGuard } from '../auth.js';
import type { Principal } from '../auth.js';
import {
  AdminProviderQueueQueryDto,
  AdminServiceQueueQueryDto,
  ApprovalDecisionDto,
} from './dto.js';
import { AdminApprovalService } from './admin-approval.service.js';

@Controller('admin')
@UseGuards(SessionGuard)
export class AdminApprovalController {
  constructor(private readonly approvals: AdminApprovalService) {}

  @Get('providers')
  listProfiles(
    @CurrentPrincipal() principal: Principal,
    @Query() query: AdminProviderQueueQueryDto,
  ) {
    return this.approvals.listProfiles(principal, query);
  }

  @Post('providers/:profileId/decisions')
  @HttpCode(200)
  decideProfile(
    @CurrentPrincipal() principal: Principal,
    @Param('profileId') profileId: string,
    @Body() dto: ApprovalDecisionDto,
  ) {
    return this.approvals.decideProfile(principal, profileId, dto);
  }

  @Get('services')
  listServices(
    @CurrentPrincipal() principal: Principal,
    @Query() query: AdminServiceQueueQueryDto,
  ) {
    return this.approvals.listServices(principal, query);
  }

  @Post('services/:serviceId/decisions')
  @HttpCode(200)
  decideService(
    @CurrentPrincipal() principal: Principal,
    @Param('serviceId') serviceId: string,
    @Body() dto: ApprovalDecisionDto,
  ) {
    return this.approvals.decideService(principal, serviceId, dto);
  }
}
