import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class BudgetUpdateDto {
  @ValidateIf((_, value) => value !== null)
  @IsString()
  @Matches(/^[0-9]+$/)
  budget!: string | null;

  @IsInt()
  @Min(0)
  expectedVersion!: number;
}

export class ExpenseWriteDto {
  @IsString()
  @Matches(/^[1-9][0-9]*$/)
  amount!: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  description!: string;

  @IsUUID('all')
  payerMemberId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  participantMemberIds!: string[];

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  incurredOn!: string;
}

export class ExpensesPageQueryDto {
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
