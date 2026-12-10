import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import type { Request, Response } from 'express';

export class ApiError extends HttpException {
  constructor(status: number, code: string, message: string, field?: string) {
    super({ code, message, ...(field === undefined ? {} : { field }) }, status);
  }
}

export const unauthenticated = () =>
  new ApiError(401, 'UNAUTHENTICATED', 'Sesión no válida');
export const invalidCredentials = () =>
  new ApiError(401, 'INVALID_CREDENTIALS', 'Correo o contraseña incorrectos');
export const validationError = (field?: string) =>
  new ApiError(400, 'VALIDATION_ERROR', 'Solicitud no válida', field);
export const bodyTooLarge = () =>
  new ApiError(413, 'BODY_TOO_LARGE', 'El cuerpo excede el límite');
export const unsupportedMedia = () =>
  new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Formato HTTP no admitido');

@Catch()
export class AuthHttpFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    if (!/^\/api\/v1(?:\/|$)/i.test(request.path)) {
      // Preserve standard Nest behavior outside the API.
      return this.fallback.catch(error, host);
    }

    const response = http.getResponse<Response>();
    response.setHeader('Cache-Control', 'no-store');
    const info = error as { code?: string; status?: number } | null;
    const sqlState = info?.code ?? '';
    let result: ApiError;

    if (error instanceof ApiError) result = error;
    else if (info?.status === 413)
      result = new ApiError(
        413,
        'BODY_TOO_LARGE',
        'El cuerpo excede el límite',
      );
    else if (info?.status === 415) result = unsupportedMedia();
    else if (
      info?.status === 400 ||
      (error instanceof HttpException && error.getStatus() === 400)
    )
      result = validationError();
    else if (error instanceof HttpException && error.getStatus() === 404)
      result = new ApiError(404, 'NOT_FOUND', 'Recurso no encontrado');
    else if (
      /^(08|53|57P0[123]|55P03|57014|40|ECONN|ETIMEDOUT|ENET|EHOST|EPIPE|ENOTFOUND)/.test(
        sqlState,
      ) ||
      (error instanceof Error &&
        /Connection terminated|timeout exceeded when trying to connect/.test(
          error.message,
        ))
    ) {
      result = new ApiError(
        503,
        'SERVICE_UNAVAILABLE',
        'Servicio temporalmente no disponible',
      );
    } else result = new ApiError(500, 'INTERNAL_ERROR', 'Error interno');

    if ('retryAfter' in result)
      response.setHeader('Retry-After', String(result.retryAfter));
    response.status(result.getStatus()).json(result.getResponse());
  }

  constructor(private readonly fallback: ExceptionFilter) {}
}
