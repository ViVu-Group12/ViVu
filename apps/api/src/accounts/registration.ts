import { randomUUID } from 'node:crypto';
import type { Database } from '../database.js';
import type { Passwords } from './passwords.js';
import type { VerificationService } from './verification.js';
import { registrationInput } from './policy.js';
import { digest, publicUser } from './repository.js';
import type { UserRow } from './repository.js';
import { AccountError, emailExists } from './errors.js';

const invalidProof = () =>
  new AccountError(
    400,
    'SIGNUP_PROOF_REQUIRED',
    'Verify your email again before creating an account.',
  );
export class RegistrationService {
  constructor(
    private readonly db: Database,
    private readonly passwords: Passwords,
    _verification?: VerificationService,
  ) {}
  async register(body: unknown, proof?: string) {
    const data = registrationInput(body);
    if (!proof || !/^[A-Za-z0-9_-]{43}$/.test(proof)) throw invalidProof();
    const tokenHash = digest(`signup:${proof}`);
    const valid = await this.db.pool.query(
      'select 1 from signup_proofs where token_hash=$1 and email=$2 and consumed_at is null and expires_at>now()',
      [tokenHash, data.email],
    );
    if (!valid.rowCount) throw invalidProof();
    const hash = await this.passwords.hash(data.password);
    try {
      return await this.db.transaction(async (client) => {
        const consumed = await client.query(
          'update signup_proofs set consumed_at=now() where token_hash=$1 and email=$2 and consumed_at is null and expires_at>now() returning email',
          [tokenHash, data.email],
        );
        if (!consumed.rowCount) throw invalidProof();
        const user = (
          await client.query<UserRow>(
            "insert into users(id,email,display_name,password_hash,auth_method,email_verified_at,role) values($1,$2,$3,$4,'password',now(),'TRAVELER') returning *",
            [randomUUID(), data.email, data.displayName, hash],
          )
        ).rows[0];
        return publicUser(user);
      });
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw emailExists();
      throw error;
    }
  }
}
