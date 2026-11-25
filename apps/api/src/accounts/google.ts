import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import { OAuth2Client, CodeChallengeMethod } from 'google-auth-library';
import type { Database } from '../database.js';
import { AccountError } from './errors.js';
import { objectInput, rememberInput, normalizedEmail, displayNameInput } from './policy.js';
import { digest } from './repository.js';
import type { UserRow } from './repository.js';
import { issueSession } from './sessions.js';
import type { SessionService } from './sessions.js';

export type GoogleClaims = { subject: string; email: string; displayName: string };
export interface GoogleProvider {
  enabled: boolean;
  authorizationUrl(input: { state: string; nonce: string; challenge: string }): string;
  exchange(code: string, verifier: string, nonce: string): Promise<GoogleClaims>;
}
const unavailable = () =>
  new AccountError(
    503,
    'GOOGLE_UNAVAILABLE',
    'Google sign-in is unavailable. Please use email sign-in.',
  );
const invalidFlow = () =>
  new AccountError(
    400,
    'GOOGLE_INVALID_FLOW',
    'This Google sign-in request is invalid or expired. Please start again.',
  );
const collision = () =>
  new AccountError(
    409,
    'IDENTITY_CONFLICT',
    'This email already has an account. Sign in using its existing method.',
  );

export class GoogleOidcProvider implements GoogleProvider {
  readonly enabled: boolean;
  constructor(
    private readonly configuration: { clientId: string; clientSecret: string; redirectUri: string },
    private readonly client = new OAuth2Client(
      configuration.clientId,
      configuration.clientSecret,
      configuration.redirectUri,
    ),
  ) {
    this.enabled = Boolean(configuration.clientId && configuration.clientSecret);
  }
  authorizationUrl(input: { state: string; nonce: string; challenge: string }) {
    return this.client.generateAuthUrl({
      scope: ['openid', 'email', 'profile'],
      state: input.state,
      nonce: input.nonce,
      code_challenge: input.challenge,
      code_challenge_method: CodeChallengeMethod.S256,
      prompt: 'select_account',
    });
  }
  async exchange(code: string, verifier: string, nonce: string): Promise<GoogleClaims> {
    let idToken: string | null | undefined;
    try {
      idToken = (
        await this.client.getToken({
          code,
          codeVerifier: verifier,
          redirect_uri: this.configuration.redirectUri,
        })
      ).tokens.id_token;
    } catch {
      throw unavailable();
    }
    try {
      if (!idToken) throw new Error('Missing ID token');
      const ticket = await this.client.verifyIdToken({
        idToken,
        audience: this.configuration.clientId,
      });
      const claims = ticket.getPayload();
      if (
        !claims ||
        !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss) ||
        claims.nonce !== nonce ||
        claims.email_verified !== true ||
        !claims.sub ||
        claims.sub.length > 255
      )
        throw new Error('Invalid claims');
      return {
        subject: claims.sub,
        email: normalizedEmail(claims.email),
        displayName: claims.name || 'Traveler',
      };
    } catch {
      throw new AccountError(
        401,
        'GOOGLE_INVALID_IDENTITY',
        'Google identity could not be verified. Please start again.',
      );
    }
  }
}

export class GoogleSignIn {
  private readonly key: Buffer;
  constructor(
    private readonly db: Database,
    private readonly sessions: SessionService,
    readonly provider: GoogleProvider,
    secret: string,
  ) {
    this.key = createHmac('sha256', secret).update('google-pkce-encryption').digest();
  }
  private protect(verifier: string, stateHash: string) {
    const iv = randomBytes(12),
      cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(Buffer.from(stateHash));
    const ciphertext = Buffer.concat([cipher.update(verifier, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), ciphertext]
      .map((part) => part.toString('base64url'))
      .join('.');
  }
  private unprotect(value: string, stateHash: string) {
    try {
      const parts = value.split('.');
      if (parts.length !== 3) throw new Error('Invalid encryption');
      const [iv, tag, ciphertext] = parts.map((part) => Buffer.from(part, 'base64url'));
      const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
      decipher.setAAD(Buffer.from(stateHash));
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
    } catch {
      throw invalidFlow();
    }
  }
  async start(body: unknown) {
    const rememberMe = rememberInput(objectInput(body, ['rememberMe']).rememberMe);
    if (!this.provider.enabled) throw unavailable();
    const state = randomBytes(32).toString('base64url'),
      binding = randomBytes(32).toString('base64url');
    const verifier = randomBytes(32).toString('base64url'),
      nonce = randomBytes(32).toString('base64url');
    const stateHash = digest(`google-state:${state}`);
    const url = this.provider.authorizationUrl({
      state,
      nonce,
      challenge: createHash('sha256').update(verifier).digest('base64url'),
    });
    await this.db.pool.query(
      "insert into google_auth_flows(state_hash,binding_hash,verifier_encrypted,nonce,remember_me,expires_at) values($1,$2,$3,$4,$5,now()+interval '10 minutes')",
      [
        stateHash,
        digest(`google-binding:${binding}`),
        this.protect(verifier, stateHash),
        nonce,
        rememberMe,
      ],
    );
    return { url, binding, state };
  }
  async complete(
    query: { state?: unknown; code?: unknown; error?: unknown },
    binding?: string,
    previous?: string,
    onConsumed?: () => void,
  ) {
    if (!this.provider.enabled) throw unavailable();
    if (
      typeof query.state !== 'string' ||
      !/^[A-Za-z0-9_-]{43}$/.test(query.state) ||
      !binding ||
      !/^[A-Za-z0-9_-]{43}$/.test(binding)
    )
      throw invalidFlow();
    const stateHash = digest(`google-state:${query.state}`);
    const consumed = await this.db.pool.query(
      'update google_auth_flows set consumed_at=now() where state_hash=$1 and binding_hash=$2 and consumed_at is null and expires_at>now() returning *',
      [stateHash, digest(`google-binding:${binding}`)],
    );
    if (!consumed.rowCount) throw invalidFlow();
    onConsumed?.();
    if (query.error !== undefined)
      throw new AccountError(400, 'GOOGLE_CANCELLED', 'Google sign-in was cancelled.');
    if (typeof query.code !== 'string' || query.code.length < 1 || query.code.length > 4096)
      throw invalidFlow();
    const flow = consumed.rows[0];
    let identity: GoogleClaims;
    try {
      identity = await this.provider.exchange(
        query.code,
        this.unprotect(flow.verifier_encrypted, stateHash),
        flow.nonce,
      );
    } catch (error) {
      if (error instanceof AccountError) throw error;
      throw unavailable();
    }
    const email = normalizedEmail(identity.email);
    if (!identity.subject || identity.subject.length > 255) throw invalidFlow();
    let name = 'Traveler';
    try {
      name = displayNameInput(identity.displayName);
    } catch {
      /* Valid neutral name for incomplete provider profiles. */
    }
    try {
      return await this.db.transaction(async (client) => {
        let user = (
          await client.query<UserRow>(
            'select u.* from users u join google_identities g on g.user_id=u.id where g.subject=$1',
            [identity.subject],
          )
        ).rows[0];
        if (!user) {
          user = (
            await client.query<UserRow>(
              "insert into users(id,email,display_name,auth_method,email_verified_at,role) values($1,$2,$3,'google',now(),'TRAVELER') returning *",
              [randomUUID(), email, name],
            )
          ).rows[0];
          await client.query('insert into google_identities(subject,user_id) values($1,$2)', [
            identity.subject,
            user.id,
          ]);
        }
        return issueSession(client, user, flow.remember_me, previous);
      });
    } catch (error) {
      if ((error as { code?: string }).code !== '23505') throw error;
      const winner = (
        await this.db.pool.query('select user_id from google_identities where subject=$1', [
          identity.subject,
        ])
      ).rows[0];
      if (!winner) throw collision();
      return this.sessions.create(winner.user_id, flow.remember_me, previous);
    }
  }
}
