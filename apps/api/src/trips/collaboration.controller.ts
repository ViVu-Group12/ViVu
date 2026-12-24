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
import { IsIn, IsString, Matches } from 'class-validator';
import { CurrentPrincipal, SessionGuard } from '../auth.js';
import type { Principal } from '../auth.js';
import { CollaborationService } from './collaboration.service.js';

class MemberUpdate {
  @IsIn(['EDITOR', 'VIEWER']) role!: 'EDITOR' | 'VIEWER';
}
class InvitationCreate extends MemberUpdate {
  @IsString() email!: string;
}
class InvitationAccept {
  @Matches(/^(?=.*[A-Za-z])(?=.*[0-9])[A-Za-z0-9]{6}$/) code!: string;
}

@Controller('v1')
@UseGuards(SessionGuard)
export class CollaborationController {
  constructor(private readonly service: CollaborationService) {}

  @Get('trips/:tripId/invitations')
  listInvitations(@CurrentPrincipal() p: Principal, @Param('tripId', ParseUUIDPipe) trip: string) {
    return this.service.listInvitations(p, trip);
  }

  @Post('trips/:tripId/invitations')
  invite(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) trip: string,
    @Body() body: InvitationCreate,
  ) {
    return this.service.invite(p, trip, body.email, body.role);
  }

  @Delete('trips/:tripId/invitations/:inviteId')
  @HttpCode(204)
  revoke(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) trip: string,
    @Param('inviteId', ParseUUIDPipe) id: string,
  ) {
    return this.service.revoke(p, trip, id);
  }

  @Post('invitations/accept')
  @HttpCode(200)
  accept(@CurrentPrincipal() p: Principal, @Body() body: InvitationAccept) {
    return this.service.accept(p, body.code);
  }

  @Get('trips/:tripId/members')
  listMembers(@CurrentPrincipal() p: Principal, @Param('tripId', ParseUUIDPipe) trip: string) {
    return this.service.listMembers(p, trip);
  }

  @Patch('trips/:tripId/members/:memberId')
  update(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) trip: string,
    @Param('memberId', ParseUUIDPipe) id: string,
    @Body() body: MemberUpdate,
  ) {
    return this.service.changeMember(p, trip, id, body.role);
  }

  @Delete('trips/:tripId/members/:memberId')
  @HttpCode(204)
  async deactivate(
    @CurrentPrincipal() p: Principal,
    @Param('tripId', ParseUUIDPipe) trip: string,
    @Param('memberId', ParseUUIDPipe) id: string,
  ) {
    await this.service.changeMember(p, trip, id, null);
  }
}
