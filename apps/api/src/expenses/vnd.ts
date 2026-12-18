import { BadRequestException } from '@nestjs/common';

export const MAX_PG_BIGINT = 9223372036854775807n;

export function parseNonNegativeVnd(raw: string, field = 'amount'): bigint {
  if (typeof raw !== 'string' || !/^[0-9]+$/.test(raw)) {
    throw new BadRequestException({
      code: 'INVALID_VND_AMOUNT',
      message: `${field} must be a non-negative integer VND string.`,
    });
  }
  const value = BigInt(raw);
  if (value < 0n || value > MAX_PG_BIGINT) {
    throw new BadRequestException({
      code: 'INVALID_VND_AMOUNT',
      message: `${field} exceeds supported integer VND range.`,
    });
  }
  return value;
}

export function parsePositiveVnd(raw: string, field = 'amount'): bigint {
  if (typeof raw !== 'string' || !/^[1-9][0-9]*$/.test(raw)) {
    throw new BadRequestException({
      code: 'INVALID_VND_AMOUNT',
      message: `${field} must be a positive integer VND string.`,
    });
  }
  const value = BigInt(raw);
  if (value < 1n || value > MAX_PG_BIGINT) {
    throw new BadRequestException({
      code: 'INVALID_VND_AMOUNT',
      message: `${field} exceeds supported integer VND range.`,
    });
  }
  return value;
}

export function parseCalendarDate(raw: string): string {
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    throw new BadRequestException({
      code: 'INVALID_EXPENSE_DATE',
      message: 'incurredOn must use YYYY-MM-DD calendar date format.',
    });
  }
  const [y, m, d] = raw.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    throw new BadRequestException({
      code: 'INVALID_EXPENSE_DATE',
      message: 'incurredOn must be a valid calendar date.',
    });
  }
  return raw;
}

/**
 * Splits a positive integer VND amount equally across participants ordered by ascending memberId.
 * Remainder cents are distributed 1 VND at a time from the lowest memberId upward so sum(shares) === amount.
 */
export function splitEqualVnd(
  amount: bigint,
  participantMemberIds: readonly string[],
): { memberId: string; amount: bigint }[] {
  const uniqueSorted = [...new Set(participantMemberIds)].sort((a, b) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  if (uniqueSorted.length === 0) {
    throw new BadRequestException({
      code: 'INVALID_EXPENSE_PARTICIPANTS',
      message: 'At least one participant is required.',
    });
  }
  const count = BigInt(uniqueSorted.length);
  const base = amount / count;
  const remainder = amount % count;
  const shares = uniqueSorted.map((memberId, index) => ({
    memberId,
    amount: BigInt(index) < remainder ? base + 1n : base,
  }));
  const allocated = shares.reduce((sum, item) => sum + item.amount, 0n);
  if (allocated !== amount) {
    throw new Error('VND split allocation invariant failed.');
  }
  return shares;
}
