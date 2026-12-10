import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
import { RestAuth } from './core/auth/auth-http';
import { AUTH_ACTIONS, AUTH_MODE } from './core/auth/auth.models';
import { environment } from './core/auth/environment';
import { API_BASE_URL } from './core/http/api-url';
import { authInterceptor } from './core/http/auth.interceptor';
import { AuthMock } from './mocks/auth.mock';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: AUTH_MODE, useValue: environment.mode },
    { provide: API_BASE_URL, useValue: environment.apiBaseUrl },
    { provide: AUTH_ACTIONS, useExisting: environment.mode === 'rest' ? RestAuth : AuthMock },
  ],
};
