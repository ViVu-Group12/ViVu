import { Body, Controller, Get, HttpCode, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentPrincipal, SessionGuard } from '../auth.js';
import type { Principal } from '../auth.js';
import {
  ProviderProfileDraftDto,
  ProviderProfileEditDto,
  ProviderProfileSubmitDto,
} from './provider-profile.dto.js';
import { ProviderProfileService } from './provider-profile.service.js';

@Controller('providers/profile')
@UseGuards(SessionGuard)
export class ProviderProfileController {
  constructor(private readonly profiles: ProviderProfileService) {}

  @Get()
  get(@CurrentPrincipal() principal: Principal) {
    return this.profiles.get(principal.id);
  }

  @Post()
  create(@CurrentPrincipal() principal: Principal, @Body() draft: ProviderProfileDraftDto) {
    return this.profiles.create(principal.id, draft);
  }

  @Patch()
  update(@CurrentPrincipal() principal: Principal, @Body() draft: ProviderProfileEditDto) {
    return this.profiles.update(principal.id, draft);
  }

  @Post('submission')
  @HttpCode(200)
  submit(@CurrentPrincipal() principal: Principal, @Body() submission: ProviderProfileSubmitDto) {
    return this.profiles.submit(principal.id, submission.expectedVersion);
  }
}
