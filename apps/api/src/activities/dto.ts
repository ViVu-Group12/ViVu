import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

export class ActivityWriteDto {
  @IsString() @Matches(/\S/) title!: string;
  @IsDateString({ strict: true }) @Matches(/(?:Z|[+-]\d{2}:\d{2})$/) startAt!: string;
  @IsDateString({ strict: true }) @Matches(/(?:Z|[+-]\d{2}:\d{2})$/) endAt!: string;
  @IsOptional() @IsString() note?: string;
  @IsInt() @Min(0) expectedVersion!: number;
  @IsOptional() @IsBoolean() confirmOverlap?: boolean;
}
export class ActivityDeleteDto {
  @IsInt() @Min(0) expectedVersion!: number;
}
