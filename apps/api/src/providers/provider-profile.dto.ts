import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  Min,
  NotContains,
  ValidateIf,
} from 'class-validator';

export class ProviderProfileDraftDto {
  @IsString() @Matches(/\S/) @NotContains('\0') @MaxLength(200) businessName!: string;
  @IsString() @Matches(/\S/) @NotContains('\0') @MaxLength(500) address!: string;
  @IsEmail() @NotContains('\0') @MaxLength(254) contactEmail!: string;

  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true, disallow_auth: true })
  @NotContains('\0')
  websiteUrl?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[\d() .-]{5,32}$/)
  @Matches(/(?:\d\D*){5}/)
  phone?: string | null;

  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsArray()
  @ArrayMaxSize(20)
  @IsUrl({ protocols: ['https'], require_protocol: true, disallow_auth: true }, { each: true })
  @NotContains('\0', { each: true })
  photoUrls?: string[];
}

export class ProviderProfileEditDto extends ProviderProfileDraftDto {
  @IsInt() @Min(1) expectedVersion!: number;
}

export class ProviderProfileSubmitDto {
  @IsInt() @Min(1) expectedVersion!: number;
}
