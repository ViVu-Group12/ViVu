import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  PayloadTooLargeException,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { createRequire } from 'node:module';
import { CurrentPrincipal, SessionGuard } from '../auth.js';
import type { Principal } from '../auth.js';
import { SubmitReviewDto } from './dto.js';
import { MAX_EVIDENCE_BYTES } from './evidence-storage.js';
import { ReviewsService } from './reviews.service.js';
import type { UploadedEvidenceFile } from './reviews.service.js';

type MulterErrorLike = Error & { code?: string };
type MulterMiddleware = (
  req: Request,
  res: Response,
  next: (error?: unknown) => void,
) => void;

const require = createRequire(import.meta.url);
const multer = require('multer') as {
  (options: {
    storage: unknown;
    limits: { fileSize: number; files: number; fields: number };
  }): { single: (fieldName: string) => MulterMiddleware };
  memoryStorage: () => unknown;
};

const uploadSingleEvidence = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_EVIDENCE_BYTES,
    files: 1,
    fields: 5,
  },
}).single('file');

function parseMultipartEvidence(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    uploadSingleEvidence(req, res, (error?: unknown) => {
      if (!error) {
        resolve();
        return;
      }
      const multerError = error as MulterErrorLike;
      if (multerError?.code === 'LIMIT_FILE_SIZE') {
        reject(
          new PayloadTooLargeException({
            code: 'EVIDENCE_TOO_LARGE',
            message: 'Evidence file must be 5 MB or smaller.',
          }),
        );
        return;
      }
      reject(
        new BadRequestException({
          code: 'INVALID_MULTIPART_UPLOAD',
          message: 'Upload must be a valid multipart/form-data request with a single file.',
        }),
      );
    });
  });
}

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post('discovery/:recordId/review-evidence')
  @HttpCode(201)
  @UseGuards(SessionGuard)
  async uploadEvidence(
    @CurrentPrincipal() principal: Principal,
    @Param('recordId') recordId: string,
    @Req() req: Request & { file?: UploadedEvidenceFile },
    @Res({ passthrough: true }) res: Response,
  ) {
    await parseMultipartEvidence(req, res);
    const kind = (req.body as Record<string, unknown> | undefined)?.kind;
    return this.reviews.uploadEvidence(principal, recordId, kind, req.file);
  }

  @Get('discovery/:recordId/review-evidence/:evidenceId')
  @UseGuards(SessionGuard)
  async getPrivateEvidence(
    @CurrentPrincipal() principal: Principal,
    @Param('recordId') recordId: string,
    @Param('evidenceId', ParseUUIDPipe) evidenceId: string,
    @Res() res: Response,
  ) {
    const file = await this.reviews.getPrivateEvidence(principal, recordId, evidenceId);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(file.buffer);
  }

  @Post('discovery/:recordId/reviews')
  @HttpCode(201)
  @UseGuards(SessionGuard)
  submitReview(
    @CurrentPrincipal() principal: Principal,
    @Param('recordId') recordId: string,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: SubmitReviewDto,
  ) {
    return this.reviews.submitReview(principal, recordId, idempotencyKey, dto);
  }

  @Get('discovery/:recordId/reviews')
  listPublicReviews(@Param('recordId') recordId: string) {
    return this.reviews.listPublicReviews(recordId);
  }

  @Get('discovery/:recordId/reviews/:reviewId/photos/:photoId')
  async getPublicReviewPhoto(
    @Param('recordId') recordId: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Param('photoId', ParseUUIDPipe) photoId: string,
    @Res() res: Response,
  ) {
    const file = await this.reviews.getPublicReviewPhoto(recordId, reviewId, photoId);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(file.buffer);
  }

  @Post('reviews/:reviewId/hide')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  hideReview(
    @CurrentPrincipal() principal: Principal,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
  ) {
    return this.reviews.hideReview(principal, reviewId);
  }

  @Post('reviews/:reviewId/restore')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  restoreReview(
    @CurrentPrincipal() principal: Principal,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
  ) {
    return this.reviews.restoreReview(principal, reviewId);
  }

  @Delete('reviews/:reviewId')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  removeReview(
    @CurrentPrincipal() principal: Principal,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
  ) {
    return this.reviews.removeReview(principal, reviewId);
  }
}
