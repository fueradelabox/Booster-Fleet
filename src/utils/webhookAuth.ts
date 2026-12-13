import { createHash, timingSafeEqual } from 'node:crypto';

export type TeltonikaWebhookAuth = 'ok' | 'sin-configurar' | 'invalido';

export interface TeltonikaWebhookAuthInput {
  /** Valor de TELTONIKA_WEBHOOK_SECRET. */
  expected?: string;
  /** Valor recibido en el header x-teltonika-secret. */
  provided?: string;
  /** Valor de TELTONIKA_WEBHOOK_ALLOW_UNSIGNED; solo el texto exacto 'true' abre el webhook sin secreto. */
  allowUnsigned?: string;
}

/**
 * Decide si una llamada al webhook Teltonika se acepta.
 *
 * Por defecto el webhook está cerrado: sin secreto configurado responde
 * 'sin-configurar'. Solo TELTONIKA_WEBHOOK_ALLOW_UNSIGNED=true lo abre sin
 * secreto, pensado para la demo local, y nunca cuando hay un secreto definido.
 * La comparación se hace sobre resúmenes SHA-256 de igual largo con
 * timingSafeEqual, para no filtrar el secreto por tiempos de respuesta.
 */
export function verifyTeltonikaWebhook({
  expected,
  provided,
  allowUnsigned,
}: TeltonikaWebhookAuthInput): TeltonikaWebhookAuth {
  const secret = expected?.trim() ? expected : undefined;

  if (!secret) {
    return allowUnsigned === 'true' ? 'ok' : 'sin-configurar';
  }
  if (!provided) {
    return 'invalido';
  }

  const expectedDigest = createHash('sha256').update(secret, 'utf8').digest();
  const providedDigest = createHash('sha256').update(provided, 'utf8').digest();
  return timingSafeEqual(expectedDigest, providedDigest) ? 'ok' : 'invalido';
}
