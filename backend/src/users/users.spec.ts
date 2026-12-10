import sharp from 'sharp';
import { deflateSync } from 'node:zlib';
import { parsePasswordChange, parseProfilePatch } from './users.dto.js';
import { maxPhotoBytes, parsePhoto } from './photo.js';
import { projectUser } from './user.js';

const png1x1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
function dataUrl(mime: string, bytes: Buffer): string {
  return `data:image/${mime};base64,${bytes.toString('base64')}`;
}

const png = Buffer.from(png1x1, 'base64');
const pixels = {
  create: {
    width: 16,
    height: 16,
    channels: 3 as const,
    background: '#123456',
  },
};

describe('KAN-41 validación de foto', () => {
  it('acepta JPEG, PNG y WebP estáticos y devuelve la representación canónica', async () => {
    const photos = [
      dataUrl('png', png),
      dataUrl('jpeg', await sharp(pixels).jpeg().toBuffer()),
      dataUrl('webp', await sharp(pixels).webp().toBuffer()),
    ];
    for (const photo of photos)
      await expect(parsePhoto(photo)).resolves.toBe(photo);
    await expect(parsePhoto(null)).resolves.toBeNull();
  });

  it('rechaza formatos remotos, SVG, base64 no canónico y MIME falso', async () => {
    for (const value of [
      'https://example.org/photo.png',
      'data:image/svg+xml;base64,PHN2Zy8+',
      'data:image/png;base64,' + png1x1 + '\n',
      dataUrl('jpeg', png),
      dataUrl('png', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    ])
      await expect(parsePhoto(value)).rejects.toMatchObject({ status: 400 });
  });

  it('rechaza contenido truncado e imágenes animadas', async () => {
    const iend = png.indexOf(Buffer.from('IEND')) - 4;
    const animation = chunk('acTL', Buffer.alloc(8));
    const animated = Buffer.concat([
      png.subarray(0, iend),
      animation,
      png.subarray(iend),
    ]);
    const animatedWebp = await sharp(
      Buffer.concat([Buffer.alloc(12), Buffer.alloc(12, 255)]),
      {
        raw: { width: 2, height: 4, channels: 3, pageHeight: 2 },
      },
    )
      .webp({ delay: [100, 100], minSize: false })
      .toBuffer();
    for (const photo of [
      dataUrl('png', png.subarray(0, png.length - 12)),
      dataUrl('png', animated),
      dataUrl('webp', animatedWebp),
    ])
      await expect(parsePhoto(photo)).rejects.toMatchObject({ status: 400 });
  });

  it('rechaza el exceso de bytes decodificados con BODY_TOO_LARGE', async () => {
    const tooLarge = Buffer.alloc(maxPhotoBytes + 1);
    await expect(parsePhoto(dataUrl('png', tooLarge))).rejects.toMatchObject({
      status: 413,
      response: { code: 'BODY_TOO_LARGE' },
    });
  });

  it('aplica los límites de dimensiones y de píxeles', async () => {
    for (const dimensions of [
      { width: 4097, height: 1 },
      { width: 4097, height: 4097 },
    ]) {
      const oversized = Buffer.from(png);
      oversized.writeUInt32BE(dimensions.width, 16);
      oversized.writeUInt32BE(dimensions.height, 20);
      oversized.writeUInt32BE(crc32(oversized.subarray(12, 29)), 29);
      await expect(parsePhoto(dataUrl('png', oversized))).rejects.toMatchObject(
        { status: 400 },
      );
    }
  });

  it('decodifica PNG entrelazado y rechaza flujo de píxeles inválido aunque los chunks sean íntegros', async () => {
    const interlaced = await sharp(pixels)
      .png({ progressive: true })
      .toBuffer();
    expect(interlaced[28]).toBe(1);
    await expect(parsePhoto(dataUrl('png', interlaced))).resolves.toBe(
      dataUrl('png', interlaced),
    );

    const invalidFilter = Buffer.concat([
      png.subarray(0, 33),
      chunk('IDAT', deflateSync(Buffer.from([5, 0, 0, 0, 255]))),
      chunk('IEND', Buffer.alloc(0)),
    ]);
    await expect(
      parsePhoto(dataUrl('png', invalidFilter)),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('rechaza JPEG y WebP con metadatos legibles y flujo comprimido incompleto', async () => {
    const jpeg = await sharp(pixels).jpeg().toBuffer();
    const scan = jpeg.indexOf(Buffer.from([0xff, 0xda]));
    const endOfHeader = scan + 2 + jpeg.readUInt16BE(scan + 2);
    const truncatedJpeg = Buffer.concat([
      jpeg.subarray(0, endOfHeader),
      jpeg.subarray(-2),
    ]);
    const raw = Buffer.from(
      Array.from(
        { length: 64 * 64 * 3 },
        (_, index) => ((index * 53) ^ (index >>> 3)) & 255,
      ),
    );
    const webp = await sharp(raw, {
      raw: { width: 64, height: 64, channels: 3 },
    })
      .webp({ lossless: true })
      .toBuffer();
    const truncatedWebp = Buffer.from(
      webp.subarray(0, Math.floor(webp.length / 4) * 2),
    );
    truncatedWebp.writeUInt32LE(truncatedWebp.length - 8, 4);
    truncatedWebp.writeUInt32LE(truncatedWebp.length - 20, 16);
    for (const [format, bytes] of [
      ['jpeg', truncatedJpeg],
      ['webp', truncatedWebp],
    ] as const) {
      expect((await sharp(bytes).metadata()).format).toBe(format);
      await expect(parsePhoto(dataUrl(format, bytes))).rejects.toMatchObject({
        status: 400,
      });
    }
  });
});

describe('KAN-41 DTO de perfil', () => {
  const photo = dataUrl('png', Buffer.from(png1x1, 'base64'));

  it('normaliza un PATCH disperso y conserva null explícito de foto', async () => {
    expect(
      await parseProfilePatch({
        name: ' Ana ',
        email: ' ANA@EXAMPLE.ORG ',
        photo: null,
      }),
    ).toEqual({
      name: 'Ana',
      email: 'ana@example.org',
      photo: null,
    });
    await expect(parseProfilePatch({ photo })).resolves.toEqual({ photo });
  });

  it('rechaza cuerpos vacíos, nulos, propiedades desconocidas y tipos incorrectos', async () => {
    await expect(parseProfilePatch({})).rejects.toMatchObject({ status: 400 });
    await expect(
      parseProfilePatch({ currentPassword: 'Clave-2026' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(parseProfilePatch({ name: null })).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      parseProfilePatch({ email: 'no-es-correo' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      parseProfilePatch({ name: 'Ana', role: 'ADMIN' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(parseProfilePatch([])).rejects.toMatchObject({ status: 400 });
  });

  it('valida el cambio de contraseña y la confirmación exacta', () => {
    expect(
      parsePasswordChange({
        currentPassword: 'Clave-actual-2026',
        newPassword: 'Clave-nueva-2026',
        confirmPassword: 'Clave-nueva-2026',
      }),
    ).toMatchObject({ currentPassword: 'Clave-actual-2026' });
    expect(() =>
      parsePasswordChange({
        currentPassword: 'Clave-actual-2026',
        newPassword: 'Clave-nueva-2026',
        confirmPassword: 'Otra-clave-2026',
      }),
    ).toThrow();
    expect(() =>
      parsePasswordChange({
        currentPassword: 'Clave-actual-2026',
        newPassword: 'corta',
        confirmPassword: 'corta',
      }),
    ).toThrow();
    expect(() =>
      parsePasswordChange({
        currentPassword: 'Clave-actual-2026',
        newPassword: 'Clave-nueva-2026',
        confirmPassword: 'Clave-nueva-2026',
        extra: true,
      }),
    ).toThrow();
  });
});

describe('KAN-41 proyección User', () => {
  it('normaliza el correo heredado sin alterar la identidad ni la foto', () => {
    expect(
      projectUser({
        id_usuario: '00000000-0000-4000-8000-000000000041',
        nombre: 'Ana',
        correo: ' ANA@EXAMPLE.ORG ',
        foto_perfil: null,
      }),
    ).toEqual({
      id: '00000000-0000-4000-8000-000000000041',
      name: 'Ana',
      email: 'ana@example.org',
      photo: null,
    });
  });
});

const crcTable = new Uint32Array(256).map((_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++)
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(bytes: Buffer): number {
  let value = 0xffffffff;
  for (const byte of bytes)
    value = crcTable[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const header = Buffer.alloc(4);
  header.writeUInt32BE(data.length);
  const typeBytes = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])));
  return Buffer.concat([header, typeBytes, data, crc]);
}
