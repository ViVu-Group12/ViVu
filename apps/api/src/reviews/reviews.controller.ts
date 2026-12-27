import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import { CurrentPrincipal, SessionGuard } from '../auth.js';
import type { Principal } from '../auth.js';
import { SubmitReviewDto } from './dto.js';
import { MAX_EVIDENCE_BYTES } from './evidence-storage.js';
import { ReviewsRequestGuard } from './reviews-request.guard.js';
import { ReviewsService } from './reviews.service.js';
import type { UploadedEvidenceFile } from './reviews.service.js';

@Controller()
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post('discovery/:recordId/review-evidence')
  @HttpCode(201)
  @UseGuards(SessionGuard, ReviewsRequestGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: MAX_EVIDENCE_BYTES,
        files: 1,
        fields: 5,
      },
    }),
  )
  uploadEvidence(
    @CurrentPrincipal() principal: Principal,
    @Param('recordId') recordId: string,
    @UploadedFile() file: UploadedEvidenceFile | undefined,
    @Req() req: Request,
  ) {
    const kind = (req.body as Record<string, unknown> | undefined)?.kind;
    return this.reviews.uploadEvidence(principal, recordId, kind, file);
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
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).send(file.buffer);
  }

  @Post('discovery/:recordId/reviews')
  @HttpCode(201)
  @UseGuards(SessionGuard, ReviewsRequestGuard)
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

  @Get('discovery/:recordId/reviews/:reviewId/attachments/:attachmentId')
  async getPublicAttachment(
    @Param('recordId') recordId: string,
    @Param('reviewId', ParseUUIDPipe) reviewId: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Res() res: Response,
  ) {
    const file = await this.reviews.getPublicAttachment(recordId, reviewId, attachmentId);
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.status(200).send(file.buffer);
  }
}
