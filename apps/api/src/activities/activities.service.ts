import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, asc, eq, isNotNull, sql } from 'drizzle-orm';
import { Database } from '../database.js';
import type { OrmTransaction } from '../database.js';
import { activities, tripDays, tripMembers, trips } from '../db/index.js';
import { ActivityOrderWriteDto, ActivityWriteDto, OrderingSelectionDto } from './dto.js';
import {
  ORDERING_SUGGESTION_PROVIDER,
  type OrderingSuggestionProvider,
  validateOrderingPreviewOutput,
} from './ordering-suggestion.provider.js';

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
  constructor(
    private readonly db: Database,
    @Optional()
    @Inject(ORDERING_SUGGESTION_PROVIDER)
    private readonly orderingProvider?: OrderingSuggestionProvider,
  ) {}

  // Trip-first locking matches Trip date changes/deletion; membership and day follow.
  private async authorize(
    tx: OrmTransaction,
    userId: string,
    tripId: string,
    write: boolean,
    lock: 'update' | 'share' | 'none' = write ? 'update' : 'share',
  ) {
    const tripQuery = tx.select().from(trips).where(eq(trips.id, tripId));
    const [trip] = await (lock === 'none' ? tripQuery : tripQuery.for(lock));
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
    const [membership] = await (lock === 'none' ? memberQuery : memberQuery.for(lock));
    if (!membership) throw new NotFoundException('Trip not found');
    if (
      write &&
      !(membership.role === 'EDITOR' || (membership.role === 'OWNER' && trip.ownerId === userId))
    )
      throw new ForbiddenException('Only the Trip Owner or an Editor can change activities');
    const { budgetVnd, ...tripFields } = trip;
    return {
      ...tripFields,
      budget: budgetVnd === null ? null : budgetVnd.toString(),
      role: membership.role,
    };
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

  async routeEndpoints(
    userId: string,
    tripId: string,
    dayId: string,
    activityId: string,
    expectedVersion: number,
  ) {
    return this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      await this.authorize(tx, userId, tripId, false, 'none');
      await this.lockDay(tx, tripId, dayId, expectedVersion, false);
      const located = await tx
        .select({ id: activities.id, lat: activities.lat, lng: activities.lng })
        .from(activities)
        .where(
          and(
            eq(activities.tripDayId, dayId),
            isNotNull(activities.lat),
            isNotNull(activities.lng),
          ),
        )
        .orderBy(asc(activities.position), asc(activities.id));
      const index = located.findIndex((a) => a.id === activityId);
      const from = located[index],
        to = located[index + 1];
      if (!from || !to) throw new NotFoundException('Route leg not found');
      return {
        origin: { lat: from.lat!, lng: from.lng! },
        destination: { lat: to.lat!, lng: to.lng! },
      };
    });
  }

  private async lockDay(
    tx: OrmTransaction,
    tripId: string,
    dayId: string,
    expectedVersion: number,
    lockForUpdate = true,
  ) {
    const dayQuery = tx
      .select()
      .from(tripDays)
      .where(and(eq(tripDays.id, dayId), eq(tripDays.tripId, tripId)));
    const [day] = await (lockForUpdate ? dayQuery.for('update') : dayQuery);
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
      ...(input.lat !== undefined && { lat: input.lat, lng: input.lng }),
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

  async suggestOrder(userId: string, tripId: string, dayId: string, input: OrderingSelectionDto) {
    const selectedIds = input.selectedActivityIds;
    if (
      !Array.isArray(selectedIds) ||
      selectedIds.length < 2 ||
      new Set(selectedIds).size !== selectedIds.length
    ) {
      throw new BadRequestException({
        code: 'INVALID_ACTIVITY_SELECTION',
        message: 'Select at least two distinct activities from this day.',
      });
    }

    const snapshot = await this.db.ormTransaction(async (tx) => {
      await tx.execute(sql`set transaction isolation level repeatable read read only`);
      const trip = await this.authorize(tx, userId, tripId, true, 'none');
      const day = await this.lockDay(tx, tripId, dayId, input.expectedVersion, false);
      const dayActivities = await tx
        .select()
        .from(activities)
        .where(eq(activities.tripDayId, dayId))
        .orderBy(asc(activities.position), asc(activities.id));
      const byId = new Map(dayActivities.map((item) => [item.id, item]));
      for (const id of selectedIds) {
        if (!byId.has(id)) {
          throw new BadRequestException({
            code: 'INVALID_ACTIVITY_SELECTION',
            message: 'Every selected activity must belong to this trip day.',
          });
        }
      }
      const selectedSet = new Set(selectedIds);
      const selectedActivities = dayActivities
        .filter((item) => selectedSet.has(item.id))
        .map((item) => ({
          id: item.id,
          title: item.title,
          startAt: new Date(item.startAt).toISOString(),
          endAt: new Date(item.endAt).toISOString(),
          note: item.note ?? '',
          position: item.position,
        }));
      return {
        destination: trip.destination,
        date: day.date,
        timezone: trip.timezone,
        version: day.itineraryVersion,
        activities: selectedActivities,
      };
    });

    if (!this.orderingProvider) {
      throw new ServiceUnavailableException({
        code: 'ORDERING_ASSISTANCE_UNAVAILABLE',
        message: 'Ordering assistance is unavailable. You can still reorder activities manually.',
      });
    }

    const preference = input.transportPreference?.trim();
    let raw: unknown;
    try {
      raw = await this.orderingProvider.suggest({
        destination: snapshot.destination,
        date: snapshot.date,
        timezone: snapshot.timezone,
        ...(preference ? { transportPreference: preference } : {}),
        activities: snapshot.activities,
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException({
        code: 'ORDERING_ASSISTANCE_UNAVAILABLE',
        message: 'Ordering assistance is unavailable. You can still reorder activities manually.',
      });
    }
    const validated = validateOrderingPreviewOutput(selectedIds, raw);
    return {
      orderedActivityIds: validated.orderedActivityIds,
      baseVersion: snapshot.version,
      rationale: validated.rationale,
      warnings: validated.warnings,
      ...(validated.routeHints.length ? { routeHints: validated.routeHints } : {}),
    };
  }

  async applyOrder(userId: string, tripId: string, dayId: string, input: ActivityOrderWriteDto) {
    const { selectedActivityIds, orderedActivityIds } = input;
    const selectedSet = new Set(selectedActivityIds);
    const orderedSet = new Set(orderedActivityIds);
    if (
      selectedActivityIds.length < 2 ||
      selectedSet.size !== selectedActivityIds.length ||
      orderedActivityIds.length !== selectedActivityIds.length ||
      orderedSet.size !== orderedActivityIds.length ||
      orderedActivityIds.some((id) => !selectedSet.has(id))
    ) {
      throw new BadRequestException({
        code: 'INVALID_ACTIVITY_ORDER',
        message: 'Ordered activities must contain the exact selected activities once each.',
      });
    }

    return this.db.ormTransaction(async (tx) => {
      await this.authorize(tx, userId, tripId, true, 'update');
      const day = await this.lockDay(tx, tripId, dayId, input.expectedVersion, true);
      const dayActivities = await tx
        .select()
        .from(activities)
        .where(eq(activities.tripDayId, dayId))
        .orderBy(asc(activities.position), asc(activities.id));
      const byId = new Map(dayActivities.map((item) => [item.id, item]));
      for (const id of selectedActivityIds) {
        if (!byId.has(id)) {
          throw new BadRequestException({
            code: 'INVALID_ACTIVITY_SELECTION',
            message: 'Every selected activity must belong to this trip day.',
          });
        }
      }

      const distinctPositions =
        new Set(dayActivities.map((item) => item.position)).size === dayActivities.length;
      if (distinctPositions) {
        const slotPositions = dayActivities
          .filter((item) => selectedSet.has(item.id))
          .map((item) => item.position);
        for (let i = 0; i < orderedActivityIds.length; i++) {
          const id = orderedActivityIds[i];
          await tx
            .update(activities)
            .set({ position: slotPositions[i], version: sql`${activities.version}+1` })
            .where(eq(activities.id, id));
        }
      } else {
        let cursor = 0;
        const normalizedOrder = dayActivities.map((item) =>
          selectedSet.has(item.id) ? orderedActivityIds[cursor++] : item.id,
        );
        for (let pos = 0; pos < normalizedOrder.length; pos++) {
          const id = normalizedOrder[pos];
          const isSelected = selectedSet.has(id);
          await tx
            .update(activities)
            .set(
              isSelected
                ? { position: pos, version: sql`${activities.version}+1` }
                : { position: pos },
            )
            .where(eq(activities.id, id));
        }
      }

      await this.bump(tx, dayId);
      return {
        orderedActivityIds: [...orderedActivityIds],
        itineraryVersion: day.itineraryVersion + 1,
      };
    });
  }

  private async bump(tx: OrmTransaction, dayId: string) {
    await tx
      .update(tripDays)
      .set({ itineraryVersion: sql`${tripDays.itineraryVersion}+1` })
      .where(eq(tripDays.id, dayId));
  }
}
