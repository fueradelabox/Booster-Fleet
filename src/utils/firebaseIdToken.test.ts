import test from 'node:test';
import assert from 'node:assert/strict';
import { createSign, generateKeyPairSync } from 'node:crypto';
import { createJwkCache, verifyFirebaseIdToken, type JwkSet } from './firebaseIdToken.ts';

const PROJECT = 'proyecto-prueba';
const NOW = 1_800_000_000;

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const otra = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'kid-1', alg: 'RS256', use: 'sig' };
const KEYS: JwkSet = { keys: [jwk] };
const getKeys = async () => KEYS;

function b64url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

function firmar(
  claims: Record<string, unknown>,
  header: Record<string, unknown> = { alg: 'RS256', kid: 'kid-1', typ: 'JWT' },
  key = privateKey
): string {
  const input = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}`;
  const firma = createSign('RSA-SHA256').update(input).sign(key);
  return `${input}.${b64url(firma)}`;
}

const VALIDO = {
  iss: `https://securetoken.google.com/${PROJECT}`,
  aud: PROJECT,
  sub: 'uid-123',
  iat: NOW - 60,
  auth_time: NOW - 120,
  exp: NOW + 3000,
  email: 'persona@example.com',
  email_verified: true,
};

const opciones = { projectId: PROJECT, getKeys, nowSeconds: () => NOW };

test('un token válido entrega el uid', async () => {
  const r = await verifyFirebaseIdToken(firmar(VALIDO), opciones);
  assert.deepEqual(r, { ok: true, uid: 'uid-123' });
});

test('rechaza otro proyecto, otro emisor, vencido, emitido en el futuro y sin sujeto', async () => {
  const casos: Array<Record<string, unknown>> = [
    { ...VALIDO, aud: 'otro-proyecto' },
    { ...VALIDO, iss: 'https://securetoken.google.com/otro-proyecto' },
    { ...VALIDO, exp: NOW - 1 },
    { ...VALIDO, iat: NOW + 600 },
    { ...VALIDO, auth_time: NOW + 600 },
    { ...VALIDO, sub: '' },
    { ...VALIDO, sub: 'x'.repeat(129) },
    { ...VALIDO, exp: 'mañana' },
    { ...VALIDO, email_verified: false },
    { ...VALIDO, email_verified: undefined },
  ];
  for (const claims of casos) {
    const r = await verifyFirebaseIdToken(firmar(claims), opciones);
    assert.equal(r.ok, false, JSON.stringify(claims));
  }
});

test('rechaza firma de otra clave, kid desconocido, alg distinto y payload alterado', async () => {
  assert.equal((await verifyFirebaseIdToken(firmar(VALIDO, undefined, otra.privateKey), opciones)).ok, false);
  assert.equal((await verifyFirebaseIdToken(firmar(VALIDO, { alg: 'RS256', kid: 'kid-x' }), opciones)).ok, false);
  assert.equal((await verifyFirebaseIdToken(firmar(VALIDO, { alg: 'HS256', kid: 'kid-1' }), opciones)).ok, false);
  const [h, , s] = firmar(VALIDO).split('.');
  const alterado = `${h}.${b64url(JSON.stringify({ ...VALIDO, sub: 'admin' }))}.${s}`;
  assert.equal((await verifyFirebaseIdToken(alterado, opciones)).ok, false);
  const sinFirma = `${b64url(JSON.stringify({ alg: 'none', kid: 'kid-1' }))}.${b64url(JSON.stringify(VALIDO))}.`;
  assert.equal((await verifyFirebaseIdToken(sinFirma, opciones)).ok, false);
});

test('rechaza tokens mal formados sin lanzar', async () => {
  for (const t of ['', 'abc', 'a.b', 'a.b.c', '...', '%%%.%%%.%%%']) {
    assert.equal((await verifyFirebaseIdToken(t, opciones)).ok, false, t);
  }
});

test('si fallan las claves de Google, rechaza en vez de lanzar', async () => {
  const r = await verifyFirebaseIdToken(firmar(VALIDO), {
    ...opciones,
    getKeys: async () => {
      throw new Error('sin red');
    },
  });
  assert.equal(r.ok, false);
});

test('el caché respeta max-age y vuelve a pedir ante un kid nuevo', async () => {
  let llamadas = 0;
  let reloj = NOW;
  let conjunto: JwkSet = { keys: [] };
  const cache = createJwkCache({
    fetchKeys: async () => {
      llamadas++;
      return { keys: conjunto, maxAgeSeconds: 3600 };
    },
    nowSeconds: () => reloj,
  });
  conjunto = KEYS;
  await cache.getKeys();
  await cache.getKeys();
  assert.equal(llamadas, 1);
  reloj += 3601;
  await cache.getKeys();
  assert.equal(llamadas, 2);
  await cache.getKeys({ forceRefreshIfOlderThanSeconds: 60 });
  assert.equal(llamadas, 2, 'no repide si el caché es reciente');
  reloj += 61;
  await cache.getKeys({ forceRefreshIfOlderThanSeconds: 60 });
  assert.equal(llamadas, 3);
});

test('con un kid nuevo, la verificación refresca el caché una vez', async () => {
  let llamadas = 0;
  let reloj = NOW;
  let conjunto: JwkSet = { keys: [] };
  const cache = createJwkCache({
    fetchKeys: async () => {
      llamadas++;
      return { keys: conjunto, maxAgeSeconds: 3600 };
    },
    nowSeconds: () => reloj,
  });
  await cache.getKeys();
  conjunto = KEYS;
  reloj += 120;
  const r = await verifyFirebaseIdToken(firmar(VALIDO), {
    projectId: PROJECT,
    getKeys: cache.getKeys,
    nowSeconds: () => NOW,
  });
  assert.deepEqual(r, { ok: true, uid: 'uid-123' });
  assert.equal(llamadas, 2);
});

test('las peticiones simultáneas comparten una sola descarga de claves', async () => {
  let llamadas = 0;
  let soltar: () => void = () => {};
  const cache = createJwkCache({
    fetchKeys: () =>
      new Promise((resolve) => {
        llamadas++;
        soltar = () => resolve({ keys: KEYS, maxAgeSeconds: 3600 });
      }),
    nowSeconds: () => NOW,
  });
  const pendientes = [cache.getKeys(), cache.getKeys(), cache.getKeys()];
  soltar();
  const resultados = await Promise.all(pendientes);
  assert.equal(llamadas, 1);
  for (const r of resultados) assert.equal(r, KEYS);
});
