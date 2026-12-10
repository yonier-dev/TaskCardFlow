import { parsePasswordChange, parseProfilePatch } from './users.dto.js';
import { maxPhotoBytes, parsePhoto } from './photo.js';
import { projectUser } from './user.js';

const png1x1 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const jpeg1x1 =
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD5/ooooA//2Q==';
const webp1x1 =
  'UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA';

function dataUrl(mime: string, bytes: Buffer): string {
  return `data:image/${mime};base64,${bytes.toString('base64')}`;
}

describe('KAN-41 validación de foto', () => {
  it('acepta JPEG, PNG y WebP estáticos y devuelve la representación canónica', () => {
    expect(parsePhoto(dataUrl('png', Buffer.from(png1x1, 'base64')))).toBe(
      dataUrl('png', Buffer.from(png1x1, 'base64')),
    );
    expect(parsePhoto(dataUrl('jpeg', Buffer.from(jpeg1x1, 'base64')))).toBe(
      dataUrl('jpeg', Buffer.from(jpeg1x1, 'base64')),
    );
    expect(parsePhoto(dataUrl('webp', Buffer.from(webp1x1, 'base64')))).toBe(
      dataUrl('webp', Buffer.from(webp1x1, 'base64')),
    );
    expect(parsePhoto(null)).toBeNull();
  });

  it('rechaza formatos remotos, SVG, base64 no canónico y MIME falso', () => {
    expect(() => parsePhoto('https://example.org/photo.png')).toThrow();
    expect(() => parsePhoto('data:image/svg+xml;base64,PHN2Zy8+')).toThrow();
    expect(() =>
      parsePhoto('data:image/png;base64,' + png1x1 + '\n'),
    ).toThrow();
    expect(() =>
      parsePhoto(dataUrl('png', Buffer.from(jpeg1x1, 'base64'))),
    ).toThrow();
  });

  it('rechaza contenido truncado e imágenes animadas', () => {
    const png = Buffer.from(png1x1, 'base64');
    expect(() => parsePhoto(dataUrl('png', png.subarray(0, png.length - 12)))).toThrow();

    const iend = png.indexOf(Buffer.from('IEND')) - 4;
    const animation = chunk('acTL', Buffer.alloc(8));
    const animated = Buffer.concat([png.subarray(0, iend), animation, png.subarray(iend)]);
    expect(() => parsePhoto(dataUrl('png', animated))).toThrow();
  });

  it('rechaza el exceso de bytes decodificados con BODY_TOO_LARGE', () => {
    const tooLarge = Buffer.alloc(maxPhotoBytes + 1);
    try {
      parsePhoto(dataUrl('png', tooLarge));
      throw new Error('Se esperaba un rechazo');
    } catch (error) {
      expect((error as { getStatus(): number }).getStatus()).toBe(413);
      expect((error as { getResponse(): unknown }).getResponse()).toMatchObject({
        code: 'BODY_TOO_LARGE',
      });
    }
  });

  it('aplica los límites de dimensiones y de píxeles', () => {
    const png = Buffer.from(png1x1, 'base64');
    const header = png.indexOf(Buffer.from('IHDR')) + 4;
    const oversized = Buffer.from(png);
    oversized.writeUInt32BE(4097, header);
    oversized.writeUInt32BE(4097, header + 4);
    const crcOffset = header + 13;
    oversized.writeUInt32BE(
      crc32(oversized.subarray(header - 4, header + 13)),
      crcOffset,
    );
    expect(() => parsePhoto(dataUrl('png', oversized))).toThrow();
  });
});

describe('KAN-41 DTO de perfil', () => {
  const photo = dataUrl('png', Buffer.from(png1x1, 'base64'));

  it('normaliza un PATCH disperso y conserva null explícito de foto', () => {
    expect(
      parseProfilePatch({
        name: ' Ana ',
        email: ' ANA@EXAMPLE.ORG ',
        photo: null,
      }),
    ).toEqual({
      name: 'Ana',
      email: 'ana@example.org',
      photo: null,
    });
    expect(parseProfilePatch({ photo })).toEqual({ photo });
  });

  it('rechaza cuerpos vacíos, nulos, propiedades desconocidas y tipos incorrectos', () => {
    expect(() => parseProfilePatch({})).toThrow();
    expect(() => parseProfilePatch({ currentPassword: 'Clave-2026' })).toThrow();
    expect(() => parseProfilePatch({ name: null })).toThrow();
    expect(() => parseProfilePatch({ email: 'no-es-correo' })).toThrow();
    expect(() => parseProfilePatch({ name: 'Ana', role: 'ADMIN' })).toThrow();
    expect(() => parseProfilePatch([])).toThrow();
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
