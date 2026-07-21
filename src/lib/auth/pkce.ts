function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

/** Cadena aleatoria válida como code_verifier (RFC 7636: 43-128 chars, [A-Za-z0-9-._~]). */
export function generateCodeVerifier(): string {
  return base64UrlEncode(randomBytes(32));
}

/** SHA-256(code_verifier), en base64url — lo que espera Cognito como code_challenge (S256). */
export async function generateCodeChallenge(verifier: string): Promise<string> {
  const data = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return base64UrlEncode(new Uint8Array(digest));
}

/** Token anti-CSRF para el flujo OAuth (comparado al volver de Hosted UI). */
export function generateState(): string {
  return base64UrlEncode(randomBytes(16));
}
