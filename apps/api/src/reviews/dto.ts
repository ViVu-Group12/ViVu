import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { MAX_EVIDENCE_PER_REVIEW } from './evidence-storage.js';

export class SubmitReviewDto {
  @IsInt({ message: 'rating must be an integer between 1 and 5' })
  @Min(1, { message: 'rating must be an integer between 1 and 5' })
  @Max(5, { message: 'rating must be an integer between 1 and 5' })
  rating!: number;

  @IsString({ message: 'content must be a non-empty string' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(1, { message: 'content must not be empty' })
  @MaxLength(2000, { message: 'content must not exceed 2000 characters' })
  content!: string;

  @IsOptional()
  @IsArray({ message: 'evidenceIds must be an array of evidence IDs' })
  @ArrayUnique({ message: 'evidenceIds must not contain duplicates' })
  @ArrayMaxSize(MAX_EVIDENCE_PER_REVIEW, {
    message: `At most ${MAX_EVIDENCE_PER_REVIEW} optional evidence attachments are allowed`,
  })
  @IsUUID(undefined, { each: true, message: 'Each evidenceId must be a valid UUID' })
  evidenceIds?: string[];

  @IsOptional()
  @IsArray({ message: 'publicEvidenceIds must be an array of evidence IDs' })
  @ArrayUnique({ message: 'publicEvidenceIds must not contain duplicates' })
  @ArrayMaxSize(MAX_EVIDENCE_PER_REVIEW, {
    message: `At most ${MAX_EVIDENCE_PER_REVIEW} optional evidence attachments are allowed`,
  })
  @IsUUID(undefined, { each: true, message: 'Each publicEvidenceId must be a valid UUID' })
  publicEvidenceIds?: string[];
}
