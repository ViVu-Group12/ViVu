import { createHmac, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { Database } from '../database.js';
import { AccountError, emailExists } from './errors.js';
import { digest, VersionConflict, optimistic } from './repository.js';
import { resendInput, verificationInput } from './policy.js';
import type { EmailDomainPolicy } from './email-domain.js';

export interface VerificationMail {
  email: string;
  code: string;
  expiresAt: Date;
}
export interface VerificationMailer {
  send(message: VerificationMail): Promise<void>;
}
type Reservation = VerificationMail & { challengeId: string };
const acknowledgment = { message: 'A verification code has been requested.' };
const invalidProof = () =>
  new AccountError(
    400,
    'INVALID_VERIFICATION_CODE',
    'The code is invalid, expired or no longer available.',
  );

export class VerificationService {
  constructor(
    private readonly db: Database,
    private readonly mail: VerificationMailer,
    private readonly secret: string,
    private readonly domain: EmailDomainPolicy,
  ) {}
  private codeHash(userId: string, challengeId: string, code: string) {
    return createHmac('sha256', this.secret)
      .update(`verify:${userId}:${challengeId}:${code}`)
      .digest('hex');
  }
  async reserve(client: PoolClient, email: string, version: number): Promise<Reservation> {
    const counts = (
      await client.query(
        `select now() as clock, count(*)::int as count, min(reserved_at) as first, max(reserved_at) as last
       from signup_dispatches where email=$1 and reserved_at > now()-interval '1 hour'`,
        [email],
      )
    ).rows[0];
    const now = new Date(counts.clock).getTime();
    const cooldown = counts.last
      ? Math.ceil((new Date(counts.last).getTime() + 60000 - now) / 1000)
      : 0;
    const hourly =
      counts.count >= 5 ? Math.ceil((new Date(counts.first).getTime() + 3600000 - now) / 1000) : 0;
    if (cooldown > 0 || hourly > 0)
      throw new AccountError(
        429,
        'RATE_LIMITED',
        'Please wait before requesting another code.',
        undefined,
        Math.max(1, cooldown, hourly),
      );
    const previous = (
      await client.query('select challenge_id,code_hash from signup_states where email=$1', [email])
    ).rows[0];
    let code: string;
    do {
      code = randomInt(0, 1000000).toString().padStart(6, '0');
    } while (previous && this.codeHash(email, previous.challenge_id, code) === previous.code_hash);
    const challengeId = randomUUID(),
      expiresAt = new Date(now + 600000);
    await this.compare(client, email, version);
    await client.query(
      `insert into signup_states(email,challenge_id,code_hash,expires_at,attempts,delivery_status,reserved_at)
       values($1,$2,$3,$4,0,'pending',now()) on conflict(email) do update set
       challenge_id=excluded.challenge_id,code_hash=excluded.code_hash,expires_at=excluded.expires_at,
       attempts=0,delivery_status='pending',reserved_at=excluded.reserved_at`,
      [email, challengeId, this.codeHash(email, challengeId, code), expiresAt],
    );
    await client.query('insert into signup_dispatches(challenge_id,email) values($1,$2)', [
      challengeId,
      email,
    ]);
    return { email, code, expiresAt, challengeId };
  }
  async deliver(reservation: Reservation) {
    try {
      await this.mail.send({
        email: reservation.email,
        code: reservation.code,
        expiresAt: reservation.expiresAt,
      });
    } catch {
      await this.db.pool
        .query(
          "update signup_states set delivery_status='failed' where email=$1 and challenge_id=$2 and delivery_status='pending'",
          [reservation.email, reservation.challengeId],
        )
        .catch(() => undefined);
      throw new AccountError(
        503,
        'EMAIL_DELIVERY_FAILED',
        'We could not send a code. No account was created; try resend when allowed.',
      );
    }
    let changed;
    try {
      changed = await this.db.pool.query(
        "update signup_states set delivery_status='sent' where email=$1 and challenge_id=$2 and delivery_status='pending'",
        [reservation.email, reservation.challengeId],
      );
    } catch {
      throw new AccountError(
        503,
        'EMAIL_DELIVERY_FAILED',
        'Delivery could not be confirmed. Please request a new code when allowed.',
      );
    }
    if (changed.rowCount !== 1)
      throw new AccountError(
        409,
        'VERIFICATION_REPLACED',
        'Another code replaced this request. Use the most recent code.',
      );
  }
  private async compare(client: PoolClient, email: string, version: number) {
    const changed = await client.query(
      'update signup_states set version=version+1 where email=$1 and version=$2',
      [email, version],
    );
    if (changed.rowCount !== 1) throw new VersionConflict();
  }
  async start(body: unknown) {
    return this.resend(body);
  }
  async resend(body: unknown) {
    const { email } = resendInput(body);
    if ((await this.db.pool.query('select 1 from users where email=$1', [email])).rowCount)
      throw emailExists();
    // External DNS stays outside the transaction; recheck uniqueness inside it below.
    await this.domain.check(email);
    const reserved = await optimistic(this.db, async (client) => {
      // Uniqueness also protects existing Google/legacy accounts from replacement.
      if ((await client.query('select 1 from users where email=$1', [email])).rowCount)
        throw emailExists();
      await client.query('insert into signup_states(email) values($1) on conflict do nothing', [
        email,
      ]);
      const state = (
        await client.query('select version from signup_states where email=$1', [email])
      ).rows[0];
      return this.reserve(client, email, state.version);
    });
    if (reserved) await this.deliver(reserved);
    return acknowledgment;
  }
  async verify(body: unknown) {
    const { email, code } = verificationInput(body);
    const proof = await optimistic(this.db, async (client) => {
      if ((await client.query('select 1 from users where email=$1', [email])).rowCount)
        throw emailExists();
      const challenge = (
        await client.query('select *,now() as clock from signup_states where email=$1', [email])
      ).rows[0];
      if (
        !challenge ||
        challenge.delivery_status !== 'sent' ||
        challenge.attempts >= 5 ||
        new Date(challenge.expires_at) <= new Date(challenge.clock)
      )
        return null;
      const expected = this.codeHash(email, challenge.challenge_id, code);
      const correct =
        /^[a-f0-9]{64}$/.test(challenge.code_hash) &&
        timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(challenge.code_hash, 'hex'));
      await this.compare(client, email, challenge.version);
      if (!correct) {
        await client.query(
          'update signup_states set attempts=attempts+1 where email=$1 and challenge_id=$2',
          [email, challenge.challenge_id],
        );
        return null;
      }
      await client.query(
        "update signup_states set delivery_status='consumed',code_hash=null where email=$1",
        [email],
      );
      const token = randomBytes(32).toString('base64url');
      await client.query('insert into signup_proofs(token_hash,email) values($1,$2)', [
        digest(`signup:${token}`),
        email,
      ]);
      return { token };
    });
    // Raising outside the committed transaction preserves failed-attempt accounting.
    if (!proof) throw invalidProof();
    return proof;
  }
}
