import { IsDateString, IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';
export class CreateTripDto {
  @IsString() @Matches(/\S/, { message: 'title must not be empty or whitespace' }) title!: string;
  @IsString()
  @Matches(/\S/, { message: 'destination must not be empty or whitespace' })
  destination!: string;
  @IsDateString({ strict: true }) startDate!: string;
  @IsDateString({ strict: true }) endDate!: string;
  @IsString()
  @Matches(/\S/, { message: 'timezone must not be empty or whitespace' })
  timezone!: string;
}
export class UpdateTripDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'title must not be empty or whitespace' })
  title?: string;
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'destination must not be empty or whitespace' })
  destination?: string;
  @IsOptional() @IsDateString({ strict: true }) startDate?: string;
  @IsOptional() @IsDateString({ strict: true }) endDate?: string;
  @IsOptional()
  @IsString()
  @Matches(/\S/, { message: 'timezone must not be empty or whitespace' })
  timezone?: string;
  @IsInt() @Min(0) expectedVersion!: number;
}
