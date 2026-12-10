import { HttpErrorResponse } from '@angular/common/http';

export interface ApiError {
  code: string;
  message: string;
  field?: string;
}

function isApiError(value: unknown): value is ApiError {
  if (typeof value !== 'object' || value === null) return false;
  const error = value as Partial<ApiError>;
  return typeof error.code === 'string' && typeof error.message === 'string'
    && (error.field === undefined || typeof error.field === 'string');
}

export function classifyApiError(error: unknown) {
  if (!(error instanceof HttpErrorResponse)) {
    return { kind: 'unexpected' as const };
  }
  const { status } = error;
  if (status === 0) return { kind: 'network' as const };
  if (status === 500 || status === 503) return { kind: 'server' as const };

  const body: unknown = error.error;
  const detail = isApiError(body) ? { code: body.code, field: body.field } : {};
  switch (status) {
    case 400: return { kind: 'validation' as const, ...detail };
    case 401: return { kind: 'unauthenticated' as const, ...detail };
    case 403: return { kind: 'forbidden' as const, ...detail };
    case 409: return { kind: 'conflict' as const, ...detail };
    case 412: return { kind: 'stale' as const, ...detail };
    case 428: return { kind: 'precondition' as const, ...detail };
    case 429: {
      const header = error.headers.get('Retry-After');
      const seconds = header && /^\d+$/.test(header) ? Number(header) : undefined;
      return { kind: 'rateLimited' as const, retryAfter: Number.isSafeInteger(seconds) ? seconds : undefined };
    }
    default: return { kind: 'unexpected' as const };
  }
}
