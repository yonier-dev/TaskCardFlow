import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { requireNoQuery } from './http-input.js';

export const validateQueryInHandler = Symbol('validateQueryInHandler');
export const apiPath = /^\/api\/v1(?:\/|$)/i;

export class NoQueryInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<Request>();
    if (
      apiPath.test(request.path) &&
      !Reflect.getMetadata(validateQueryInHandler, context.getHandler())
    ) {
      requireNoQuery(request);
    }
    return next.handle();
  }
}
