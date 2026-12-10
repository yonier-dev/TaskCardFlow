import { isUtf8 } from 'node:buffer';
import { MIMEType } from 'node:util';
import { RequestMethod } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import {
  AuthHttpFilter,
  bodyTooLarge,
  unsupportedMedia,
  validationError,
} from './auth/auth-http.js';
import { apiPath, NoQueryInterceptor } from './common/no-query.interceptor.js';

const jsonLimit = 256 * 1024;
const profileJsonLimit = 3 * 1024 * 1024;

function isProfileWrite(request: Request): boolean {
  return (
    request.method === 'PATCH' &&
    /^\/api\/v1\/usuarios\/me\/?$/i.test(request.path)
  );
}

function acceptsUtf8Json(request: Request): boolean {
  const contentType = request.headers['content-type'];
  if (!contentType) return false;
  try {
    const media = new MIMEType(contentType);
    const charset = media.params.get('charset');
    return (
      media.essence === 'application/json' &&
      (charset === null || charset.toLowerCase() === 'utf-8')
    );
  } catch {
    return false;
  }
}

function isJsonWrite(request: Request): boolean {
  const authPost =
    request.method === 'POST' &&
    /^\/api\/v1\/auth\/(registro|login)\/?$/i.test(request.path);
  const boardWrite =
    (request.method === 'POST' &&
      /^\/api\/v1\/tableros\/?$/i.test(request.path)) ||
    (request.method === 'PATCH' &&
      /^\/api\/v1\/tableros\/[^/]+(?:\/archivo)?\/?$/i.test(request.path));
  const memberWrite =
    (request.method === 'POST' &&
      /^\/api\/v1\/tableros\/[^/]+\/miembros\/?$/i.test(request.path)) ||
    (request.method === 'PATCH' &&
      /^\/api\/v1\/tableros\/[^/]+\/miembros\/[^/]+\/?$/i.test(request.path));
  const listWrite =
    (request.method === 'POST' &&
      /^\/api\/v1\/tableros\/[^/]+\/listas\/?$/i.test(request.path)) ||
    (request.method === 'PATCH' &&
      /^\/api\/v1\/listas\/[^/]+(?:\/archivo)?\/?$/i.test(request.path));
  const cardWrite =
    (request.method === 'POST' &&
      /^\/api\/v1\/listas\/[^/]+\/tarjetas\/?$/i.test(request.path)) ||
    (request.method === 'PATCH' &&
      /^\/api\/v1\/tarjetas\/[^/]+\/?$/i.test(request.path));
  const selectorWrite =
    request.method === 'PUT' &&
    /^\/api\/v1\/tarjetas\/[^/]+\/selectores\/?$/i.test(request.path);
  const labelWrite =
    (request.method === 'POST' &&
      /^\/api\/v1\/tableros\/[^/]+\/etiquetas\/?$/i.test(request.path)) ||
    (request.method === 'PATCH' &&
      /^\/api\/v1\/etiquetas\/[^/]+\/?$/i.test(request.path));

  const collaborationWrite =
    (request.method === 'POST' &&
      /^\/api\/v1\/(?:tarjetas\/[^/]+\/(?:checklist|comentarios)|checklists\/[^/]+\/items)\/?$/i.test(request.path)) ||
    (request.method === 'PATCH' &&
      /^\/api\/v1\/(?:checklists\/[^/]+|items\/[^/]+(?:\/estado)?)\/?$/i.test(request.path));

  const profileWrite =
    request.method === 'PATCH' &&
    /^\/api\/v1\/usuarios\/me(?:\/password)?\/?$/i.test(request.path);

  return (
    authPost ||
    boardWrite ||
    memberWrite ||
    listWrite ||
    cardWrite ||
    selectorWrite ||
    labelWrite ||
    collaborationWrite ||
    profileWrite
  );
}

export function configureHttp(app: NestExpressApplication) {
  app.setGlobalPrefix('api/v1', {
    exclude: [{ path: '/', method: RequestMethod.GET }],
  });
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (apiPath.test(request.path))
      response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:4200',
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type', 'If-Match'],
    exposedHeaders: ['Retry-After'],
  });
  app.use((request: Request, response: Response, next: NextFunction) => {
    const jsonWrite = isJsonWrite(request);
    const logout =
      request.method === 'POST' &&
      /^\/api\/v1\/auth\/logout\/?$/i.test(request.path);
    if (
      ((jsonWrite || logout) &&
        (request.headers['content-encoding']?.toLowerCase() ?? 'identity') !==
          'identity') ||
      (jsonWrite &&
        (request.headers['content-type'] ||
          request.headers['transfer-encoding'] ||
          Number(request.headers['content-length']) > 0) &&
        !acceptsUtf8Json(request))
    ) {
      const error = unsupportedMedia();
      response.status(error.getStatus()).json(error.getResponse());
      return;
    }
    next();
  });
  // Nest runs without rawBody capture. Express verifies the bytes before decoding.
  const jsonOptions = {
    // The profile photo uses a dedicated 3 MiB ceiling. Every other JSON
    // write is rejected against 256 KiB in verify before decoding.
    limit: '3mb',
    inflate: false,
    verify(
      request: Request,
      _response: Response,
      bytes: Buffer,
      encoding: string,
    ) {
      // EP-05 is the only operation allowed beyond the standard 256 KiB.
      if (apiPath.test(request.path)) {
        const limit = isProfileWrite(request) ? profileJsonLimit : jsonLimit;
        if (bytes.length > limit) throw bodyTooLarge();
      }
      if (!isJsonWrite(request)) return;
      if (encoding.toLowerCase() !== 'utf-8') throw unsupportedMedia();
      if (!isUtf8(bytes)) throw validationError();
    },
  };
  app.useBodyParser('json', jsonOptions);
  app.useGlobalInterceptors(new NoQueryInterceptor());
  app.useGlobalFilters(
    new AuthHttpFilter(
      new BaseExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
    ),
  );
}
