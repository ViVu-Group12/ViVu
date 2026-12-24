import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHmac, randomInt } from 'node:crypto';
import type { PoolClient } from 'pg';
import { normalizedEmail } from '../accounts/policy.js';
import { RateLimiter } from '../accounts/rate-limit.js';
import type { Principal } from '../auth.js';
import { settings } from '../config.js';
import { Database } from '../database.js';

type Role = 'EDITOR' | 'VIEWER';
type Member = {
  id: string;
  tripId: string;
  userId: string;
  role: Role | 'OWNER';
  status: 'ACTIVE' | 'INACTIVE';
};
type MemberSummary = Member & {
  displayName: string;
  email?: string;
};
type PendingInvitation = {
  id: string;
  tripId: string;
  email: string;
  role: Role;
  expiresAt: Date;
};
const memberFields = `id, trip_id as "tripId", user_id as "userId", role,
  case when active then 'ACTIVE' else 'INACTIVE' end as status`;

function invitationCode() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code: string;
  do {
    code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
  } while (!/[A-Z]/.test(code) || !/[0-9]/.test(code));
  return code;
}

function codeHash(email: string, code: string) {
  return createHmac('sha256', settings().secret)
    .update('trip-invitation:' + email + ':' + code.toUpperCase())
    .digest('hex');
}

@Injectable()
export class CollaborationService {
  constructor(
    private readonly db: Database,
    private readonly limits: RateLimiter,
  ) {}

  // Serialize with itinerary writes and trip deletion before locking child rows.
  private async activeMembership(
    client: PoolClient,
    p: Principal,
    trip: string,
    lock: 'update' | 'share' = 'update',
  ) {
    const clause = lock === 'update' ? 'for update' : 'for share';
    const {
      rows: [parent],
    } = await client.query(`select owner_id from trips where id=$1 ${clause}`, [trip]);
    if (!parent) throw new NotFoundException('Trip not found');
    const {
      rows: [member],
    } = await client.query(
      `select role from trip_members where trip_id=$1 and user_id=$2 and active ${clause}`,
      [trip, p.id],
    );
    if (!member) throw new NotFoundException('Trip not found');
    return {
      isOwner: p.role === 'TRAVELER' && parent.owner_id === p.id && member.role === 'OWNER',
      role: member.role as Role | 'OWNER',
    };
  }

  private async owner(
    client: PoolClient,
    p: Principal,
    trip: string,
    lock: 'update' | 'share' = 'update',
  ) {
    const membership = await this.activeMembership(client, p, trip, lock);
    if (!membership.isOwner) throw new ForbiddenException('Only the Trip Owner can manage members');
  }

  listInvitations(p: Principal, trip: string): Promise<{ items: PendingInvitation[] }> {
    return this.db.transaction(async (client) => {
      await this.owner(client, p, trip, 'share');
      const { rows } = await client.query<PendingInvitation>(
        `select id, trip_id as "tripId", email, role, expires_at as "expiresAt"
         from trip_invitations
         where trip_id=$1 and consumed_at is null and revoked_at is null
           and expires_at>clock_timestamp()
         order by expires_at desc, id asc`,
        [trip],
      );
      return { items: rows };
    });
  }

  listMembers(p: Principal, trip: string): Promise<{ items: MemberSummary[] }> {
    return this.db.transaction(async (client) => {
      const { isOwner } = await this.activeMembership(client, p, trip, 'share');
      const { rows } = await client.query<MemberSummary & { email: string }>(
        `select tm.id, tm.trip_id as "tripId", tm.user_id as "userId",
                u.display_name as "displayName", u.email, tm.role,
                case when tm.active then 'ACTIVE' else 'INACTIVE' end as status
         from trip_members tm
         join users u on u.id=tm.user_id
         where tm.trip_id=$1
         order by tm.active desc,
                  case tm.role when 'OWNER' then 0 when 'EDITOR' then 1 else 2 end asc,
                  lower(u.display_name) asc,
                  tm.id asc`,
        [trip],
      );
      return {
        items: rows.map(({ email, ...rest }) => (isOwner ? { ...rest, email } : rest)),
      };
    });
  }

  invite(p: Principal, trip: string, input: string, role: Role) {
    const email = normalizedEmail(input);
    return this.db.transaction(async (client) => {
      await this.owner(client, p, trip);
      for (let attempt = 0; attempt < 5; attempt++) {
        const code = invitationCode();
        const {
          rows: [invite],
        } = await client.query(
          `insert into trip_invitations(trip_id,email,role,code_hash,expires_at)
         values($1,$2,$3,$4,clock_timestamp()+interval '168 hours')
         on conflict(code_hash) do nothing
         returning id,trip_id as "tripId",email,role,expires_at as "expiresAt"`,
          [trip, email, role, codeHash(email, code)],
        );
        if (invite) return { ...invite, code };
      }
      throw new ConflictException('Could not allocate a code. Please retry.');
    });
  }

  revoke(p: Principal, trip: string, id: string) {
    return this.db.transaction(async (client) => {
      await this.owner(client, p, trip);
      const result = await client.query(
        `update trip_invitations set revoked_at=clock_timestamp() where trip_id=$1 and id=$2
         and consumed_at is null and revoked_at is null`,
        [trip, id],
      );
      if (!result.rowCount) throw new NotFoundException('Invitation not found');
    });
  }

  async accept(p: Principal, code: string) {
    if (p.role !== 'TRAVELER') throw new ForbiddenException('A Traveler account is required');
    await this.limits.check('invitationAccept', p.id);
    return this.db.transaction(async (client) => {
      const {
        rows: [user],
      } = await client.query(
        'select email from users where id=$1 and email_verified_at is not null',
        [p.id],
      );
      if (!user) throw new ForbiddenException('A verified account is required');
      const hash = codeHash(user.email, code);
      const {
        rows: [trip],
      } = await client.query(
        `select t.id from trips t join trip_invitations i on i.trip_id=t.id
         where i.code_hash=$1 for update of t`,
        [hash],
      );
      if (!trip) throw new NotFoundException('Invitation unavailable');
      // Recheck against the current clock and verified account after waiting for the trip lock.
      const {
        rows: [invite],
      } = await client.query(
        `update trip_invitations i set consumed_at=clock_timestamp() from users u
         where i.trip_id=$1 and i.code_hash=$2 and i.email=u.email and u.id=$3
         and u.email_verified_at is not null and u.role='TRAVELER'
         and i.expires_at>clock_timestamp() and i.revoked_at is null and i.consumed_at is null
         returning i.role`,
        [trip.id, hash, p.id],
      );
      if (!invite) throw new NotFoundException('Invitation unavailable');
      // Preserve active permissions and reuse the existing ID for historical expense shares.
      const {
        rows: [member],
      } = await client.query<Member>(
        `insert into trip_members(trip_id,user_id,role) values($1,$2,$3)
         on conflict(trip_id,user_id) do update
         set role=case when trip_members.active then trip_members.role else excluded.role end, active=true
         returning ${memberFields}`,
        [trip.id, p.id, invite.role],
      );
      return member;
    });
  }

  changeMember(p: Principal, trip: string, id: string, role: Role | null) {
    return this.db.transaction(async (client) => {
      await this.owner(client, p, trip);
      const {
        rows: [target],
      } = await client.query(
        'select role,user_id from trip_members where trip_id=$1 and id=$2 and active for update',
        [trip, id],
      );
      if (!target) throw new NotFoundException('Member not found');
      if (target.role === 'OWNER' || target.user_id === p.id)
        throw new ConflictException('The Trip Owner cannot be removed or demoted');
      const {
        rows: [member],
      } = await client.query<Member>(
        `update trip_members set role=coalesce($3,role),active=($3::text is not null)
         where trip_id=$1 and id=$2 returning ${memberFields}`,
        [trip, id, role],
      );
      if (role === null) {
        // Previously issued codes must not let a removed member immediately rejoin.
        await client.query(
          `update trip_invitations set revoked_at=clock_timestamp()
          where trip_id=$1 and email=(select email from users where id=$2)
          and consumed_at is null and revoked_at is null`,
          [trip, target.user_id],
        );
      }
      return member;
    });
  }
}
