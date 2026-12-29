import { Inject, Injectable, createParamDecorator } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { SessionService } from './accounts/sessions.js';
import { requestToken } from './accounts/http.js';

export type Principal = { id: string; role: 'TRAVELER' | 'PROVIDER' | 'ADMIN' };
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(@Inject(SessionService) private readonly sessions: SessionService) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const user = await this.sessions.current(requestToken(request));
    request.principal = { id: user.id, role: user.role };
    return true;
  }
}
export const CurrentPrincipal = createParamDecorator(
  (_data, context): Principal => context.switchToHttp().getRequest().principal,
);
