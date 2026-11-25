import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Database } from './database.js';

export type Principal = { id: string; role: 'TRAVELER' | 'ADMIN' };
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly db: Database) {}
  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const token = request.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new UnauthorizedException('A valid session is required');
    const result = await this.db.pool.query(
      `select u.id, u.role from sessions s join users u on u.id=s.user_id
       where s.token_hash=encode(digest($1, 'sha256'), 'hex') and s.revoked_at is null and s.expires_at > now()`,
      [token],
    );
    if (!result.rowCount) throw new UnauthorizedException('A valid session is required');
    request.principal = result.rows[0];
    return true;
  }
}
export const CurrentPrincipal = createParamDecorator(
  (_data, ctx): Principal => ctx.switchToHttp().getRequest().principal,
);
