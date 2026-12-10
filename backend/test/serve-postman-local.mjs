import { randomBytes } from 'node:crypto';
import { access } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { requireIsolatedDb } from './require-isolated-db.ts';

requireIsolatedDb();
try {
  await access(new URL('../dist/app.module.js', import.meta.url));
} catch {
  throw new Error(
    'Ejecute npm run build en backend antes de abrir el fixture Postman',
  );
}
const [{ AppModule }, { configureHttp }] = await Promise.all([
  import('../dist/app.module.js'),
  import('../dist/http.js'),
]);

const proof = randomBytes(24).toString('hex');
const app = await NestFactory.create(AppModule, {
  bodyParser: false,
  logger: false,
});
app.use((req, res, next) => {
  if (req.method === 'GET' && req.path === '/_kan48/isolation') {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ fixture: 'kan48-local', proof });
  }
  if (req.get('X-KAN48-Isolation') !== proof) {
    return res
      .status(403)
      .json({
        code: 'FORBIDDEN',
        message: 'Se requiere el fixture aislado KAN-48',
      });
  }
  next();
});
configureHttp(app);
app.enableShutdownHooks();
await app.listen(0, '127.0.0.1');
console.log('baseUrl = ' + (await app.getUrl()));
console.log('isolationProof = ' + proof);
