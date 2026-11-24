import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Database } from '../database.js';
import { CreateTripDto, UpdateTripDto } from './dto.js';

const tripColumns = `t.id, t.owner_id as "ownerId", t.title, t.destination,
  t.start_date::text as "startDate", t.end_date::text as "endDate", t.timezone, t.version`;
@Injectable()
export class TripsService {
  constructor(private readonly db: Database) {}
  async list(userId: string, page: number, pageSize: number) {
    const offset = (page - 1) * pageSize;
    const [countResult, tripsResult] = await Promise.all([
      this.db.pool.query(
        `select count(*)::int as total from trips t join trip_members m on m.trip_id=t.id
         where m.user_id=$1 and m.active=true`,
        [userId],
      ),
      this.db.pool.query(
        `select ${tripColumns} from trips t join trip_members m on m.trip_id=t.id
         where m.user_id=$1 and m.active=true order by t.start_date,t.id limit $2 offset $3`,
        [userId, pageSize, offset],
      ),
    ]);
    return { page, pageSize, total: countResult.rows[0]?.total ?? 0, items: tripsResult.rows };
  }
  async get(userId: string, tripId: string) {
    const result = await this.db.pool.query(
      `select ${tripColumns} from trips t join trip_members m on m.trip_id=t.id
       where t.id=$1 and m.user_id=$2 and m.active=true`,
      [tripId, userId],
    );
    if (!result.rowCount) throw new NotFoundException('Trip not found');
    return result.rows[0];
  }
  async create(userId: string, dto: CreateTripDto) {
    this.validateRange(dto.startDate, dto.endDate);
    this.validateTimezone(dto.timezone);
    return this.db.transaction(async (client) => {
      const created = await client.query(
        `insert into trips(owner_id,title,destination,start_date,end_date,timezone)
        values($1,$2,$3,$4,$5,$6) returning id`,
        [
          userId,
          dto.title.trim(),
          dto.destination.trim(),
          dto.startDate,
          dto.endDate,
          dto.timezone,
        ],
      );
      const id = created.rows[0].id;
      await client.query(
        `insert into trip_members(trip_id,user_id,role,active) values($1,$2,'OWNER',true)`,
        [id, userId],
      );
      await client.query(
        `insert into trip_days(trip_id,date) select $1, day::date from generate_series($2::date,$3::date,'1 day') day`,
        [id, dto.startDate, dto.endDate],
      );
      return (await client.query(`select ${tripColumns} from trips t where t.id=$1`, [id])).rows[0];
    });
  }
  async update(userId: string, tripId: string, dto: UpdateTripDto) {
    return this.db.transaction(async (client) => {
      const currentResult = await client.query(
        `select t.id, t.owner_id, t.version,
        t.start_date::text as "currentStartDate", t.end_date::text as "currentEndDate"
        from trips t join trip_members m on m.trip_id=t.id
        where t.id=$1 and m.user_id=$2 and m.active=true for update of t`,
        [tripId, userId],
      );
      if (!currentResult.rowCount) throw new NotFoundException('Trip not found');
      const current = currentResult.rows[0];
      if (current.owner_id !== userId)
        throw new ForbiddenException('Only the Trip Owner can update this Trip');
      if (current.version !== dto.expectedVersion)
        throw new ConflictException('Trip version is stale');
      const start = dto.startDate ?? current.currentStartDate;
      const end = dto.endDate ?? current.currentEndDate;
      this.validateRange(start, end);
      if (dto.timezone) this.validateTimezone(dto.timezone);
      const outside = await client.query(
        `select count(*)::int as count from activities a join trip_days d on d.id=a.trip_day_id
        where d.trip_id=$1 and (d.date < $2 or d.date > $3)`,
        [tripId, start, end],
      );
      if (outside.rows[0].count > 0)
        throw new ConflictException(
          'Move or remove activities outside the proposed date range first',
        );
      await client.query(
        `insert into trip_days(trip_id,date) select $1, day::date from generate_series($2::date,$3::date,'1 day') day
        on conflict(trip_id,date) do nothing`,
        [tripId, start, end],
      );
      await client.query(`delete from trip_days where trip_id=$1 and (date < $2 or date > $3)`, [
        tripId,
        start,
        end,
      ]);
      await client.query(
        `update trips set title=coalesce($2,title),destination=coalesce($3,destination),start_date=$4,end_date=$5,
        timezone=coalesce($6,timezone),version=version+1,updated_at=now() where id=$1`,
        [tripId, dto.title?.trim(), dto.destination?.trim(), start, end, dto.timezone],
      );
      return (await client.query(`select ${tripColumns} from trips t where t.id=$1`, [tripId]))
        .rows[0];
    });
  }
  async remove(userId: string, tripId: string, confirmation?: string) {
    if (confirmation !== tripId)
      throw new BadRequestException('Explicit deletion confirmation must match the Trip ID');
    await this.db.transaction(async (client) => {
      const found = await client.query(
        `select t.owner_id from trips t join trip_members m on m.trip_id=t.id
        where t.id=$1 and m.user_id=$2 and m.active=true for update of t`,
        [tripId, userId],
      );
      if (!found.rowCount) throw new NotFoundException('Trip not found');
      if (found.rows[0].owner_id !== userId)
        throw new ForbiddenException('Only the Trip Owner can delete this Trip');
      await client.query('delete from trips where id=$1', [tripId]);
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
