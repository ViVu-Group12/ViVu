import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ROOT } from '../config.js';

export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const MAX_EVIDENCE_PER_REVIEW = 5;

export const ALLOWED_IMAGE_FORMATS = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedImageMime = (typeof ALLOWED_IMAGE_FORMATS)[number];

export type DetectedEvidenceFormat = {
  format: AllowedImageMime;
  extension: 'jpg' | 'png' | 'webp';
};

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_IHDR = Buffer.from('IHDR', 'ascii');
const PNG_IEND = Buffer.from('IEND', 'ascii');
const JPEG_EOI = Buffer.from([0xff, 0xd9]);
const RIFF_HEADER = Buffer.from('RIFF', 'ascii');
const WEBP_HEADER = Buffer.from('WEBP', 'ascii');

export function isAllowedImageMime(value: unknown): value is AllowedImageMime {
  return (
    value === 'image/jpeg' ||
    value === 'image/png' ||
    value === 'image/webp'
  );
}

export function detectAndValidateEvidenceFile(buffer: Buffer): DetectedEvidenceFormat {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new BadRequestException({
      code: 'EMPTY_EVIDENCE_FILE',
      message: 'Picture file must not be empty.',
    });
  }
  if (buffer.length > MAX_EVIDENCE_BYTES) {
    throw new PayloadTooLargeException({
      code: 'EVIDENCE_TOO_LARGE',
      message: 'Picture file must be 5 MB or smaller.',
    });
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    const eoiIndex = buffer.lastIndexOf(JPEG_EOI);
    if (buffer.length < 12 || eoiIndex < 3) {
      throw new BadRequestException({
        code: 'CORRUPT_EVIDENCE_FILE',
        message: 'The uploaded JPEG picture appears to be corrupt or truncated.',
      });
    }
    return { format: 'image/jpeg', extension: 'jpg' };
  }

  if (buffer.length >= PNG_SIGNATURE.length && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    const hasIhdr = buffer.length >= 33 && buffer.subarray(12, 16).equals(PNG_IHDR);
    const hasIend = buffer.lastIndexOf(PNG_IEND) >= 20;
    if (!hasIhdr || !hasIend) {
      throw new BadRequestException({
        code: 'CORRUPT_EVIDENCE_FILE',
        message: 'The uploaded PNG picture appears to be corrupt or truncated.',
      });
    }
    return { format: 'image/png', extension: 'png' };
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).equals(RIFF_HEADER) &&
    buffer.subarray(8, 12).equals(WEBP_HEADER)
  ) {
    const chunkTag = buffer.length >= 16 ? buffer.subarray(12, 16).toString('ascii') : '';
    const declaredSize = buffer.readUInt32LE(4) + 8;
    if (
      buffer.length < 20 ||
      declaredSize > buffer.length ||
      !['VP8 ', 'VP8L', 'VP8X'].includes(chunkTag)
    ) {
      throw new BadRequestException({
        code: 'CORRUPT_EVIDENCE_FILE',
        message: 'The uploaded WebP picture appears to be corrupt or truncated.',
      });
    }
    return { format: 'image/webp', extension: 'webp' };
  }

  throw new UnsupportedMediaTypeException({
    code: 'UNSUPPORTED_EVIDENCE_FORMAT',
    message: 'Only valid picture files (JPG, PNG, or WebP) up to 5 MB are allowed.',
  });
}

const SAFE_STORAGE_REF = /^ev_[a-f0-9-]{36}\.(?:jpg|png|webp)$/;

@Injectable()
export class PrivateEvidenceStorage {
  private get baseDir(): string {
    return process.env.REVIEW_EVIDENCE_DIR
      ? resolve(process.env.REVIEW_EVIDENCE_DIR)
      : resolve(ROOT, '.private-storage', 'review-evidence');
  }

  async store(buffer: Buffer, extension: 'jpg' | 'png' | 'webp'): Promise<string> {
    await mkdir(this.baseDir, { recursive: true });
    const reference = `ev_${randomUUID()}.${extension}`;
    const fullPath = resolve(this.baseDir, reference);
    await writeFile(fullPath, buffer, { mode: 0o600 });
    return reference;
  }

  async read(reference: string): Promise<Buffer> {
    if (!SAFE_STORAGE_REF.test(reference)) {
      throw new BadRequestException({
        code: 'INVALID_STORAGE_REFERENCE',
        message: 'Invalid storage reference.',
      });
    }
    return readFile(resolve(this.baseDir, reference));
  }

  async remove(reference: string): Promise<void> {
    if (!SAFE_STORAGE_REF.test(reference)) return;
    await unlink(resolve(this.baseDir, reference)).catch(() => undefined);
  }
}
