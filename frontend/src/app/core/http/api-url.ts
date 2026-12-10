import { DOCUMENT } from '@angular/common';
import { InjectionToken, inject } from '@angular/core';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL');

export function configuredApiBase(): URL {
  const base = new URL(inject(API_BASE_URL), inject(DOCUMENT).baseURI);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password
      || base.search || base.hash || base.pathname.replace(/\/$/, '') !== '/api/v1') {
    throw new Error('Configuración inválida de la API.');
  }
  return new URL('/api/v1/', base.origin);
}

export function isApiRequest(url: URL, base: URL): boolean {
  return url.origin === base.origin && url.pathname.startsWith(base.pathname)
    && !url.username && !url.password;
}
