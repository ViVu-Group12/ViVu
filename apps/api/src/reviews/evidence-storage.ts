import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { ROOT } from '../config.js';

export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const MAX_EVIDENCE_PER_REVIEW = 5;
export const MAX_IMAGE_DIMENSION = 4096;
export const MAX_DECODED_PIXELS = 16 * 1024 * 1024;
const MAX_PNG_RAW_BYTES = 32 * 1024 * 1024;

export type EvidenceKind = 'RECEIPT' | 'PHOTO';

export type AllowedEvidenceMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';

export type DetectedEvidenceFormat = {
  format: AllowedEvidenceMime;
  extension: 'jpg' | 'png' | 'webp' | 'pdf';
};

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const RIFF_HEADER = Buffer.from('RIFF', 'ascii');
const WEBP_HEADER = Buffer.from('WEBP', 'ascii');
const PDF_HEADER = Buffer.from('%PDF-', 'ascii');

function corruptFile(detail: string): never {
  throw new BadRequestException({
    code: 'CORRUPT_EVIDENCE_FILE',
    message: detail,
  });
}

function pngChannelsForColorType(colorType: number, bitDepth: number): number | null {
  switch (colorType) {
    case 0: // Grayscale
      return [1, 2, 4, 8, 16].includes(bitDepth) ? 1 : null;
    case 2: // Truecolor RGB
      return [8, 16].includes(bitDepth) ? 3 : null;
    case 3: // Indexed-color
      return [1, 2, 4, 8].includes(bitDepth) ? 1 : null;
    case 4: // Grayscale + Alpha
      return [8, 16].includes(bitDepth) ? 2 : null;
    case 6: // Truecolor RGBA
      return [8, 16].includes(bitDepth) ? 4 : null;
    default:
      return null;
  }
}

function checkPngSize(buffer: Buffer) {
  if (buffer.length < 33 || buffer.toString('latin1', 12, 16) !== 'IHDR')
    corruptFile('Incomplete PNG header.');
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const depth = buffer[24];
  const channels = pngChannelsForColorType(buffer[25], depth);
  // Each Adam7 pass may add one filter byte and one partial byte per row.
  const overhead = buffer[28] === 0 ? 1 : 14;
  if (
    !channels ||
    width > MAX_IMAGE_DIMENSION ||
    height > MAX_IMAGE_DIMENSION ||
    (Math.ceil((width * channels * depth) / 8) + overhead) * height > MAX_PNG_RAW_BYTES
  )
    corruptFile('PNG exceeds the decoded image limits.');
}

async function decodeImage(buffer: Buffer, format: 'jpeg' | 'png' | 'webp') {
  try {
    const image = sharp(buffer, { limitInputPixels: MAX_DECODED_PIXELS, failOn: 'warning' });
    const metadata = await image.metadata();
    if (
      metadata.format !== format ||
      metadata.width > MAX_IMAGE_DIMENSION ||
      metadata.height > MAX_IMAGE_DIMENSION ||
      (metadata.pages ?? 1) > 1
    )
      corruptFile('Invalid image dimensions or format.');
    // Apply orientation before re-encoding. Sharp drops source metadata by default.
    return await image.autoOrient().toFormat(format).toBuffer();
  } catch {
    corruptFile('Image is incomplete or could not be decoded.');
  }
}

function validatePdfReceipt(buffer: Buffer): void {
  const headerSlice = buffer.subarray(0, 16).toString('latin1');
  if (!/^%PDF-[12]\.[0-9]/.test(headerSlice)) {
    corruptFile('The uploaded PDF receipt has an invalid version header.');
  }
  const text = buffer.toString('latin1');
  const hasObject = /\b\d+\s+\d+\s+obj\b/.test(text) && /\bendobj\b/.test(text);
  const hasPage = /\/Type\s*\/Pages?\b/.test(text);
  const hasXref = /\bxref\b/.test(text) || /\/Type\s*\/XRef\b/.test(text);
  const tail = buffer.subarray(Math.max(0, buffer.length - 1024)).toString('latin1');
  const hasEof = tail.includes('%%EOF');

  if (!hasObject || !hasPage || !hasXref || !hasEof) {
    corruptFile('The uploaded PDF receipt appears to be corrupt or incomplete.');
  }
}

export async function detectAndValidateEvidenceFile(
  buffer: Buffer,
  kind: EvidenceKind = 'PHOTO',
): Promise<DetectedEvidenceFormat & { buffer: Buffer }> {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new BadRequestException({
      code: 'EMPTY_EVIDENCE_FILE',
      message: 'Evidence file must not be empty.',
    });
  }
  if (buffer.length > MAX_EVIDENCE_BYTES) {
    throw new PayloadTooLargeException({
      code: 'EVIDENCE_TOO_LARGE',
      message: 'Evidence file must be 5 MB or smaller.',
    });
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { buffer: await decodeImage(buffer, 'jpeg'), format: 'image/jpeg', extension: 'jpg' };
  }

  if (buffer.length >= PNG_SIGNATURE.length && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    checkPngSize(buffer);
    return { buffer: await decodeImage(buffer, 'png'), format: 'image/png', extension: 'png' };
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).equals(RIFF_HEADER) &&
    buffer.subarray(8, 12).equals(WEBP_HEADER)
  ) {
    if (buffer.readUInt32LE(4) !== buffer.length - 8) corruptFile('Invalid WebP RIFF length.');
    return { buffer: await decodeImage(buffer, 'webp'), format: 'image/webp', extension: 'webp' };
  }

  if (buffer.length >= PDF_HEADER.length && buffer.subarray(0, 5).equals(PDF_HEADER)) {
    if (kind !== 'RECEIPT') {
      throw new UnsupportedMediaTypeException({
        code: 'UNSUPPORTED_EVIDENCE_FORMAT',
        message: 'PDF files are only supported for RECEIPT evidence uploads.',
      });
    }
    validatePdfReceipt(buffer);
    return { buffer, format: 'application/pdf', extension: 'pdf' };
  }

  throw new UnsupportedMediaTypeException({
    code: 'UNSUPPORTED_EVIDENCE_FORMAT',
    message:
      kind === 'RECEIPT'
        ? 'Receipts must be valid JPG, PNG, WebP, or PDF files up to 5 MB.'
        : 'Photos must be valid JPG, PNG, or WebP images up to 5 MB.',
  });
}

const SAFE_STORAGE_REF = /^ev_[a-f0-9-]{36}\.(?:jpg|png|webp|pdf)$/;

@Injectable()
export class PrivateEvidenceStorage {
  private get baseDir(): string {
    return process.env.REVIEW_EVIDENCE_DIR
      ? resolve(process.env.REVIEW_EVIDENCE_DIR)
      : resolve(ROOT, '.private-storage', 'review-evidence');
  }

  async store(buffer: Buffer, extension: 'jpg' | 'png' | 'webp' | 'pdf'): Promise<string> {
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
        message: 'Invalid private storage reference.',
      });
    }
    try {
      return await readFile(resolve(this.baseDir, reference));
    } catch (error) {
      if ((error as NodeJS.ErrnoException)?.code === 'ENOENT') {
        throw new NotFoundException({
          code: 'EVIDENCE_NOT_FOUND',
          message: 'Evidence file not found.',
        });
      }
      throw error;
    }
  }

  async remove(reference: string): Promise<void> {
    if (!SAFE_STORAGE_REF.test(reference)) return;
    await unlink(resolve(this.baseDir, reference)).catch(() => undefined);
  }
}
