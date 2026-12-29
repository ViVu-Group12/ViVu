import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class ActivityWriteDto {
  @IsString() @Matches(/\S/) title!: string;
  @IsDateString({ strict: true }) @Matches(/(?:Z|[+-]\d{2}:\d{2})$/) startAt!: string;
  @IsDateString({ strict: true }) @Matches(/(?:Z|[+-]\d{2}:\d{2})$/) endAt!: string;
  @ValidateIf((a: ActivityWriteDto) => a.lat !== undefined || a.lng !== undefined)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;
  @ValidateIf((a: ActivityWriteDto) => a.lat !== undefined || a.lng !== undefined)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;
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

export class RouteQueryDto {
  @IsIn(['car', 'bike']) vehicle!: 'car' | 'bike';
  @Matches(/^[0-9]{1,10}$/) expectedVersion!: string;
}
