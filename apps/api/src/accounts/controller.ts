import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { settings } from '../config.js';
import { RegistrationService } from './registration.js';
import { VerificationService } from './verification.js';
import { SessionService } from './sessions.js';
import { GoogleSignIn } from './google.js';
import { RateLimiter } from './rate-limit.js';
import { AccountError } from './errors.js';
import {
  clearSession,
  cookie,
  previousToken,
  requestToken,
  setGoogleBinding,
  googleCookieName,
  setSignupProof,
  setSession,
} from './http.js';

@Controller('v1')
export class AccountsController {
  constructor(
    @Inject(RegistrationService) private readonly registration: RegistrationService,
    @Inject(VerificationService) private readonly verification: VerificationService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(GoogleSignIn) private readonly google: GoogleSignIn,
    @Inject(RateLimiter) private readonly limits: RateLimiter,
  ) {}
  @Post('auth/registration/start')
  @HttpCode(200)
  start(@Body() body: unknown) {
    return this.verification.start(body);
  }
  @Post('auth/register')
  async register(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = await this.registration.register(body, cookie(request, 'vivu.signup'));
    setSignupProof(response);
    return user;
  }
  @Post('auth/verify-email')
  @HttpCode(200)
  async verify(@Body() body: unknown, @Res({ passthrough: true }) response: Response) {
    const proof = await this.verification.verify(body);
    setSignupProof(response, proof.token);
    return { verified: true };
  }
  @Post('auth/verification/resend')
  @HttpCode(200)
  async resend(@Body() body: unknown) {
    return this.verification.resend(body);
  }
  @Post('auth/login')
  @HttpCode(200)
  async login(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.sessions.login(body, previousToken(request));
    setSession(response, result);
    return result.user;
  }
  @Post('auth/logout')
  @HttpCode(204)
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.sessions.logout(requestToken(request));
    clearSession(response);
  }
  @Get('me') current(@Req() request: Request) {
    return this.sessions.current(requestToken(request));
  }
  @Patch('me') update(@Body() body: unknown, @Req() request: Request) {
    return this.sessions.update(requestToken(request), body);
  }
  @Get('auth/options') options() {
    return {
      googleEnabled: this.google.provider.enabled,
      emailPreview: settings().mailMode === 'preview',
    };
  }
  @Post('auth/google/start')
  @HttpCode(200)
  async googleStart(
    @Body() body: unknown,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.google.start(body);
    setGoogleBinding(response, result.state, result.binding);
    return { url: result.url };
  }
  @Get('auth/google/callback')
  async googleCallback(
    @Query() query: Record<string, unknown>,
    @Req() request: Request,
    @Res() response: Response,
  ) {
    try {
      const result = await this.google.complete(
        query,
        googleCookieName(query.state) ? cookie(request, googleCookieName(query.state)!) : undefined,
        previousToken(request),
        () => setGoogleBinding(response, query.state as string),
      );
      setSession(response, result);
      response.redirect(302, `${settings().origin}/`);
    } catch (error) {
      const code =
        error instanceof AccountError
          ? (error.getResponse() as { code: string }).code
          : 'GOOGLE_UNAVAILABLE';
      const publicCode =
        code === 'IDENTITY_CONFLICT'
          ? 'identity_conflict'
          : code === 'GOOGLE_CANCELLED'
            ? 'cancelled'
            : code === 'GOOGLE_UNAVAILABLE'
              ? 'unavailable'
              : 'invalid_flow';
      response.redirect(302, `${settings().origin}/?google_error=${publicCode}`);
    }
  }
}
