import { RequestMethod } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { AuthHttpFilter, unsupportedMedia } from './auth/auth-http.js';

export function configureHttp(app: NestExpressApplication) {
  app.setGlobalPrefix('api/v1', {
    exclude: [{ path: '/', method: RequestMethod.GET }],
  });
  app.use((request: Request, response: Response, next: NextFunction) => {
    if (/^\/api\/v1(?:\/|$)/i.test(request.path))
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
    const authPost =
      request.method === 'POST' &&
      /^\/api\/v1\/auth\/(registro|login|logout)\/?$/i.test(request.path);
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
    if (
      authPost || boardWrite || memberWrite || listWrite || cardWrite ||
      selectorWrite || labelWrite
    ) {
      const encoding =
        request.headers['content-encoding']?.toLowerCase() ?? 'identity';
      const logout = /\/logout\/?$/i.test(request.path);
      if (
        encoding !== 'identity' ||
        (!logout &&
          !request.is('application/json') &&
          (request.headers['content-type'] ||
            request.headers['transfer-encoding'] ||
            Number(request.headers['content-length']) > 0))
      ) {
        const error = unsupportedMedia();
        response.status(error.getStatus()).json(error.getResponse());
        return;
      }
    }
    next();
  });
  app.useBodyParser('json', { limit: '256kb', inflate: false });
  app.useGlobalFilters(
    new AuthHttpFilter(
      new BaseExceptionFilter(app.get(HttpAdapterHost).httpAdapter),
    ),
  );
}
