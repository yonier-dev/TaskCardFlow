import '@angular/compiler';
import assert from 'node:assert/strict';
import test from 'node:test';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { classifyApiError } from '../../src/app/core/http/api-error';

test('el error de red conserva su categoría aunque no exista cuerpo de respuesta', () => {
  assert.deepEqual(classifyApiError(new HttpErrorResponse({ status: 0 })), { kind: 'network' });
});

test('una excepción local no se presenta como un error HTTP de la API', () => {
  assert.deepEqual(classifyApiError(new TypeError('fallo local')), { kind: 'unexpected' });
});

test('el adaptador descarta un campo de error no textual sin perder la categoría de validación', () => {
  const response = new HttpErrorResponse({ status: 400, error: { code: 'VALIDATION_ERROR', message: 'Error', field: 12 } });
  assert.deepEqual(classifyApiError(response), { kind: 'validation' });
});

test('el adaptador preserva código y campo sin propagar el mensaje del servidor', () => {
  const response = new HttpErrorResponse({ status: 400,
    error: { code: 'VALIDATION_ERROR', message: 'Detalle interno', field: 'beforeId' } });
  assert.deepEqual(classifyApiError(response), { kind: 'validation', code: 'VALIDATION_ERROR', field: 'beforeId' });
});

for (const [name, retryAfter] of [
  ['formato de fecha', 'Mon, 14 Dec 2026 15:00:00 GMT'],
  ['segundos negativos', '-3'],
  ['entero fuera del rango seguro', '9007199254740992'],
]) {
  test('se ignora Retry-After incompatible con el contrato en ' + name, () => {
    const response = new HttpErrorResponse({ status: 429, headers: new HttpHeaders({ 'Retry-After': retryAfter }) });
    assert.deepEqual(classifyApiError(response), { kind: 'rateLimited', retryAfter: undefined });
  });
}
