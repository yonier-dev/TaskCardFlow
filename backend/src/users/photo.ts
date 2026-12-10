import { inflateSync } from 'node:zlib';
import { ApiError, validationError } from '../auth/auth-http.js';

export const maxPhotoBytes = 2_097_152;
const maxPhotoBase64Length = Math.ceil(maxPhotoBytes / 3) * 4;
const maxPhotoDimension = 4096;
const maxPhotoPixels = 16_777_216;
const maxInflatedBytes = 140_000_000;

type PhotoFormat = 'jpeg' | 'png' | 'webp';

interface Dimensions {
  width: number;
  height: number;
}

export function parsePhoto(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') throw validationError('photo');

  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/i.exec(
    value,
  );
  if (!match) throw validationError('photo');

  const mime = match[1].toLowerCase();
  const payload = match[2];
  if (payload.length % 4 !== 0) throw validationError('photo');
  if (payload.length > maxPhotoBase64Length)
    throw new ApiError(
      413,
      'BODY_TOO_LARGE',
      'La foto excede el límite de 2 MiB',
      'photo',
    );

  const bytes = Buffer.from(payload, 'base64');
  if (bytes.length === 0 || bytes.toString('base64') !== payload)
    throw validationError('photo');
  if (bytes.length > maxPhotoBytes)
    throw new ApiError(
      413,
      'BODY_TOO_LARGE',
      'La foto excede el límite de 2 MiB',
      'photo',
    );

  const format = detectFormat(bytes);
  const expected = mime.slice('image/'.length) as PhotoFormat;
  if (!format || format !== expected) throw validationError('photo');

  const dimensions =
    format === 'png'
      ? pngDimensions(bytes)
      : format === 'jpeg'
        ? jpegDimensions(bytes)
        : webpDimensions(bytes);

  if (
    dimensions.width < 1 ||
    dimensions.height < 1 ||
    dimensions.width > maxPhotoDimension ||
    dimensions.height > maxPhotoDimension ||
    dimensions.width * dimensions.height > maxPhotoPixels
  )
    throw validationError('photo');

  return `data:${mime};base64,${payload}`;
}

function detectFormat(bytes: Buffer): PhotoFormat | undefined {
  if (
    bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  )
    return 'png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8)
    return 'jpeg';
  if (
    bytes.length >= 12 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'webp';
}

function pngDimensions(bytes: Buffer): Dimensions {
  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  let sawHeader = false;
  let sawData = false;
  let sawEnd = false;
  const data: Buffer[] = [];
  const critical = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND']);

  while (offset < bytes.length) {
    if (offset + 12 > bytes.length) throw validationError('photo');
    const length = bytes.readUInt32BE(offset);
    if (length > bytes.length - offset - 12) throw validationError('photo');
    const typeBytes = bytes.subarray(offset + 4, offset + 8);
    const type = typeBytes.toString('ascii');
    if (!/^[A-Za-z]{4}$/.test(type)) throw validationError('photo');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    const expectedCrc = bytes.readUInt32BE(dataEnd);
    if (crc32(typeBytes, bytes.subarray(dataStart, dataEnd)) !== expectedCrc)
      throw validationError('photo');

    if (!sawHeader) {
      if (type !== 'IHDR' || length !== 13) throw validationError('photo');
      sawHeader = true;
      width = bytes.readUInt32BE(dataStart);
      height = bytes.readUInt32BE(dataStart + 4);
      bitDepth = bytes[dataStart + 8];
      colorType = bytes[dataStart + 9];
      const compression = bytes[dataStart + 10];
      const filter = bytes[dataStart + 11];
      interlace = bytes[dataStart + 12];
      if (
        !validPngHeader(
          width,
          height,
          bitDepth,
          colorType,
          compression,
          filter,
          interlace,
        )
      )
        throw validationError('photo');
    } else if (type === 'IHDR') {
      throw validationError('photo');
    } else if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') {
      // APNG is deliberately outside the accepted static formats.
      throw validationError('photo');
    } else if (type === 'IDAT') {
      if (sawEnd) throw validationError('photo');
      sawData = true;
      data.push(bytes.subarray(dataStart, dataEnd));
    } else if (type === 'IEND') {
      if (length !== 0 || !sawData) throw validationError('photo');
      sawEnd = true;
      offset = dataEnd + 4;
      if (offset !== bytes.length) throw validationError('photo');
      break;
    } else if (/^[A-Z]/.test(type) && !critical.has(type)) {
      throw validationError('photo');
    }

    offset = dataEnd + 4;
  }

  if (!sawHeader || !sawData || !sawEnd) throw validationError('photo');

  const channels =
    colorType === 0
      ? 1
      : colorType === 2
        ? 3
        : colorType === 3
          ? 1
          : colorType === 4
            ? 2
            : 4;
  const rowBytes = Math.ceil((width * channels * bitDepth) / 8);
  const expected = interlace === 0 ? height * (1 + rowBytes) : undefined;

  try {
    const inflated = inflateSync(Buffer.concat(data), {
      maxOutputLength: expected ?? maxInflatedBytes,
    });
    if (
      inflated.length === 0 ||
      (expected !== undefined && inflated.length !== expected)
    )
      throw validationError('photo');
  } catch {
    throw validationError('photo');
  }

  return { width, height };
}

function validPngHeader(
  width: number,
  height: number,
  bitDepth: number,
  colorType: number,
  compression: number,
  filter: number,
  interlace: number,
): boolean {
  if (
    width < 1 ||
    height < 1 ||
    compression !== 0 ||
    filter !== 0 ||
    (interlace !== 0 && interlace !== 1)
  )
    return false;
  const depths: Record<number, readonly number[]> = {
    0: [1, 2, 4, 8, 16],
    2: [8, 16],
    3: [1, 2, 4, 8],
    4: [8, 16],
    6: [8, 16],
  };
  return depths[colorType]?.includes(bitDepth) ?? false;
}

const sofMarkers = new Set([
  0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf,
]);

function jpegDimensions(bytes: Buffer): Dimensions {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8)
    throw validationError('photo');

  let offset = 2;
  let width = 0;
  let height = 0;
  let sawFrame = false;
  let sawScan = false;

  while (offset < bytes.length) {
    if (bytes[offset] !== 0xff) throw validationError('photo');
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) throw validationError('photo');
    const marker = bytes[offset++];

    if (marker === 0xd9) {
      if (!sawFrame || !sawScan || offset !== bytes.length)
        throw validationError('photo');
      return { width, height };
    }
    if (marker === 0x00 || marker === 0xd8) throw validationError('photo');
    if (marker >= 0xd0 && marker <= 0xd7) throw validationError('photo');
    if (marker === 0x01) continue;
    if (offset + 2 > bytes.length) throw validationError('photo');

    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length)
      throw validationError('photo');
    const segmentStart = offset + 2;
    const segmentEnd = offset + length;

    if (sofMarkers.has(marker)) {
      if (sawFrame || length < 8) throw validationError('photo');
      const precision = bytes[segmentStart];
      height = bytes.readUInt16BE(segmentStart + 1);
      width = bytes.readUInt16BE(segmentStart + 3);
      const components = bytes[segmentStart + 5];
      if (
        (precision !== 8 && precision !== 12) ||
        width === 0 ||
        height === 0 ||
        components < 1 ||
        components > 4
      )
        throw validationError('photo');
      sawFrame = true;
    }

    if (marker === 0xda) {
      if (!sawFrame || length < 6) throw validationError('photo');
      sawScan = true;
      offset = segmentEnd;
      let nextMarker = false;
      while (offset < bytes.length) {
        if (bytes[offset] !== 0xff) {
          offset++;
          continue;
        }
        let position = offset + 1;
        while (position < bytes.length && bytes[position] === 0xff) position++;
        if (position >= bytes.length) break;
        const next = bytes[position];
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
          offset = position + 1;
          continue;
        }
        nextMarker = true;
        break;
      }
      if (!nextMarker) throw validationError('photo');
      continue;
    }

    offset = segmentEnd;
  }

  throw validationError('photo');
}

function webpDimensions(bytes: Buffer): Dimensions {
  if (
    bytes.length < 20 ||
    bytes.readUInt32LE(4) + 8 !== bytes.length ||
    bytes.toString('ascii', 8, 12) !== 'WEBP'
  )
    throw validationError('photo');

  let offset = 12;
  let width = 0;
  let height = 0;
  let imageChunks = 0;
  let extended = false;

  while (offset < bytes.length) {
    if (offset + 8 > bytes.length) throw validationError('photo');
    const type = bytes.toString('ascii', offset, offset + 4);
    if (!/^[A-Za-z0-9 ]{4}$/.test(type)) throw validationError('photo');
    const size = bytes.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + size;
    if (dataEnd > bytes.length) throw validationError('photo');
    const paddedEnd = dataEnd + (size & 1);
    if (paddedEnd > bytes.length) throw validationError('photo');

    if (type === 'ANIM' || type === 'ANMF') throw validationError('photo');

    if (type === 'VP8X') {
      if (extended || size < 10) throw validationError('photo');
      extended = true;
      const flags = bytes[dataStart];
      if ((flags & 0x02) !== 0) throw validationError('photo');
      width = bytes.readUIntLE(dataStart + 4, 3) + 1;
      height = bytes.readUIntLE(dataStart + 7, 3) + 1;
    } else if (type === 'VP8 ') {
      imageChunks++;
      if (size < 10) throw validationError('photo');
      if (
        bytes[dataStart + 3] !== 0x9d ||
        bytes[dataStart + 4] !== 0x01 ||
        bytes[dataStart + 5] !== 0x2a
      )
        throw validationError('photo');
      width = bytes.readUInt16LE(dataStart + 6) & 0x3fff;
      height = bytes.readUInt16LE(dataStart + 8) & 0x3fff;
    } else if (type === 'VP8L') {
      imageChunks++;
      if (size < 5 || bytes[dataStart] !== 0x2f)
        throw validationError('photo');
      const bits = bytes.readUInt32LE(dataStart + 1);
      width = (bits & 0x3fff) + 1;
      height = ((bits >>> 14) & 0x3fff) + 1;
    }

    offset = paddedEnd;
  }

  if (imageChunks !== 1 || width < 1 || height < 1)
    throw validationError('photo');
  return { width, height };
}

const crcTable = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++)
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(first: Buffer, second: Buffer): number {
  let value = 0xffffffff;
  for (const part of [first, second]) {
    for (const byte of part) {
      value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
    }
  }
  return (value ^ 0xffffffff) >>> 0;
}
