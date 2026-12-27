import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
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
export class OrderingSelectionDto {
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  selectedActivityIds!: string[];

  @IsInt()
  @Min(0)
  expectedVersion!: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  transportPreference?: string;
}
export class ActivityOrderWriteDto {
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  selectedActivityIds!: string[];

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  orderedActivityIds!: string[];

  @IsInt()
  @Min(0)
  expectedVersion!: number;
}
