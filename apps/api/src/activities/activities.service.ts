import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, sql } from 'drizzle-orm';
import { Database } from '../database.js';
import type { OrmTransaction } from '../database.js';
import { activities, tripDays, tripMembers, trips } from '../db/index.js';
import { ActivityWriteDto } from './dto.js';

function activityResult(activity: typeof activities.$inferSelect) {
  return {
    ...activity,
    note: activity.note ?? '',
    startAt: new Date(activity.startAt).toISOString(),
    endAt: new Date(activity.endAt).toISOString(),
  };
}

@Injectable()
export class ActivitiesService {
  constructor(private readonly db: Database) {}

  // Trip-first locking matches Trip date changes/deletion; membership and day follow.
  private async authorize(tx: OrmTransaction, userId: string, tripId: string, write: boolean) {
    const [trip] = await tx
      .select()
      .from(trips)
      .where(eq(trips.id, tripId))
      .for(write ? 'update' : 'share');
    if (!trip) throw new NotFoundException('Trip not found');
    const [membership] = await tx
      .select()
      .from(tripMembers)
      .where(
        and(
          eq(tripMembers.tripId, tripId),
          eq(tripMembers.userId, userId),
          eq(tripMembers.active, true),
        ),
      )
      .for(write ? 'update' : 'share');
    if (!membership) throw new NotFoundException('Trip not found');
    if (
      write &&
      !(membership.role === 'EDITOR' || (membership.role === 'OWNER' && trip.ownerId === userId))
    )
      throw new ForbiddenException('Only the Trip Owner or an Editor can change activities');
    return { ...trip, role: membership.role };
  }

  async itinerary(userId: string, tripId: string) {
    return this.db.ormTransaction(async (tx) => {
      const trip = await this.authorize(tx, userId, tripId, false);
      const days = await tx
        .select()
        .from(tripDays)
        .where(eq(tripDays.tripId, tripId))
        .orderBy(asc(tripDays.date));
      const rows = await tx
        .select({ activity: activities })
        .from(activities)
        .innerJoin(tripDays, eq(tripDays.id, activities.tripDayId))
        .where(eq(tripDays.tripId, tripId))
        .orderBy(asc(activities.position), asc(activities.id));
      return {
        ...trip,
        days: days.map((day) => ({
          ...day,
          activities: rows
            .filter((row) => row.activity.tripDayId === day.id)
            .map((row) => activityResult(row.activity)),
        })),
      };
    });
  }

  private async lockDay(
    tx: OrmTransaction,
    tripId: string,
    dayId: string,
    expectedVersion: number,
  ) {
    const [day] = await tx
      .select()
      .from(tripDays)
      .where(and(eq(tripDays.id, dayId), eq(tripDays.tripId, tripId)))
      .for('update');
    if (!day) throw new NotFoundException('Trip day not found');
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0)
      throw new BadRequestException('A current day version is required');
    if (day.itineraryVersion !== expectedVersion)
      throw new ConflictException({
        code: 'STALE_ITINERARY',
        message: 'This day has changed. Reload the latest itinerary before saving.',
      });
    return day;
  }

  private validate(input: ActivityWriteDto, date: string, timezone: string) {
    const start = new Date(input.startAt),
      end = new Date(input.endAt);
    if (
      typeof input.title !== 'string' ||
      !input.title.trim() ||
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= start ||
      !/(?:Z|[+-]\d{2}:\d{2})$/.test(input.startAt) ||
      !/(?:Z|[+-]\d{2}:\d{2})$/.test(input.endAt)
    )
      throw new BadRequestException(
        'Provide a title and valid start/end times with a timezone; end must be after start.',
      );
    const localDate = (value: Date) => {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(value);
      return ['year', 'month', 'day']
        .map((type) => parts.find((p) => p.type === type)!.value)
        .join('-');
    };
    if (localDate(start) !== date || localDate(end) !== date)
      throw new BadRequestException(
        'Both times must fall within the selected day in the Trip timezone.',
      );
    return {
      title: input.title.trim(),
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      note: input.note ?? '',
    };
  }

  private async checkOverlap(
    tx: OrmTransaction,
    dayId: string,
    values: { startAt: string; endAt: string },
    confirmed: boolean,
    except?: string,
  ) {
    const existing = await tx.select().from(activities).where(eq(activities.tripDayId, dayId));
    const overlaps = existing.filter(
      (a) =>
        a.id !== except &&
        new Date(a.startAt) < new Date(values.endAt) &&
        new Date(a.endAt) > new Date(values.startAt),
    );
    if (overlaps.length && !confirmed)
      throw new ConflictException({
        code: 'OVERLAP_CONFIRMATION_REQUIRED',
        message: `This time overlaps ${overlaps.map((a) => `“${a.title}”`).join(', ')}. Adjust the times or explicitly keep the overlap.`,
      });
  }

  async create(userId: string, tripId: string, dayId: string, input: ActivityWriteDto) {
    return this.db.ormTransaction(async (tx) => {
      const trip = await this.authorize(tx, userId, tripId, true);
      const day = await this.lockDay(tx, tripId, dayId, input.expectedVersion);
      const values = this.validate(input, day.date, trip.timezone);
      await this.checkOverlap(tx, dayId, values, input.confirmOverlap === true);
      const [last] = await tx
        .select({ position: sql<number>`coalesce(max(${activities.position}),-1)::int` })
        .from(activities)
        .where(eq(activities.tripDayId, dayId));
      const [created] = await tx
        .insert(activities)
        .values({ ...values, tripDayId: dayId, position: last.position + 1 })
        .returning();
      await this.bump(tx, dayId);
      return activityResult(created);
    });
  }

  private async findActivity(tx: OrmTransaction, tripId: string, activityId: string) {
    const [found] = await tx
      .select({ activity: activities })
      .from(activities)
      .innerJoin(tripDays, eq(tripDays.id, activities.tripDayId))
      .where(and(eq(activities.id, activityId), eq(tripDays.tripId, tripId)));
    if (!found) throw new NotFoundException('Activity not found');
    return found.activity;
  }

  async update(userId: string, tripId: string, activityId: string, input: ActivityWriteDto) {
    return this.db.ormTransaction(async (tx) => {
      const trip = await this.authorize(tx, userId, tripId, true);
      const activity = await this.findActivity(tx, tripId, activityId);
      const day = await this.lockDay(tx, tripId, activity.tripDayId, input.expectedVersion);
      const values = this.validate(input, day.date, trip.timezone);
      await this.checkOverlap(tx, day.id, values, input.confirmOverlap === true, activity.id);
      const [updated] = await tx
        .update(activities)
        .set({ ...values, version: sql`${activities.version}+1` })
        .where(eq(activities.id, activity.id))
        .returning();
      await this.bump(tx, day.id);
      return activityResult(updated);
    });
  }

  async remove(userId: string, tripId: string, activityId: string, expectedVersion: number) {
    await this.db.ormTransaction(async (tx) => {
      await this.authorize(tx, userId, tripId, true);
      const activity = await this.findActivity(tx, tripId, activityId);
      await this.lockDay(tx, tripId, activity.tripDayId, expectedVersion);
      await tx.delete(activities).where(eq(activities.id, activity.id));
      await this.bump(tx, activity.tripDayId);
    });
  }

  private async bump(tx: OrmTransaction, dayId: string) {
    await tx
      .update(tripDays)
      .set({ itineraryVersion: sql`${tripDays.itineraryVersion}+1` })
      .where(eq(tripDays.id, dayId));
  }
}
