import sharp from 'sharp';
import { ApiError, validationError } from '../auth/auth-http.js';

export const maxPhotoBytes = 2_097_152;
const maxPhotoBase64Length = Math.ceil(maxPhotoBytes / 3) * 4;
const maxPhotoDimension = 4096;
const maxPhotoPixels = maxPhotoDimension ** 2;
const maxConcurrentDecodes = 2;
let activeDecodes = 0;
const pngSignature = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

function photoTooLarge(): ApiError {
  return new ApiError(
    413,
    'BODY_TOO_LARGE',
    'La foto excede el límite de 2 MiB',
    'photo',
  );
}

function requireStaticPng(bytes: Buffer): void {
  // libpng can read the first image of an APNG. Reject animation explicitly.
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = bytes.readUInt32BE(offset);
    if (length > bytes.length - offset - 12) break;
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') break;
    offset += length + 12;
    if (type === 'IEND' && length === 0 && offset === bytes.length) return;
  }
  throw validationError('photo');
}

function requirePhotoContainer(bytes: Buffer, format: string): void {
  if (format === 'png' && bytes.subarray(0, 8).equals(pngSignature)) {
    requireStaticPng(bytes);
    return;
  }
  if (
    format === 'jpeg' &&
    bytes.length >= 4 &&
    bytes.readUInt16BE(0) === 0xffd8 &&
    bytes.readUInt16BE(bytes.length - 2) === 0xffd9
  )
    return;
  if (
    format === 'webp' &&
    bytes.length >= 12 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP' &&
    bytes.readUInt32LE(4) + 8 === bytes.length
  )
    return;
  throw validationError('photo');
}

async function decodeStaticPhoto(bytes: Buffer, format: string): Promise<void> {
  if (activeDecodes >= maxConcurrentDecodes) {
    throw new ApiError(
      503,
      'SERVICE_UNAVAILABLE',
      'La validación de fotos está ocupada',
    );
  }

  activeDecodes++;
  try {
    const image = sharp(bytes, {
      failOn: 'warning',
      limitInputPixels: maxPhotoPixels,
      limitInputChannels: 4,
      sequentialRead: true,
      unlimited: false,
    });
    const { format: detected, width, height, pages } = await image.metadata();
    if (
      detected !== format ||
      !width ||
      !height ||
      width > maxPhotoDimension ||
      height > maxPhotoDimension ||
      width * height > maxPhotoPixels ||
      (pages ?? 1) !== 1
    ) {
      throw validationError('photo');
    }

    // stats visits every pixel asynchronously without returning a raster to JS.
    await image.stats();
  } catch {
    throw validationError('photo');
  } finally {
    activeDecodes--;
  }
}

export async function parsePhoto(value: unknown): Promise<string | null> {
  if (value === null) return null;
  if (typeof value !== 'string') throw validationError('photo');

  const match =
    /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/i.exec(
      value,
    );
  if (!match || match[0].length !== value.length)
    throw validationError('photo');

  const mime = match[1].toLowerCase();
  const payload = match[2];
  if (payload.length % 4 !== 0) throw validationError('photo');
  if (payload.length > maxPhotoBase64Length) throw photoTooLarge();

  const bytes = Buffer.from(payload, 'base64');
  if (!bytes.length || bytes.toString('base64') !== payload)
    throw validationError('photo');
  if (bytes.length > maxPhotoBytes) throw photoTooLarge();

  const format = mime.slice('image/'.length);
  requirePhotoContainer(bytes, format);
  await decodeStaticPhoto(bytes, format);
  return `data:${mime};base64,${payload}`;
}
