import { clearSession, getValidIdToken } from './auth/cognitoAuth';

/**
 * Wrapper único para llamar a /api/* — añade el Authorization: Bearer <id_token>
 * (refrescando la sesión si hace falta) y limpia la sesión local si la API
 * devuelve 401/403 (token inválido pese al refresco, o cuenta ya no vale).
 */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const idToken = await getValidIdToken();
  const headers = new Headers(init?.headers);
  headers.set('Content-Type', 'application/json');
  if (idToken) headers.set('Authorization', `Bearer ${idToken}`);

  const res = await fetch(path, { ...init, headers });

  if (res.status === 401 || res.status === 403) {
    clearSession();
  }

  return res;
}
