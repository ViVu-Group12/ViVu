import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, gt, inArray, lt, or, sql } from 'drizzle-orm';
import { Database } from '../database.js';
import { activities, expenses, tripDays, tripMembers, trips } from '../db/index.js';
import { CreateTripDto, UpdateTripDto } from './dto.js';

function getDatesInRange(start: string, end: string): string[] {
  const dates: string[] = [];
  const curr = new Date(`${start}T00:00:00Z`);
  const stop = new Date(`${end}T00:00:00Z`);
  while (curr <= stop) {
    dates.push(curr.toISOString().slice(0, 10));
    curr.setUTCDate(curr.getUTCDate() + 1);
  }
  return dates;
}

const tripSelection = {
  id: trips.id,
  ownerId: trips.ownerId,
  title: trips.title,
  destination: trips.destination,
  startDate: trips.startDate,
  endDate: trips.endDate,
  timezone: trips.timezone,
  budgetVnd: trips.budgetVnd,
  version: trips.version,
};

function serializeTrip<T extends { budgetVnd: bigint | null }>({
  budgetVnd,
  ...rest
}: T): Omit<T, 'budgetVnd'> & { budget: string | null } {
  return {
    ...rest,
    budget: budgetVnd === null || budgetVnd === undefined ? null : budgetVnd.toString(),
  };
}

@Injectable()
export class TripsService {
  constructor(private readonly db: Database) {}

  async list(userId: string, page: number, pageSize: number) {
    const offset = (page - 1) * pageSize;
    const [countResult, rows] = await Promise.all([
      this.db.orm
        .select({ total: sql<number>`count(*)::int` })
        .from(trips)
        .innerJoin(tripMembers, eq(tripMembers.tripId, trips.id))
        .where(and(eq(tripMembers.userId, userId), eq(tripMembers.active, true))),
      this.db.orm
        .select({ ...tripSelection, role: tripMembers.role })
        .from(trips)
        .innerJoin(tripMembers, eq(tripMembers.tripId, trips.id))
        .where(and(eq(tripMembers.userId, userId), eq(tripMembers.active, true)))
        .orderBy(asc(trips.startDate), asc(trips.id))
        .limit(pageSize)
        .offset(offset),
    ]);
    let memberCounts = new Map<string, number>();
    if (rows.length > 0) {
      const counts = await this.db.orm
        .select({
          tripId: tripMembers.tripId,
          count: sql<number>`count(*)::int`,
        })
        .from(tripMembers)
        .where(
          and(
            inArray(
              tripMembers.tripId,
              rows.map((r) => r.id),
            ),
            eq(tripMembers.active, true),
          ),
        )
        .groupBy(tripMembers.tripId);
      memberCounts = new Map(counts.map((c) => [c.tripId, c.count]));
    }
    const items = rows.map((row) => ({
      ...serializeTrip(row),
      memberCount: memberCounts.get(row.id) ?? 1,
    }));
    return { page, pageSize, total: countResult[0]?.total ?? 0, items };
  }

  async get(userId: string, tripId: string) {
    const rows = await this.db.orm
      .select({ ...tripSelection, role: tripMembers.role })
      .from(trips)
      .innerJoin(tripMembers, eq(tripMembers.tripId, trips.id))
      .where(
        and(eq(trips.id, tripId), eq(tripMembers.userId, userId), eq(tripMembers.active, true)),
      );
    if (!rows.length) throw new NotFoundException('Trip not found');
    return serializeTrip(rows[0]);
  }

  async create(userId: string, dto: CreateTripDto) {
    const startDate = dto.startDate.slice(0, 10),
      endDate = dto.endDate.slice(0, 10);
    this.validateRange(startDate, endDate);
    this.validateTimezone(dto.timezone);
    return this.db.ormTransaction(async (tx) => {
      const [created] = await tx
        .insert(trips)
        .values({
          ownerId: userId,
          title: dto.title.trim(),
          destination: dto.destination.trim(),
          startDate,
          endDate,
          timezone: dto.timezone,
        })
        .returning({ id: trips.id });
      const id = created.id;

      await tx.insert(tripMembers).values({
        tripId: id,
        userId,
        role: 'OWNER',
        active: true,
      });

      const days = getDatesInRange(startDate, endDate).map((date) => ({
        tripId: id,
        date,
      }));
      if (days.length > 0) {
        await tx.insert(tripDays).values(days);
      }

      const [trip] = await tx.select(tripSelection).from(trips).where(eq(trips.id, id));
      return serializeTrip(trip);
    });
  }

  async update(userId: string, tripId: string, dto: UpdateTripDto) {
    return this.db.ormTransaction(async (tx) => {
      const currentRows = await tx
        .select({
          id: trips.id,
          ownerId: trips.ownerId,
          version: trips.version,
          currentStartDate: trips.startDate,
          currentEndDate: trips.endDate,
          currentTimezone: trips.timezone,
        })
        .from(trips)
        .innerJoin(tripMembers, eq(tripMembers.tripId, trips.id))
        .where(
          and(eq(trips.id, tripId), eq(tripMembers.userId, userId), eq(tripMembers.active, true)),
        )
        .for('update', { of: trips });

      if (!currentRows.length) throw new NotFoundException('Trip not found');
      const current = currentRows[0];
      if (current.ownerId !== userId)
        throw new ForbiddenException('Only the Trip Owner can update this Trip');
      if (current.version !== dto.expectedVersion)
        throw new ConflictException({
          code: 'STALE_TRIP_VERSION',
          message: 'Trip version is stale. Review the latest details before saving.',
        });

      const start = dto.startDate?.slice(0, 10) ?? current.currentStartDate;
      const end = dto.endDate?.slice(0, 10) ?? current.currentEndDate;
      this.validateRange(start, end);
      if (dto.timezone) this.validateTimezone(dto.timezone);

      const timezoneChanged =
        dto.timezone !== undefined && dto.timezone !== current.currentTimezone;
      if (timezoneChanged) {
        const [moved] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(activities)
          .innerJoin(tripDays, eq(tripDays.id, activities.tripDayId))
          .where(
            and(
              eq(tripDays.tripId, tripId),
              sql`(
            (${activities.startAt} AT TIME ZONE ${dto.timezone})::date <> ${tripDays.date}
            OR (${activities.endAt} AT TIME ZONE ${dto.timezone})::date <> ${tripDays.date}
          )`,
            ),
          );
        if ((moved?.count ?? 0) > 0)
          throw new ConflictException(
            'Move or remove activities that would fall outside their day in the new timezone first',
          );
      }

      const [outside] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(activities)
        .innerJoin(tripDays, eq(tripDays.id, activities.tripDayId))
        .where(
          and(eq(tripDays.tripId, tripId), or(lt(tripDays.date, start), gt(tripDays.date, end))),
        );

      if ((outside?.count ?? 0) > 0) {
        throw new ConflictException(
          'Move or remove activities outside the proposed date range first',
        );
      }

      const days = getDatesInRange(start, end).map((date) => ({
        tripId,
        date,
      }));
      if (days.length > 0) {
        await tx.insert(tripDays).values(days).onConflictDoNothing();
      }

      await tx
        .delete(tripDays)
        .where(
          and(eq(tripDays.tripId, tripId), or(lt(tripDays.date, start), gt(tripDays.date, end))),
        );

      if (timezoneChanged) {
        // All open activity drafts used the previous timezone, even on empty days.
        await tx
          .update(tripDays)
          .set({ itineraryVersion: sql`${tripDays.itineraryVersion} + 1` })
          .where(eq(tripDays.tripId, tripId));
      }

      const updateValues: Record<string, any> = {
        startDate: start,
        endDate: end,
        version: sql`${trips.version} + 1`,
        updatedAt: sql`now()`,
      };
      if (dto.title !== undefined) updateValues.title = dto.title.trim();
      if (dto.destination !== undefined) updateValues.destination = dto.destination.trim();
      if (dto.timezone !== undefined) updateValues.timezone = dto.timezone;

      await tx.update(trips).set(updateValues).where(eq(trips.id, tripId));

      const [updatedTrip] = await tx.select(tripSelection).from(trips).where(eq(trips.id, tripId));
      return serializeTrip(updatedTrip);
    });
  }

  async remove(userId: string, tripId: string, confirmation?: string) {
    if (confirmation !== tripId) {
      throw new BadRequestException('Explicit deletion confirmation must match the Trip ID');
    }
    await this.db.ormTransaction(async (tx) => {
      const found = await tx
        .select({ ownerId: trips.ownerId })
        .from(trips)
        .innerJoin(tripMembers, eq(tripMembers.tripId, trips.id))
        .where(
          and(eq(trips.id, tripId), eq(tripMembers.userId, userId), eq(tripMembers.active, true)),
        )
        .for('update', { of: trips });

      if (!found.length) throw new NotFoundException('Trip not found');
      if (found[0].ownerId !== userId) {
        throw new ForbiddenException('Only the Trip Owner can delete this Trip');
      }
      // Delete expenses (cascading expense_shares) before trips so ON DELETE RESTRICT on member FKs passes.
      await tx.delete(expenses).where(eq(expenses.tripId, tripId));
      await tx.delete(trips).where(eq(trips.id, tripId));
    });
  }

  private validateRange(start: string, end: string) {
    if (start > end) throw new BadRequestException('startDate must be on or before endDate');
    const startDate = new Date(`${start}T00:00:00Z`);
    const endDate = new Date(`${end}T00:00:00Z`);
    const diffDays =
      Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (diffDays > 365) throw new BadRequestException('Trip duration cannot exceed 365 days');
  }

  private validateTimezone(timezone: string) {
    try {
      new Intl.DateTimeFormat('en', { timeZone: timezone });
    } catch {
      throw new BadRequestException('timezone must be a valid IANA timezone');
    }
  }
}
