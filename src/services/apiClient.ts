import { auth } from '../firebase';

/**
 * fetch hacia la API propia con el ID token de Firebase del usuario actual.
 * Las rutas que gastan claves del servidor o dinero lo exigen; sin sesión,
 * el servidor responde 401 con un mensaje para iniciar sesión.
 */
export async function authorizedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const user = auth.currentUser;
  if (user) {
    headers.set('Authorization', `Bearer ${await user.getIdToken()}`);
  }
  return fetch(input, { ...init, headers });
}
