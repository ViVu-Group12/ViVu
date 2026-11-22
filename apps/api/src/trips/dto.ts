import { IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';
export class CreateTripDto {
  @IsString() @IsNotEmpty() title!: string;
  @IsString() @IsNotEmpty() destination!: string;
  @IsDateString({ strict: true }) startDate!: string;
  @IsDateString({ strict: true }) endDate!: string;
  @IsString() @IsNotEmpty() timezone!: string;
}
export class UpdateTripDto {
  @IsOptional() @IsString() @IsNotEmpty() title?: string;
  @IsOptional() @IsString() @IsNotEmpty() destination?: string;
  @IsOptional() @IsDateString({ strict: true }) startDate?: string;
  @IsOptional() @IsDateString({ strict: true }) endDate?: string;
  @IsOptional() @IsString() @IsNotEmpty() timezone?: string;
  @IsInt() @Min(0) expectedVersion!: number;
}
