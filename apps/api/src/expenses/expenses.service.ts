import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { Database } from '../database.js';
import type { OrmTransaction } from '../database.js';
import { expenseShares, expenses, tripMembers, trips, users } from '../db/index.js';
import { BudgetUpdateDto, ExpenseWriteDto } from './dto.js';
import { parseCalendarDate, parseNonNegativeVnd, parsePositiveVnd, splitEqualVnd } from './vnd.js';

function formatDate(value: string | Date): string {
  return typeof value === 'string' ? value.slice(0, 10) : value.toISOString().slice(0, 10);
}

@Injectable()
export class ExpensesService {
  constructor(private readonly db: Database) {}

  private async authorize(
    tx: OrmTransaction,
    userId: string,
    tripId: string,
    requireOwner: boolean,
    lockForUpdate = requireOwner,
  ) {
    const tripQuery = tx.select().from(trips).where(eq(trips.id, tripId));
    const [trip] = await (lockForUpdate ? tripQuery.for('update') : tripQuery);
    if (!trip) throw new NotFoundException('Trip not found');

    const memberQuery = tx
      .select()
      .from(tripMembers)
      .where(
        and(
          eq(tripMembers.tripId, tripId),
          eq(tripMembers.userId, userId),
          eq(tripMembers.active, true),
        ),
      );
    const [membership] = await (lockForUpdate ? memberQuery.for('update') : memberQuery);
    if (!membership) throw new NotFoundException('Trip not found');

    if (requireOwner && !(membership.role === 'OWNER' && trip.ownerId === userId)) {
      throw new ForbiddenException({
        code: 'OWNER_ONLY_FINANCIAL_WRITE',
        message: 'Only the Trip Owner can manage the budget.',
      });
    }
    return { trip, membership };
  }

  private async lockTripMembersAndValidate(
    tx: OrmTransaction,
    tripId: string,
    payerMemberId: string,
    participantMemberIds: readonly string[],
    preservedMemberIds: ReadonlySet<string> = new Set(),
  ) {
    const memberRows = await tx
      .select({ id: tripMembers.id, active: tripMembers.active })
      .from(tripMembers)
      .where(eq(tripMembers.tripId, tripId))
      .orderBy(asc(tripMembers.id))
      .for('update');
    const allowedIds = new Set(
      memberRows.filter((m) => m.active || preservedMemberIds.has(m.id)).map((m) => m.id),
    );
    if (
      !allowedIds.has(payerMemberId) ||
      participantMemberIds.length === 0 ||
      participantMemberIds.some((id) => !allowedIds.has(id))
    ) {
      throw new BadRequestException({
        code: 'INVALID_EXPENSE_PARTICIPANTS',
        message:
          preservedMemberIds.size > 0
            ? 'Payer and all participants must be active members of this trip or already recorded on this expense.'
            : 'Payer and all participants must be active members of this trip.',
      });
    }
  }

  async getBudget(userId: string, tripId: string) {
    return this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      const { trip } = await this.authorize(tx, userId, tripId, false, false);
      const [{ totalSpent }] = await tx
        .select({
          totalSpent: sql<string>`coalesce(sum(${expenses.amountVnd}), 0)::numeric(38, 0)::text`,
        })
        .from(expenses)
        .where(eq(expenses.tripId, tripId));
      return {
        id: trip.id,
        budget: trip.budgetVnd === null ? null : trip.budgetVnd.toString(),
        totalSpent: totalSpent ?? '0',
        version: trip.version,
      };
    });
  }

  async updateBudget(userId: string, tripId: string, input: BudgetUpdateDto) {
    const budget = input.budget === null ? null : parseNonNegativeVnd(input.budget, 'budget');
    return this.db.ormTransaction(async (tx) => {
      const { trip } = await this.authorize(tx, userId, tripId, true, true);
      if (trip.version !== input.expectedVersion) {
        throw new ConflictException({
          code: 'STALE_TRIP_VERSION',
          message: 'Trip version is stale. Reload the latest budget before saving.',
        });
      }
      const [updated] = await tx
        .update(trips)
        .set({
          budgetVnd: budget,
          version: sql`${trips.version} + 1`,
          updatedAt: sql`now()`,
        })
        .where(eq(trips.id, tripId))
        .returning();
      return {
        id: updated.id,
        ownerId: updated.ownerId,
        title: updated.title,
        destination: updated.destination,
        startDate: formatDate(updated.startDate),
        endDate: formatDate(updated.endDate),
        timezone: updated.timezone,
        budget: updated.budgetVnd === null ? null : updated.budgetVnd.toString(),
        version: updated.version,
      };
    });
  }

  async listParticipants(userId: string, tripId: string) {
    return this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      const { membership } = await this.authorize(tx, userId, tripId, false, false);
      const rows = await tx
        .select({
          memberId: tripMembers.id,
          role: tripMembers.role,
          active: tripMembers.active,
          displayName: users.displayName,
        })
        .from(tripMembers)
        .innerJoin(users, eq(users.id, tripMembers.userId))
        .where(eq(tripMembers.tripId, tripId))
        .orderBy(asc(tripMembers.id));
      return { currentMemberId: membership.id, items: rows };
    });
  }

  async listExpenses(userId: string, tripId: string, page = 1, pageSize = 20) {
    const offset = (page - 1) * pageSize;
    return this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      await this.authorize(tx, userId, tripId, false, false);

      const [{ total }] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(expenses)
        .where(eq(expenses.tripId, tripId));

      const rows = await tx
        .select()
        .from(expenses)
        .where(eq(expenses.tripId, tripId))
        .orderBy(desc(expenses.incurredOn), desc(expenses.createdAt), desc(expenses.id))
        .limit(pageSize)
        .offset(offset);

      const shareMap = new Map<string, { memberId: string; amount: string }[]>();
      if (rows.length > 0) {
        const shareRows = await tx
          .select()
          .from(expenseShares)
          .where(
            and(
              eq(expenseShares.tripId, tripId),
              inArray(
                expenseShares.expenseId,
                rows.map((r) => r.id),
              ),
            ),
          )
          .orderBy(asc(expenseShares.memberId));
        for (const share of shareRows) {
          const list = shareMap.get(share.expenseId) ?? [];
          list.push({ memberId: share.memberId, amount: share.amountVnd.toString() });
          shareMap.set(share.expenseId, list);
        }
      }

      return {
        page,
        pageSize,
        total: total ?? 0,
        items: rows.map((row) => ({
          id: row.id,
          tripId: row.tripId,
          payerMemberId: row.payerMemberId,
          amount: row.amountVnd.toString(),
          description: row.description,
          incurredOn: formatDate(row.incurredOn),
          shares: shareMap.get(row.id) ?? [],
        })),
      };
    });
  }

  async createExpense(userId: string, tripId: string, input: ExpenseWriteDto) {
    const amount = parsePositiveVnd(input.amount, 'amount');
    const description = typeof input.description === 'string' ? input.description.trim() : '';
    if (!description) {
      throw new BadRequestException({
        code: 'INVALID_EXPENSE_DESCRIPTION',
        message: 'Provide a non-empty expense description.',
      });
    }
    const incurredOn = parseCalendarDate(input.incurredOn);
    const uniqueParticipants = [...new Set(input.participantMemberIds)];
    const computedShares = splitEqualVnd(amount, uniqueParticipants);

    return this.db.ormTransaction(async (tx) => {
      const { membership } = await this.authorize(tx, userId, tripId, false, true);
      await this.lockTripMembersAndValidate(tx, tripId, membership.id, uniqueParticipants);

      const [created] = await tx
        .insert(expenses)
        .values({
          tripId,
          payerMemberId: membership.id,
          amountVnd: amount,
          description,
          incurredOn,
        })
        .returning();

      await tx.insert(expenseShares).values(
        computedShares.map((s) => ({
          tripId,
          expenseId: created.id,
          memberId: s.memberId,
          amountVnd: s.amount,
        })),
      );

      return {
        id: created.id,
        tripId: created.tripId,
        payerMemberId: created.payerMemberId,
        amount: created.amountVnd.toString(),
        description: created.description,
        incurredOn: formatDate(created.incurredOn),
        shares: computedShares.map((s) => ({
          memberId: s.memberId,
          amount: s.amount.toString(),
        })),
      };
    });
  }

  private async lockExpense(tx: OrmTransaction, tripId: string, expenseId: string) {
    const [expense] = await tx
      .select({ payerMemberId: expenses.payerMemberId })
      .from(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, tripId)))
      .for('update');
    if (!expense) throw new NotFoundException('Expense not found');
    return expense;
  }

  async updateExpense(userId: string, tripId: string, expenseId: string, input: ExpenseWriteDto) {
    const amount = parsePositiveVnd(input.amount, 'amount');
    const description = typeof input.description === 'string' ? input.description.trim() : '';
    if (!description) {
      throw new BadRequestException({
        code: 'INVALID_EXPENSE_DESCRIPTION',
        message: 'Provide a non-empty expense description.',
      });
    }
    const incurredOn = parseCalendarDate(input.incurredOn);
    const uniqueParticipants = [...new Set(input.participantMemberIds)];
    const computedShares = splitEqualVnd(amount, uniqueParticipants);

    return this.db.ormTransaction(async (tx) => {
      const { membership } = await this.authorize(tx, userId, tripId, false, true);
      const existing = await this.lockExpense(tx, tripId, expenseId);
      if (existing.payerMemberId !== membership.id) {
        throw new ForbiddenException('Only the payer can edit this expense.');
      }

      const existingShares = await tx
        .select({ memberId: expenseShares.memberId })
        .from(expenseShares)
        .where(and(eq(expenseShares.tripId, tripId), eq(expenseShares.expenseId, expenseId)));
      const preservedMemberIds = new Set<string>([
        existing.payerMemberId,
        ...existingShares.map((s) => s.memberId),
      ]);

      await this.lockTripMembersAndValidate(
        tx,
        tripId,
        membership.id,
        uniqueParticipants,
        preservedMemberIds,
      );

      const [updated] = await tx
        .update(expenses)
        .set({
          amountVnd: amount,
          description,
          incurredOn,
          updatedAt: sql`now()`,
        })
        .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, tripId)))
        .returning();

      await tx
        .delete(expenseShares)
        .where(and(eq(expenseShares.tripId, tripId), eq(expenseShares.expenseId, expenseId)));
      await tx.insert(expenseShares).values(
        computedShares.map((s) => ({
          tripId,
          expenseId,
          memberId: s.memberId,
          amountVnd: s.amount,
        })),
      );

      return {
        id: updated.id,
        tripId: updated.tripId,
        payerMemberId: updated.payerMemberId,
        amount: updated.amountVnd.toString(),
        description: updated.description,
        incurredOn: formatDate(updated.incurredOn),
        shares: computedShares.map((s) => ({
          memberId: s.memberId,
          amount: s.amount.toString(),
        })),
      };
    });
  }

  async deleteExpense(userId: string, tripId: string, expenseId: string) {
    await this.db.ormTransaction(async (tx) => {
      const { trip, membership } = await this.authorize(tx, userId, tripId, false, true);
      const expense = await this.lockExpense(tx, tripId, expenseId);
      const isOwner = membership.role === 'OWNER' && trip.ownerId === userId;
      if (expense.payerMemberId !== membership.id && !isOwner && membership.role !== 'EDITOR') {
        throw new ForbiddenException('Only the payer, Owner or an Editor can delete this expense.');
      }
      await tx.delete(expenses).where(and(eq(expenses.id, expenseId), eq(expenses.tripId, tripId)));
    });
  }

  async listBalances(userId: string, tripId: string, page = 1, pageSize = 20) {
    const offset = (page - 1) * pageSize;
    return this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      await this.authorize(tx, userId, tripId, false, false);

      const { rows } = await tx.execute<{
        memberId: string;
        paid: string;
        allocated: string;
        total: number;
        groupNet: string;
      }>(sql`
        with paid_totals as (
          select payer_member_id as member_id, sum(amount_vnd)::numeric(38, 0) as total_paid
          from expenses
          where trip_id = ${tripId}
          group by payer_member_id
        ),
        allocated_totals as (
          select s.member_id, sum(s.amount_vnd)::numeric(38, 0) as total_allocated
          from expense_shares s
          where s.trip_id = ${tripId}
          group by s.member_id
        ),
        relevant_members as (
          select
            tm.id as member_id,
            coalesce(p.total_paid, 0::numeric(38, 0)) as paid,
            coalesce(a.total_allocated, 0::numeric(38, 0)) as allocated
          from trip_members tm
          left join paid_totals p on p.member_id = tm.id
          left join allocated_totals a on a.member_id = tm.id
          where tm.trip_id = ${tripId}
            and (tm.active = true or p.total_paid is not null or a.total_allocated is not null)
        )
        select
          member_id as "memberId",
          paid::text as paid,
          allocated::text as allocated,
          count(*) over ()::int as total,
          coalesce(sum(paid - allocated) over (), 0)::numeric(38, 0)::text as "groupNet"
        from relevant_members
        order by member_id asc
        limit ${pageSize} offset ${offset}
      `);

      let total = rows[0]?.total ?? 0;
      let groupNet = rows[0]?.groupNet ?? '0';
      if (rows.length === 0) {
        const summaryRes = await tx.execute<{ total: number; groupNet: string }>(sql`
          with paid_totals as (
            select payer_member_id as member_id, sum(amount_vnd)::numeric(38, 0) as total_paid
            from expenses
            where trip_id = ${tripId}
            group by payer_member_id
          ),
          allocated_totals as (
            select s.member_id, sum(s.amount_vnd)::numeric(38, 0) as total_allocated
            from expense_shares s
            where s.trip_id = ${tripId}
            group by s.member_id
          ),
          relevant_members as (
            select
              tm.id as member_id,
              coalesce(p.total_paid, 0::numeric(38, 0)) as paid,
              coalesce(a.total_allocated, 0::numeric(38, 0)) as allocated
            from trip_members tm
            left join paid_totals p on p.member_id = tm.id
            left join allocated_totals a on a.member_id = tm.id
            where tm.trip_id = ${tripId}
              and (tm.active = true or p.total_paid is not null or a.total_allocated is not null)
          )
          select
            count(*)::int as total,
            coalesce(sum(paid - allocated), 0)::numeric(38, 0)::text as "groupNet"
          from relevant_members
        `);
        total = summaryRes.rows[0]?.total ?? 0;
        groupNet = summaryRes.rows[0]?.groupNet ?? '0';
      }

      return {
        page,
        pageSize,
        total,
        groupNet,
        items: rows.map((row) => ({
          memberId: row.memberId,
          paid: row.paid,
          allocated: row.allocated,
          balance: (BigInt(row.paid) - BigInt(row.allocated)).toString(),
        })),
      };
    });
  }
}
