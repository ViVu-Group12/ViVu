import { randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { Database } from '../database.js';
import { AccountError } from './errors.js';
import { loginInput, profileInput } from './policy.js';
import type { Passwords } from './passwords.js';
import { digest, publicUser } from './repository.js';
import type { UserRow } from './repository.js';

export const unauthorized = () =>
  new AccountError(401, 'UNAUTHENTICATED', 'A valid session is required.');
export async function issueSession(
  client: PoolClient,
  user: UserRow,
  rememberMe: boolean,
  previous?: string,
) {
  if (!user.email_verified_at || user.auth_method === 'legacy')
    throw new AccountError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before signing in.');
  const token = randomBytes(32).toString('base64url');
  const stored = await client.query(
    "insert into sessions(user_id,token_hash,expires_at) values($1,$2,now()+($3::int*interval '1 second')) returning expires_at",
    [user.id, digest(token), rememberMe ? 2592000 : 86400],
  );
  if (previous)
    await client.query(
      'update sessions set revoked_at=now() where token_hash=$1 and revoked_at is null',
      [digest(previous)],
    );
  return {
    user: publicUser(user),
    token,
    rememberMe,
    expiresAt: new Date(stored.rows[0].expires_at),
  };
}
export class SessionService {
  constructor(
    private readonly db: Database,
    private readonly passwords: Passwords,
  ) {}
  async login(body: unknown, previous?: string) {
    const input = loginInput(body);
    const user = (
      await this.db.pool.query<UserRow>('select * from users where email=$1', [input.email])
    ).rows[0];
    const valid = await this.passwords.verify(input.password, user?.password_hash ?? null);
    if (!user || !valid)
      throw new AccountError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    if (!user.email_verified_at)
      throw new AccountError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before signing in.');
    return this.create(user.id, input.rememberMe, previous);
  }
  async create(userId: string, rememberMe: boolean, previous?: string) {
    return this.db.transaction(async (client) => {
      const user = (await client.query<UserRow>('select * from users where id=$1', [userId]))
        .rows[0];
      if (!user) throw unauthorized();
      return issueSession(client, user, rememberMe, previous);
    });
  }
  async current(token?: string) {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw unauthorized();
    const result = await this.db.pool.query<UserRow>(
      `select u.* from users u join sessions s on s.user_id=u.id where s.token_hash=$1
       and s.revoked_at is null and s.expires_at>now() and u.email_verified_at is not null
       and u.auth_method in ('password','google')`,
      [digest(token)],
    );
    if (!result.rowCount) throw unauthorized();
    return publicUser(result.rows[0]);
  }
  async update(token: string | undefined, body: unknown) {
    await this.current(token);
    const { displayName } = profileInput(body);
    const result = await this.db.pool.query<UserRow>(
      `update users u set display_name=$2 from sessions s where s.user_id=u.id and s.token_hash=$1
       and s.revoked_at is null and s.expires_at>now() and u.email_verified_at is not null returning u.*`,
      [digest(token!), displayName],
    );
    if (!result.rowCount) throw unauthorized();
    return publicUser(result.rows[0]);
  }
  async logout(token?: string) {
    if (token && /^[A-Za-z0-9_-]{43}$/.test(token))
      await this.db.pool.query(
        'update sessions set revoked_at=now() where token_hash=$1 and revoked_at is null',
        [digest(token)],
      );
  }
}
