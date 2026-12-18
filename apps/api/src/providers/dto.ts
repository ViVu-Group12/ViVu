import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class MenuItemDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(160)
  name!: string;

  @IsInt()
  @Min(0)
  @Max(2147483647)
  priceVnd!: number;
}

export class ServiceDraftDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(160)
  name!: string;

  @IsIn(['RESTAURANT', 'HOTEL'])
  kind!: 'RESTAURANT' | 'HOTEL';

  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  region!: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(300)
  address!: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(2000)
  description!: string;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(2048)
  websiteUrl?: string | null;

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => MenuItemDto)
  menuItems?: MenuItemDto[];

  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  indicativeNightlyPriceVnd?: number | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(2048, { each: true })
  photoUrls?: string[];
}

export class ServiceEditDto extends ServiceDraftDto {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedVersion!: number;
}

export class VersionInputDto {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedVersion!: number;
}

export class ServicePageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(Math.floor(Number.MAX_SAFE_INTEGER / 100))
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}

export class PlaceMatchDto {
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  expectedVersion!: number;

  @IsIn(['LINK_GOONG', 'NEW_PLACE'])
  choice!: 'LINK_GOONG' | 'NEW_PLACE';

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(512)
  goongPlaceId?: string;
}
