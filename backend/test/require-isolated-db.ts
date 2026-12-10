export function requireIsolatedDb(): void {
  const url = new URL(process.env.DATABASE_URL ?? 'http://invalid');
  if (
    process.env.NODE_ENV !== 'test' ||
    url.protocol !== 'postgresql:' ||
    url.hostname !== '127.0.0.1' ||
    url.pathname !== '/kan38_isolated' ||
    !url.port ||
    process.env.KAN38_ISOLATED_TEST !== '1'
  ) {
    throw new Error(
      'Ejecute bash backend/test/run-auth-local.sh desde la raíz del repositorio',
    );
  }
}
