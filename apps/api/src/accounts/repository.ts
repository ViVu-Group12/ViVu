import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { Database } from '../database.js';
import { AccountError } from './errors.js';

export type UserRow = {
  id: string;
  email: string;
  display_name: string;
  role: 'TRAVELER' | 'ADMIN';
  password_hash: string | null;
  email_verified_at: Date | null;
  auth_method: 'legacy' | 'password' | 'google';
  verification_version: number;
};
export type PublicUser = {
  id: string;
  email: string;
  displayName: string;
  role: 'TRAVELER' | 'ADMIN';
};
export const publicUser = (user: UserRow): PublicUser => ({
  id: user.id,
  email: user.email,
  displayName: user.display_name,
  role: user.role,
});
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export class VersionConflict extends Error {}
export async function compareVersion(client: PoolClient, userId: string, expected: number) {
  const changed = await client.query(
    'update users set verification_version=verification_version+1 where id=$1 and verification_version=$2',
    [userId, expected],
  );
  if (changed.rowCount !== 1) throw new VersionConflict();
}
export async function optimistic<T>(
  db: Database,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.transaction(work);
    } catch (error) {
      if (
        !(error instanceof VersionConflict) &&
        !['40001', '40P01'].includes((error as { code?: string }).code ?? '')
      )
        throw error;
    }
  }
  throw new AccountError(
    409,
    'AUTH_CONFLICT',
    'Another request changed this account. Please try again.',
  );
}
