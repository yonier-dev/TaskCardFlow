import type { AuthMode } from './auth.models';

export const environment: { mode: AuthMode; apiBaseUrl: string } = {
  mode: 'rest',
  apiBaseUrl: 'http://localhost:3000/api/v1',
};
