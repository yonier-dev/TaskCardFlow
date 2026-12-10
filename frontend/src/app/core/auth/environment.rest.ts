import type { AuthMode } from './auth.models';

export const environment: { mode: AuthMode; apiBaseUrl: string } = {
  mode: 'rest',
  apiBaseUrl: '/api/v1',
};
