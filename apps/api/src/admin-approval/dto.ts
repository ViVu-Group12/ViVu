import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const MAX_PG_INT = 2_147_483_647;

function parsePositiveIntegerQuery({ value }: { value: unknown }): unknown {
  if (value === undefined) return undefined;
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && /^\d+$/.test(value)) return Number(value);
  return Number.NaN;
}

export type ProviderQueueStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type ServiceQueueStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ARCHIVED';
export type ServiceVisibility = 'VISIBLE' | 'HIDDEN';
export type ApprovalAction = 'APPROVE' | 'REJECT';

export class AdminProviderQueueQueryDto {
  @IsOptional()
  @Transform(parsePositiveIntegerQuery)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  page = 1;

  @IsOptional()
  @Transform(parsePositiveIntegerQuery)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED'])
  status?: ProviderQueueStatus;
}

export class AdminServiceQueueQueryDto {
  @IsOptional()
  @Transform(parsePositiveIntegerQuery)
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  page = 1;

  @IsOptional()
  @Transform(parsePositiveIntegerQuery)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED', 'ARCHIVED'])
  status?: ServiceQueueStatus;

  @IsOptional()
  @IsIn(['VISIBLE', 'HIDDEN'])
  visibility?: ServiceVisibility;
}

export class ApprovalDecisionDto {
  @IsInt()
  @Min(1)
  @Max(MAX_PG_INT)
  expectedVersion!: number;

  @IsIn(['APPROVE', 'REJECT'])
  action!: ApprovalAction;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reason?: string;
}
