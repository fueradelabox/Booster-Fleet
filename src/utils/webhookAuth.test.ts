import test from 'node:test';
import assert from 'node:assert/strict';
import { verifyTeltonikaWebhook } from './webhookAuth.ts';

const SECRETO = 'secreto-de-prueba-123';

test('sin secreto configurado y sin permiso explícito, el webhook queda cerrado', () => {
  assert.equal(verifyTeltonikaWebhook({ provided: undefined }), 'sin-configurar');
  assert.equal(verifyTeltonikaWebhook({ expected: '', provided: 'x' }), 'sin-configurar');
  assert.equal(verifyTeltonikaWebhook({ expected: '   ', provided: '   ' }), 'sin-configurar');
});

test('sin secreto configurado, solo el permiso explícito de demo lo abre', () => {
  assert.equal(verifyTeltonikaWebhook({ provided: undefined, allowUnsigned: 'true' }), 'ok');
  assert.equal(verifyTeltonikaWebhook({ provided: undefined, allowUnsigned: '1' }), 'sin-configurar');
  assert.equal(verifyTeltonikaWebhook({ provided: undefined, allowUnsigned: 'false' }), 'sin-configurar');
});

test('con secreto configurado, el permiso de demo no salta la verificación', () => {
  assert.equal(verifyTeltonikaWebhook({ expected: SECRETO, provided: undefined, allowUnsigned: 'true' }), 'invalido');
});

test('con secreto configurado, solo el valor exacto pasa', () => {
  assert.equal(verifyTeltonikaWebhook({ expected: SECRETO, provided: SECRETO }), 'ok');
  assert.equal(verifyTeltonikaWebhook({ expected: SECRETO, provided: undefined }), 'invalido');
  assert.equal(verifyTeltonikaWebhook({ expected: SECRETO, provided: '' }), 'invalido');
  assert.equal(verifyTeltonikaWebhook({ expected: SECRETO, provided: `${SECRETO} ` }), 'invalido');
  assert.equal(verifyTeltonikaWebhook({ expected: SECRETO, provided: SECRETO.slice(0, -1) }), 'invalido');
  assert.equal(verifyTeltonikaWebhook({ expected: SECRETO, provided: 'otro-valor-de-igual-largo' }), 'invalido');
});
