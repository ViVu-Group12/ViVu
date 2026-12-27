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
import { inflateSync } from 'node:zlib';
import { ROOT } from '../config.js';

export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const MAX_EVIDENCE_PER_REVIEW = 5;
export const MAX_IMAGE_DIMENSION = 16384;
export const MAX_DECODED_PIXELS = 64 * 1024 * 1024; // 64 MP safety bound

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

// Precompute IEEE 802.3 CRC-32 lookup table for PNG chunk integrity checks.
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(typeAndData: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < typeAndData.length; i++) {
    crc = CRC32_TABLE[(crc ^ typeAndData[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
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

const ADAM7_X_ORIGIN = [0, 4, 0, 2, 0, 1, 0];
const ADAM7_X_STEP = [8, 8, 4, 4, 2, 2, 1];
const ADAM7_Y_ORIGIN = [0, 0, 4, 0, 2, 0, 1];
const ADAM7_Y_STEP = [8, 8, 8, 4, 4, 2, 2];

function verifyPngScanlines(
  raw: Buffer,
  width: number,
  height: number,
  bitsPerPixel: number,
  interlace: number,
): void {
  if (interlace === 0) {
    const rowDataBytes = Math.ceil((width * bitsPerPixel) / 8);
    const stride = 1 + rowDataBytes;
    const expected = height * stride;
    if (raw.length !== expected) {
      corruptFile('The uploaded PNG pixel stream length does not match its dimensions.');
    }
    for (let y = 0; y < height; y++) {
      const filterType = raw[y * stride];
      if (filterType > 4) {
        corruptFile('The uploaded PNG contains an invalid scanline filter byte.');
      }
    }
    return;
  }

  let offset = 0;
  for (let pass = 0; pass < 7; pass++) {
    const passWidth = Math.ceil((width - ADAM7_X_ORIGIN[pass]) / ADAM7_X_STEP[pass]);
    const passHeight = Math.ceil((height - ADAM7_Y_ORIGIN[pass]) / ADAM7_Y_STEP[pass]);
    if (passWidth <= 0 || passHeight <= 0) continue;
    const rowDataBytes = Math.ceil((passWidth * bitsPerPixel) / 8);
    const stride = 1 + rowDataBytes;
    for (let y = 0; y < passHeight; y++) {
      if (offset >= raw.length || raw[offset] > 4) {
        corruptFile('The uploaded interlaced PNG contains invalid scanline data.');
      }
      offset += stride;
    }
  }
  if (offset !== raw.length) {
    corruptFile('The uploaded interlaced PNG pixel stream length is invalid.');
  }
}

function decodeAndValidatePng(buffer: Buffer): void {
  if (buffer.length < 33) {
    corruptFile('The uploaded PNG file is truncated.');
  }

  let offset = 8;
  let sawIhdr = false;
  let sawPlte = false;
  let sawIdat = false;
  let endedIdat = false;
  let sawIend = false;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let interlace = 0;
  let bitsPerPixel = 0;
  const idatChunks: Buffer[] = [];

  while (offset < buffer.length) {
    if (sawIend || offset + 12 > buffer.length) {
      corruptFile('The uploaded PNG file has malformed chunk framing.');
    }
    const length = buffer.readUInt32BE(offset);
    if (length > 0x7fffffff || offset + 12 + length > buffer.length) {
      corruptFile('The uploaded PNG chunk exceeds file bounds.');
    }
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    if (!/^[A-Za-z]{4}$/.test(type)) {
      corruptFile('The uploaded PNG contains an invalid chunk identifier.');
    }
    const typeAndData = buffer.subarray(offset + 4, offset + 8 + length);
    const expectedCrc = buffer.readUInt32BE(offset + 8 + length);
    if (crc32(typeAndData) !== expectedCrc) {
      corruptFile('The uploaded PNG failed chunk CRC verification.');
    }
    const data = buffer.subarray(offset + 8, offset + 8 + length);

    if (!sawIhdr) {
      if (type !== 'IHDR' || length !== 13) {
        corruptFile('The uploaded PNG is missing a valid IHDR header.');
      }
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      const bitDepth = data[8];
      colorType = data[9];
      const compression = data[10];
      const filter = data[11];
      interlace = data[12];
      const channels = pngChannelsForColorType(colorType, bitDepth);
      if (
        width < 1 ||
        height < 1 ||
        width > MAX_IMAGE_DIMENSION ||
        height > MAX_IMAGE_DIMENSION ||
        width * height > MAX_DECODED_PIXELS ||
        channels === null ||
        compression !== 0 ||
        filter !== 0 ||
        (interlace !== 0 && interlace !== 1)
      ) {
        corruptFile('The uploaded PNG header contains invalid image parameters.');
      }
      bitsPerPixel = channels * bitDepth;
      sawIhdr = true;
    } else if (type === 'IHDR') {
      corruptFile('The uploaded PNG contains duplicate IHDR headers.');
    } else if (type === 'PLTE') {
      if (sawIdat || length < 3 || length > 768 || length % 3 !== 0) {
        corruptFile('The uploaded PNG contains an invalid PLTE palette chunk.');
      }
      sawPlte = true;
    } else if (type === 'IDAT') {
      if (endedIdat) {
        corruptFile('The uploaded PNG contains non-contiguous IDAT chunks.');
      }
      if (colorType === 3 && !sawPlte) {
        corruptFile('The uploaded indexed PNG is missing a required PLTE palette.');
      }
      sawIdat = true;
      if (length > 0) idatChunks.push(data);
    } else {
      if (sawIdat) endedIdat = true;
      if (type === 'IEND') {
        if (length !== 0) {
          corruptFile('The uploaded PNG IEND chunk must be empty.');
        }
        sawIend = true;
      }
    }

    offset += 12 + length;
  }

  if (!sawIhdr || !sawIdat || !sawIend || idatChunks.length === 0) {
    corruptFile('The uploaded PNG is missing compressed image data.');
  }

  const maxRawBytes = height * (1 + Math.ceil((width * bitsPerPixel) / 8)) + height * 8 + 1024;
  let decompressed: Buffer;
  try {
    decompressed = inflateSync(Buffer.concat(idatChunks), {
      maxOutputLength: maxRawBytes,
    });
  } catch {
    corruptFile('The uploaded PNG compressed pixel stream could not be decoded.');
  }

  verifyPngScanlines(decompressed, width, height, bitsPerPixel, interlace);
}

type HuffmanTable = {
  maxCode: Int32Array;
  valPtr: Int32Array;
  values: Uint8Array;
};

function buildHuffmanTable(counts: Uint8Array, values: Uint8Array, isDc: boolean): HuffmanTable {
  const maxCode = new Int32Array(17).fill(-1);
  const valPtr = new Int32Array(17);
  let code = 0;
  let valueIndex = 0;

  for (let bits = 1; bits <= 16; bits++) {
    const count = counts[bits - 1];
    if (count > 0) {
      valPtr[bits] = valueIndex;
      for (let i = 0; i < count; i++) {
        const sym = values[valueIndex];
        if (isDc && sym > 15) {
          corruptFile('The uploaded JPEG contains an invalid DC Huffman category.');
        }
        valueIndex++;
        code++;
      }
      if (code > 1 << bits) {
        corruptFile('The uploaded JPEG contains an oversubscribed Huffman table.');
      }
      maxCode[bits] = code - 1;
    }
    code <<= 1;
  }

  return { maxCode, valPtr, values };
}

class JpegEntropyReader {
  private pos: number;
  private bitBuf = 0;
  private bitCount = 0;
  private markerReached: number | null = null;

  constructor(
    private readonly buf: Buffer,
    startOffset: number,
  ) {
    this.pos = startOffset;
  }

  get nextMarkerOffset(): number {
    return this.markerReached !== null ? this.pos - 2 : this.pos;
  }

  get encounteredMarker(): number | null {
    return this.markerReached;
  }

  resetBitBuffer(): void {
    this.bitBuf = 0;
    this.bitCount = 0;
  }

  expectRestartMarker(expectedRstIndex: number): void {
    this.resetBitBuffer();
    if (this.markerReached !== null) {
      const m = this.markerReached;
      this.markerReached = null;
      if (m !== 0xd0 + expectedRstIndex) {
        corruptFile('The uploaded JPEG scan has an unexpected marker instead of a restart marker.');
      }
      return;
    }
    while (this.pos < this.buf.length && this.buf[this.pos] === 0xff) {
      this.pos++;
    }
    if (this.pos >= this.buf.length) {
      corruptFile('The uploaded JPEG scan ended unexpectedly before a restart marker.');
    }
    const marker = this.buf[this.pos++];
    if (marker !== 0xd0 + expectedRstIndex) {
      corruptFile('The uploaded JPEG scan is missing an expected restart marker.');
    }
  }

  private nextEntropyByte(): number {
    if (this.markerReached !== null) {
      corruptFile('The uploaded JPEG entropy bitstream ended prematurely.');
    }
    if (this.pos >= this.buf.length) {
      corruptFile('The uploaded JPEG scan is truncated before EOI.');
    }
    const b = this.buf[this.pos++];
    if (b !== 0xff) return b;

    if (this.pos >= this.buf.length) {
      corruptFile('The uploaded JPEG scan ends with an incomplete marker.');
    }
    let next = this.buf[this.pos++];
    while (next === 0xff) {
      if (this.pos >= this.buf.length) {
        corruptFile('The uploaded JPEG scan ends with trailing 0xFF bytes.');
      }
      next = this.buf[this.pos++];
    }
    if (next === 0x00) {
      return 0xff; // Byte-stuffed 0xFF literal
    }
    this.markerReached = next;
    corruptFile('The uploaded JPEG entropy scan is truncated before completing image blocks.');
  }

  readBits(n: number): number {
    while (this.bitCount < n) {
      this.bitBuf = (this.bitBuf << 8) | this.nextEntropyByte();
      this.bitCount += 8;
    }
    this.bitCount -= n;
    return (this.bitBuf >>> this.bitCount) & ((1 << n) - 1);
  }

  decodeSymbol(table: HuffmanTable): number {
    let code = 0;
    for (let bits = 1; bits <= 16; bits++) {
      code = (code << 1) | this.readBits(1);
      const max = table.maxCode[bits];
      if (max >= 0 && code <= max) {
        const idx = table.valPtr[bits] + (code - (max - (this.countAt(table, bits) - 1)));
        return table.values[idx];
      }
    }
    corruptFile('The uploaded JPEG scan contains an invalid Huffman code.');
  }

  private countAt(table: HuffmanTable, bits: number): number {
    // Derive symbol count for bit length from valPtr/values bounds
    let nextPtr = table.values.length;
    for (let b = bits + 1; b <= 16; b++) {
      if (table.maxCode[b] >= 0) {
        nextPtr = table.valPtr[b];
        break;
      }
    }
    return nextPtr - table.valPtr[bits];
  }

  advanceToNextMarker(): { marker: number; markerOffset: number } {
    if (this.markerReached !== null) {
      const m = this.markerReached;
      const off = this.pos - 2;
      this.markerReached = null;
      return { marker: m, markerOffset: off };
    }
    while (this.pos < this.buf.length) {
      const b = this.buf[this.pos++];
      if (b !== 0xff) continue;
      const markerStart = this.pos - 1;
      if (this.pos >= this.buf.length) {
        corruptFile('The uploaded JPEG ends with an incomplete marker.');
      }
      let next = this.buf[this.pos++];
      while (next === 0xff) {
        if (this.pos >= this.buf.length) {
          corruptFile('The uploaded JPEG ends with trailing 0xFF bytes.');
        }
        next = this.buf[this.pos++];
      }
      if (next === 0x00) continue; // Stuffed literal 0xFF
      if (next >= 0xd0 && next <= 0xd7) continue; // Restart marker inside progressive scan
      return { marker: next, markerOffset: markerStart };
    }
    corruptFile('The uploaded JPEG is missing an EOI marker.');
  }
}

type JpegComponent = {
  id: number;
  h: number;
  v: number;
  qId: number;
};

function decodeAndValidateJpeg(buffer: Buffer): void {
  if (buffer.length < 20 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    corruptFile('The uploaded JPEG is missing a valid SOI header.');
  }

  const quantTables = new Set<number>();
  const dcTables = new Map<number, HuffmanTable>();
  const acTables = new Map<number, HuffmanTable>();
  let sofMarker: number | null = null;
  let width = 0;
  let height = 0;
  let maxH = 1;
  let maxV = 1;
  const components = new Map<number, JpegComponent>();
  let restartInterval = 0;
  let decodedScans = 0;
  let sawEoi = false;

  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      corruptFile('The uploaded JPEG has invalid data between marker segments.');
    }
    while (offset < buffer.length && buffer[offset] === 0xff) {
      offset++;
    }
    if (offset >= buffer.length) {
      corruptFile('The uploaded JPEG ends abruptly in a marker header.');
    }
    const marker = buffer[offset++];

    if (marker === 0xd9) {
      // EOI
      sawEoi = true;
      break;
    }
    if (marker === 0xd8 || marker === 0x00) {
      corruptFile('The uploaded JPEG contains an invalid marker inside the stream.');
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      continue; // Standalone TEM / RST markers have no length payload
    }

    if (offset + 2 > buffer.length) {
      corruptFile('The uploaded JPEG segment length is truncated.');
    }
    const segLen = buffer.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > buffer.length) {
      corruptFile('The uploaded JPEG segment length exceeds file bounds.');
    }
    const segData = buffer.subarray(offset + 2, offset + segLen);
    offset += segLen;

    if (marker === 0xdb) {
      // DQT
      let p = 0;
      if (segData.length === 0) corruptFile('Empty DQT segment in JPEG.');
      while (p < segData.length) {
        const pqTq = segData[p++];
        const precision = pqTq >>> 4;
        const tableId = pqTq & 0x0f;
        const tableBytes = precision === 0 ? 64 : precision === 1 ? 128 : -1;
        if (tableBytes < 0 || tableId > 3 || p + tableBytes > segData.length) {
          corruptFile('The uploaded JPEG contains a malformed quantization table.');
        }
        quantTables.add(tableId);
        p += tableBytes;
      }
    } else if (marker === 0xc4) {
      // DHT
      let p = 0;
      if (segData.length === 0) corruptFile('Empty DHT segment in JPEG.');
      while (p < segData.length) {
        if (p + 17 > segData.length) {
          corruptFile('The uploaded JPEG contains a truncated Huffman table.');
        }
        const tcTh = segData[p++];
        const tableClass = tcTh >>> 4;
        const tableId = tcTh & 0x0f;
        if ((tableClass !== 0 && tableClass !== 1) || tableId > 3) {
          corruptFile('The uploaded JPEG Huffman table header is invalid.');
        }
        const counts = segData.subarray(p, p + 16);
        p += 16;
        let totalSymbols = 0;
        for (let i = 0; i < 16; i++) totalSymbols += counts[i];
        const maxSymbols = tableClass === 0 ? 16 : 256;
        if (totalSymbols > maxSymbols || p + totalSymbols > segData.length) {
          corruptFile('The uploaded JPEG Huffman symbol list is invalid.');
        }
        const values = Uint8Array.from(segData.subarray(p, p + totalSymbols));
        p += totalSymbols;
        const table = buildHuffmanTable(counts, values, tableClass === 0);
        if (tableClass === 0) dcTables.set(tableId, table);
        else acTables.set(tableId, table);
      }
    } else if (marker === 0xdd) {
      // DRI
      if (segData.length !== 2) {
        corruptFile('The uploaded JPEG DRI segment is malformed.');
      }
      restartInterval = segData.readUInt16BE(0);
    } else if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc
    ) {
      // SOFn
      if (sofMarker !== null) {
        corruptFile('The uploaded JPEG contains multiple frame headers.');
      }
      if (marker !== 0xc0 && marker !== 0xc1 && marker !== 0xc2) {
        throw new UnsupportedMediaTypeException({
          code: 'UNSUPPORTED_EVIDENCE_FORMAT',
          message: 'Only standard baseline or progressive JPEG images are supported.',
        });
      }
      if (segData.length < 6) {
        corruptFile('The uploaded JPEG SOF header is truncated.');
      }
      const precision = segData[0];
      height = segData.readUInt16BE(1);
      width = segData.readUInt16BE(3);
      const numComponents = segData[5];
      if (
        (precision !== 8 && precision !== 12) ||
        width < 1 ||
        height < 1 ||
        width > MAX_IMAGE_DIMENSION ||
        height > MAX_IMAGE_DIMENSION ||
        width * height > MAX_DECODED_PIXELS ||
        ![1, 3, 4].includes(numComponents) ||
        segData.length !== 6 + numComponents * 3
      ) {
        corruptFile('The uploaded JPEG frame dimensions or components are invalid.');
      }
      maxH = 1;
      maxV = 1;
      for (let i = 0; i < numComponents; i++) {
        const compId = segData[6 + i * 3];
        const hv = segData[7 + i * 3];
        const h = hv >>> 4;
        const v = hv & 0x0f;
        const qId = segData[8 + i * 3];
        if (components.has(compId) || h < 1 || h > 4 || v < 1 || v > 4 || qId > 3) {
          corruptFile('The uploaded JPEG component sampling parameters are invalid.');
        }
        if (h > maxH) maxH = h;
        if (v > maxV) maxV = v;
        components.set(compId, { id: compId, h, v, qId });
      }
      sofMarker = marker;
    } else if (marker === 0xda) {
      // SOS
      if (sofMarker === null || components.size === 0) {
        corruptFile('The uploaded JPEG has a scan before a valid frame header.');
      }
      for (const comp of components.values()) {
        if (!quantTables.has(comp.qId)) {
          corruptFile('The uploaded JPEG references an undefined quantization table.');
        }
      }
      if (segData.length < 4) {
        corruptFile('The uploaded JPEG SOS header is truncated.');
      }
      const ns = segData[0];
      if (ns < 1 || ns > components.size || segData.length !== 1 + ns * 2 + 3) {
        corruptFile('The uploaded JPEG SOS component count is invalid.');
      }
      const scanComponents: Array<{ comp: JpegComponent; dcId: number; acId: number }> = [];
      const seenInScan = new Set<number>();
      for (let i = 0; i < ns; i++) {
        const compId = segData[1 + i * 2];
        const tdTa = segData[2 + i * 2];
        const dcId = tdTa >>> 4;
        const acId = tdTa & 0x0f;
        const comp = components.get(compId);
        if (!comp || seenInScan.has(compId) || dcId > 3 || acId > 3) {
          corruptFile('The uploaded JPEG SOS references an invalid component.');
        }
        seenInScan.add(compId);
        scanComponents.push({ comp, dcId, acId });
      }

      const ss = segData[1 + ns * 2];
      const se = segData[2 + ns * 2];
      const ahAl = segData[3 + ns * 2];
      const ah = ahAl >>> 4;
      const al = ahAl & 0x0f;

      const reader = new JpegEntropyReader(buffer, offset);

      if (sofMarker === 0xc0 || sofMarker === 0xc1) {
        if (ss !== 0 || se !== 63 || ah !== 0 || al !== 0) {
          corruptFile('The uploaded sequential JPEG has invalid spectral selection parameters.');
        }
        for (const sc of scanComponents) {
          if (!dcTables.has(sc.dcId) || !acTables.has(sc.acId)) {
            corruptFile('The uploaded JPEG scan references an undefined Huffman table.');
          }
        }

        const mcuCols =
          ns === 1
            ? Math.ceil((width * scanComponents[0].comp.h) / (8 * maxH))
            : Math.ceil(width / (8 * maxH));
        const mcuRows =
          ns === 1
            ? Math.ceil((height * scanComponents[0].comp.v) / (8 * maxV))
            : Math.ceil(height / (8 * maxV));
        const totalMcus = mcuCols * mcuRows;

        let rstIndex = 0;
        for (let mcu = 0; mcu < totalMcus; mcu++) {
          if (restartInterval > 0 && mcu > 0 && mcu % restartInterval === 0) {
            reader.expectRestartMarker(rstIndex);
            rstIndex = (rstIndex + 1) & 7;
          }
          for (const sc of scanComponents) {
            const dcTable = dcTables.get(sc.dcId)!;
            const acTable = acTables.get(sc.acId)!;
            const blocks = ns === 1 ? 1 : sc.comp.h * sc.comp.v;
            for (let b = 0; b < blocks; b++) {
              const dcCategory = reader.decodeSymbol(dcTable);
              if (dcCategory > 0) {
                reader.readBits(dcCategory);
              }
              let k = 1;
              while (k < 64) {
                const rs = reader.decodeSymbol(acTable);
                if (rs === 0x00) {
                  break; // EOB
                }
                const run = rs >>> 4;
                const size = rs & 0x0f;
                if (size === 0 && run !== 15) {
                  corruptFile('The uploaded JPEG scan contains an invalid AC run-length code.');
                }
                k += run;
                if (k >= 64) {
                  corruptFile('The uploaded JPEG scan exceeds 64 coefficients in an 8x8 block.');
                }
                if (size > 0) {
                  reader.readBits(size);
                }
                k++;
              }
            }
          }
        }

        const next = reader.advanceToNextMarker();
        offset = next.markerOffset;
        decodedScans++;
      } else {
        // Progressive JPEG (SOF2): validate spectral parameters, Huffman table references, and byte-stuffed scan data
        if (ss > se || se > 63 || (ss === 0 && se !== 0) || ah > 13 || al > 13) {
          corruptFile('The uploaded progressive JPEG has invalid spectral selection bounds.');
        }
        if (ss > 0 && ns !== 1) {
          corruptFile('The uploaded progressive JPEG AC scan must contain a single component.');
        }
        for (const sc of scanComponents) {
          if (ss === 0 && !dcTables.has(sc.dcId)) {
            corruptFile(
              'The uploaded progressive JPEG DC scan references a missing Huffman table.',
            );
          }
          if (ss > 0 && !acTables.has(sc.acId)) {
            corruptFile(
              'The uploaded progressive JPEG AC scan references a missing Huffman table.',
            );
          }
        }
        const scanStart = offset;
        const next = reader.advanceToNextMarker();
        if (next.markerOffset <= scanStart) {
          corruptFile('The uploaded progressive JPEG scan contains no entropy data.');
        }
        offset = next.markerOffset;
        decodedScans++;
      }
    }
  }

  if (sofMarker === null || decodedScans === 0 || !sawEoi) {
    corruptFile('The uploaded JPEG is incomplete and contains no readable image scan.');
  }
}

function decodeVp8Chunk(chunk: Buffer): { width: number; height: number } {
  if (chunk.length < 11) {
    corruptFile('The uploaded WebP VP8 frame is truncated.');
  }
  const frameTag = chunk[0] | (chunk[1] << 8) | (chunk[2] << 16);
  const isKeyframe = (frameTag & 1) === 0;
  const firstPartSize = frameTag >>> 5;
  if (
    !isKeyframe ||
    chunk[3] !== 0x9d ||
    chunk[4] !== 0x01 ||
    chunk[5] !== 0x2a ||
    firstPartSize < 2 ||
    10 + firstPartSize > chunk.length
  ) {
    corruptFile('The uploaded WebP VP8 keyframe header or partition size is invalid.');
  }
  const width = chunk.readUInt16LE(6) & 0x3fff;
  const height = chunk.readUInt16LE(8) & 0x3fff;
  if (
    width < 1 ||
    height < 1 ||
    width > MAX_IMAGE_DIMENSION ||
    height > MAX_IMAGE_DIMENSION ||
    width * height > MAX_DECODED_PIXELS
  ) {
    corruptFile('The uploaded WebP VP8 dimensions are invalid.');
  }
  return { width, height };
}

function decodeVp8LChunk(chunk: Buffer): { width: number; height: number } {
  if (chunk.length < 6 || chunk[0] !== 0x2f) {
    corruptFile('The uploaded WebP VP8L lossless header is invalid.');
  }
  const b1 = chunk[1];
  const b2 = chunk[2];
  const b3 = chunk[3];
  const b4 = chunk[4];
  const width = 1 + (((b2 & 0x3f) << 8) | b1);
  const height = 1 + (((b4 & 0x0f) << 10) | (b3 << 2) | (b2 >>> 6));
  const version = (b4 >>> 5) & 0x07;
  if (
    version !== 0 ||
    width < 1 ||
    height < 1 ||
    width > MAX_IMAGE_DIMENSION ||
    height > MAX_IMAGE_DIMENSION ||
    width * height > MAX_DECODED_PIXELS
  ) {
    corruptFile('The uploaded WebP VP8L image header parameters are invalid.');
  }
  // Verify non-zero trailing bitstream data beyond the 5-byte VP8L header
  let nonZeroPayload = false;
  for (let i = 5; i < chunk.length; i++) {
    if (chunk[i] !== 0) {
      nonZeroPayload = true;
      break;
    }
  }
  if (!nonZeroPayload) {
    corruptFile('The uploaded WebP VP8L stream contains no encoded pixel bitstream.');
  }
  return { width, height };
}

function decodeAndValidateWebp(buffer: Buffer): void {
  if (buffer.length < 20) {
    corruptFile('The uploaded WebP container is truncated.');
  }
  const riffSize = buffer.readUInt32LE(4);
  if (riffSize + 8 !== buffer.length) {
    corruptFile('The uploaded WebP RIFF container size does not match file length.');
  }

  let offset = 12;
  let canvasWidth: number | null = null;
  let canvasHeight: number | null = null;
  let sawImageFrame = false;

  while (offset < buffer.length) {
    if (offset + 8 > buffer.length) {
      corruptFile('The uploaded WebP contains a truncated RIFF subchunk header.');
    }
    const fourCc = buffer.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const paddedSize = chunkSize + (chunkSize & 1);
    if (offset + 8 + chunkSize > buffer.length || offset + 8 + paddedSize > buffer.length) {
      corruptFile('The uploaded WebP subchunk exceeds container bounds.');
    }
    const chunkData = buffer.subarray(offset + 8, offset + 8 + chunkSize);

    if (fourCc === 'VP8X') {
      if (offset !== 12 || chunkSize !== 10) {
        corruptFile('The uploaded WebP VP8X extended header is malformed.');
      }
      canvasWidth = 1 + (chunkData[4] | (chunkData[5] << 8) | (chunkData[6] << 16));
      canvasHeight = 1 + (chunkData[7] | (chunkData[8] << 8) | (chunkData[9] << 16));
      if (
        canvasWidth < 1 ||
        canvasHeight < 1 ||
        canvasWidth > MAX_IMAGE_DIMENSION ||
        canvasHeight > MAX_IMAGE_DIMENSION ||
        canvasWidth * canvasHeight > MAX_DECODED_PIXELS
      ) {
        corruptFile('The uploaded WebP VP8X canvas dimensions are invalid.');
      }
    } else if (fourCc === 'VP8 ') {
      const dims = decodeVp8Chunk(chunkData);
      if (
        canvasWidth !== null &&
        canvasHeight !== null &&
        (dims.width > canvasWidth || dims.height > canvasHeight)
      ) {
        corruptFile('The uploaded WebP VP8 frame exceeds its VP8X canvas.');
      }
      sawImageFrame = true;
    } else if (fourCc === 'VP8L') {
      const dims = decodeVp8LChunk(chunkData);
      if (
        canvasWidth !== null &&
        canvasHeight !== null &&
        (dims.width > canvasWidth || dims.height > canvasHeight)
      ) {
        corruptFile('The uploaded WebP VP8L frame exceeds its VP8X canvas.');
      }
      sawImageFrame = true;
    }

    offset += 8 + paddedSize;
  }

  if (!sawImageFrame) {
    corruptFile('The uploaded WebP file contains no readable image frame.');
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

export function detectAndValidateEvidenceFile(
  buffer: Buffer,
  kind: EvidenceKind = 'PHOTO',
): DetectedEvidenceFormat {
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
    decodeAndValidateJpeg(buffer);
    return { format: 'image/jpeg', extension: 'jpg' };
  }

  if (buffer.length >= PNG_SIGNATURE.length && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    decodeAndValidatePng(buffer);
    return { format: 'image/png', extension: 'png' };
  }

  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).equals(RIFF_HEADER) &&
    buffer.subarray(8, 12).equals(WEBP_HEADER)
  ) {
    decodeAndValidateWebp(buffer);
    return { format: 'image/webp', extension: 'webp' };
  }

  if (buffer.length >= PDF_HEADER.length && buffer.subarray(0, 5).equals(PDF_HEADER)) {
    if (kind !== 'RECEIPT') {
      throw new UnsupportedMediaTypeException({
        code: 'UNSUPPORTED_EVIDENCE_FORMAT',
        message: 'PDF files are only supported for RECEIPT evidence uploads.',
      });
    }
    validatePdfReceipt(buffer);
    return { format: 'application/pdf', extension: 'pdf' };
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
