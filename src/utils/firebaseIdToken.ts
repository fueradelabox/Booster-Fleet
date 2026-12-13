import { createPublicKey, createVerify, type JsonWebKey } from 'node:crypto';

export type FirebaseJwk = JsonWebKey & { kid?: string };
export interface JwkSet {
  keys: FirebaseJwk[];
}

export interface GetKeysOptions {
  /** Pide las claves de nuevo si el caché tiene más de estos segundos (para un kid nuevo). */
  forceRefreshIfOlderThanSeconds?: number;
}

export type GetKeys = (options?: GetKeysOptions) => Promise<JwkSet>;

export type FirebaseTokenResult = { ok: true; uid: string } | { ok: false; reason: string };

/** Tiempo máximo para descargar las claves de Google. */
const KEYS_FETCH_TIMEOUT_MS = 5000;

export interface VerifyOptions {
  projectId: string;
  getKeys: GetKeys;
  nowSeconds?: () => number;
}

/** Tolerancia de reloj para iat y auth_time. */
const CLOCK_SKEW_SECONDS = 60;

/** Claves públicas con que Google firma los ID tokens de Firebase Auth. */
export const GOOGLE_SECURETOKEN_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

function decodeJson(segment: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
    return value && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Verifica un ID token de Firebase Auth según la guía de Firebase para
 * bibliotecas de terceros: RS256, kid conocido, firma válida, aud igual al
 * proyecto, iss del proyecto, exp futuro, iat y auth_time pasados y sub no
 * vacío de hasta 128 caracteres. Nunca lanza: todo error es un rechazo.
 */
export async function verifyFirebaseIdToken(
  token: string,
  { projectId, getKeys, nowSeconds = () => Math.floor(Date.now() / 1000) }: VerifyOptions
): Promise<FirebaseTokenResult> {
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) {
    return { ok: false, reason: 'formato' };
  }
  const [headerSeg, payloadSeg, signatureSeg] = parts;
  const header = decodeJson(headerSeg);
  const claims = decodeJson(payloadSeg);
  if (!header || !claims) return { ok: false, reason: 'formato' };
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') {
    return { ok: false, reason: 'cabecera' };
  }

  let jwk: FirebaseJwk | undefined;
  try {
    jwk = (await getKeys()).keys.find((k) => k.kid === header.kid);
    if (!jwk) {
      jwk = (await getKeys({ forceRefreshIfOlderThanSeconds: 60 })).keys.find(
        (k) => k.kid === header.kid
      );
    }
  } catch {
    return { ok: false, reason: 'claves-no-disponibles' };
  }
  if (!jwk) return { ok: false, reason: 'kid-desconocido' };

  let validSignature = false;
  try {
    const { kid: _kid, ...keyMaterial } = jwk;
    const key = createPublicKey({ key: keyMaterial, format: 'jwk' });
    validSignature = createVerify('RSA-SHA256')
      .update(`${headerSeg}.${payloadSeg}`)
      .verify(key, Buffer.from(signatureSeg, 'base64url'));
  } catch {
    validSignature = false;
  }
  if (!validSignature) return { ok: false, reason: 'firma' };

  const now = nowSeconds();
  const { aud, iss, sub, exp, iat, auth_time: authTime } = claims;
  if (aud !== projectId) return { ok: false, reason: 'aud' };
  if (iss !== `https://securetoken.google.com/${projectId}`) return { ok: false, reason: 'iss' };
  if (!isFiniteNumber(exp) || exp <= now) return { ok: false, reason: 'exp' };
  if (!isFiniteNumber(iat) || iat > now + CLOCK_SKEW_SECONDS) return { ok: false, reason: 'iat' };
  if (!isFiniteNumber(authTime) || authTime > now + CLOCK_SKEW_SECONDS) {
    return { ok: false, reason: 'auth_time' };
  }
  if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) {
    return { ok: false, reason: 'sub' };
  }
  // Igual que firestore.rules: solo cuentas con correo verificado.
  if (claims.email_verified !== true) return { ok: false, reason: 'email-no-verificado' };
  return { ok: true, uid: sub };
}

export interface JwkCacheOptions {
  fetchKeys: () => Promise<{ keys: JwkSet; maxAgeSeconds: number }>;
  nowSeconds?: () => number;
}

/** Caché de claves que respeta el max-age que entrega Google. */
export function createJwkCache({
  fetchKeys,
  nowSeconds = () => Math.floor(Date.now() / 1000),
}: JwkCacheOptions): { getKeys: GetKeys } {
  let cached: JwkSet | null = null;
  let fetchedAt = 0;
  let expiresAt = 0;
  // Una sola descarga en curso a la vez: las peticiones simultáneas la comparten.
  let inFlight: Promise<JwkSet> | null = null;

  const getKeys: GetKeys = async (options) => {
    const now = nowSeconds();
    const forced =
      options?.forceRefreshIfOlderThanSeconds !== undefined &&
      now - fetchedAt > options.forceRefreshIfOlderThanSeconds;
    if (cached && now < expiresAt && !forced) return cached;
    if (!inFlight) {
      inFlight = fetchKeys()
        .then(({ keys, maxAgeSeconds }) => {
          cached = keys;
          fetchedAt = now;
          expiresAt = now + Math.max(0, maxAgeSeconds);
          return keys;
        })
        .finally(() => {
          inFlight = null;
        });
    }
    return inFlight;
  };
  return { getKeys };
}

/** Descarga las claves públicas de Google y lee el max-age de Cache-Control. */
export async function fetchGoogleSecuretokenKeys(): Promise<{ keys: JwkSet; maxAgeSeconds: number }> {
  const res = await fetch(GOOGLE_SECURETOKEN_JWK_URL, {
    signal: AbortSignal.timeout(KEYS_FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`Claves de Firebase no disponibles (HTTP ${res.status}).`);
  const body = (await res.json()) as JwkSet;
  if (!body || !Array.isArray(body.keys)) throw new Error('Respuesta de claves inválida.');
  const match = /max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '');
  return { keys: body, maxAgeSeconds: match ? Number(match[1]) : 3600 };
}
