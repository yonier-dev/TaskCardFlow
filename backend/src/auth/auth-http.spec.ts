import {
  BadRequestException,
  NotFoundException,
  type ArgumentsHost,
} from '@nestjs/common';
import type { ExceptionFilter } from '@nestjs/common';
import { ApiError, AuthHttpFilter, validationError } from './auth-http.js';
import { RateLimitError } from './rate-limiter.js';

function filterError(error: unknown, path = '/api/v1/usuarios/me') {
  const response = { setHeader: vi.fn(), status: vi.fn(), json: vi.fn() };
  response.status.mockReturnValue(response);
  const host = {
    switchToHttp: () => ({
      getRequest: () => ({ path }),
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;
  const fallback = { catch: vi.fn() } satisfies ExceptionFilter;
  new AuthHttpFilter(fallback).catch(error, host);
  return { response, fallback, host };
}

const infrastructureFailures = [
  ['conexión SQL interrumpida', { code: '08006' }],
  ['capacidad de conexiones agotada', { code: '53300' }],
  ['apagado de PostgreSQL', { code: '57P01' }],
  ['bloqueo ocupado o timeout de lock', { code: '55P03' }],
  ['cancelación de consulta', { code: '57014' }],
  ['serialización interrumpida', { code: '40001' }],
  ['dirección del pooler sin resolver', { code: 'ENOTFOUND' }],
  ['desconexión del sistema operativo', { code: 'ECONNRESET' }],
  [
    'saturación del pool local',
    new Error('timeout exceeded when trying to connect'),
  ],
] as const;

it.each(infrastructureFailures)(
  'proyecta 503 genérico ante %s',
  (_name, error) => {
    const { response } = filterError(error);
    expect(response.status).toHaveBeenCalledExactlyOnceWith(503);
    expect(response.json).toHaveBeenCalledExactlyOnceWith({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Servicio temporalmente no disponible',
    });
  },
);

const unknownFailures = [
  [
    'restricción SQL sin traducir',
    { code: '23505', detail: 'detalle de la fila' },
  ],
  ['error local del decodificador', new Error('ruta interna del archivo')],
  ['valor nulo del manejador', null],
  [
    'excepción genérica del framework',
    { status: 401, detail: 'valor interno' },
  ],
] as const;

it.each(unknownFailures)(
  'responde 500 sin datos internos para %s',
  (_name, error) => {
    const { response } = filterError(error);
    expect(response.status).toHaveBeenCalledExactlyOnceWith(500);
    expect(response.json).toHaveBeenCalledExactlyOnceWith({
      code: 'INTERNAL_ERROR',
      message: 'Error interno',
    });
    expect(response.setHeader).toHaveBeenCalledExactlyOnceWith(
      'Cache-Control',
      'no-store',
    );
  },
);

const frameworkFailures = [
  [
    'límite de cuerpo',
    { status: 413, message: 'información reservada' },
    413,
    'BODY_TOO_LARGE',
  ],
  [
    'tipo de cuerpo',
    { status: 415, message: 'información reservada' },
    415,
    'UNSUPPORTED_MEDIA_TYPE',
  ],
  [
    'JSON inválido',
    { status: 400, message: 'información reservada' },
    400,
    'VALIDATION_ERROR',
  ],
  [
    'solicitud inválida de Nest',
    new BadRequestException('información reservada'),
    400,
    'VALIDATION_ERROR',
  ],
  [
    'recurso de dominio ausente de Nest',
    new NotFoundException('información reservada'),
    404,
    'NOT_FOUND',
  ],
] as const;

it.each(frameworkFailures)(
  'adapta %s al código público correspondiente',
  (_name, error, status, code) => {
    const { response } = filterError(error);
    expect(response.status).toHaveBeenCalledExactlyOnceWith(status);
    const [body] = response.json.mock.calls[0] as [
      { code: string; message: string },
    ];
    expect(body.code).toBe(code);
    expect(body.message).not.toContain('información reservada');
  },
);

it('conserva el nombre de campo al adaptar un error propio de dominio', () => {
  const { response } = filterError(validationError('beforeId'));
  expect(response.json).toHaveBeenCalledExactlyOnceWith({
    code: 'VALIDATION_ERROR',
    message: 'Solicitud no válida',
    field: 'beforeId',
  });
});

it('expone Retry-After únicamente cuando la API comunica reintento', () => {
  const { response } = filterError(new RateLimitError(13));
  expect(response.status).toHaveBeenCalledExactlyOnceWith(429);
  expect(response.setHeader).toHaveBeenNthCalledWith(2, 'Retry-After', '13');
  expect(response.json).toHaveBeenCalledExactlyOnceWith({
    code: 'RATE_LIMITED',
    message: 'Demasiados intentos',
  });
});

it('delega los errores de infraestructura HTTP fuera del prefijo de API', () => {
  const error = new ApiError(400, 'TEST', 'Mensaje de prueba');
  const { response, fallback, host } = filterError(
    error,
    '/api/v10/usuarios/me',
  );
  expect(fallback.catch).toHaveBeenCalledExactlyOnceWith(error, host);
  expect(response.json).not.toHaveBeenCalled();
});
