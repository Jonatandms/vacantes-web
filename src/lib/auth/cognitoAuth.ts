import { generateCodeChallenge, generateCodeVerifier, generateState } from './pkce';

const CLIENT_ID = import.meta.env.VITE_COGNITO_CLIENT_ID;
const DOMAIN = import.meta.env.VITE_COGNITO_DOMAIN;

const PKCE_STORAGE_KEY = 'vacantes-web:auth:pkce';
const EXCHANGING_STORAGE_KEY = 'vacantes-web:auth:exchanging';
const TOKENS_STORAGE_KEY = 'vacantes-web:auth:tokens';

/** Refrescar un poco antes de que caduque de verdad, para no quedarnos justos a mitad de una petición. */
const REFRESH_MARGIN_MS = 2 * 60 * 1000;

interface PkceState {
  codeVerifier: string;
  state: string;
}

interface StoredTokens {
  idToken: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number; // epoch ms
}

interface TokenResponse {
  id_token: string;
  access_token: string;
  refresh_token?: string;
  expires_in: number;
}

function redirectUri(): string {
  return window.location.origin;
}

function getStoredTokens(): StoredTokens | null {
  const raw = localStorage.getItem(TOKENS_STORAGE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredTokens;
  } catch {
    return null;
  }
}

function setStoredTokens(tokens: StoredTokens): void {
  localStorage.setItem(TOKENS_STORAGE_KEY, JSON.stringify(tokens));
}

function clearStoredTokens(): void {
  localStorage.removeItem(TOKENS_STORAGE_KEY);
}

function tokensFromResponse(response: TokenResponse, previousRefreshToken?: string): StoredTokens {
  return {
    idToken: response.id_token,
    accessToken: response.access_token,
    // Cognito no siempre devuelve un refresh_token nuevo al refrescar — conservamos el anterior si falta.
    refreshToken: response.refresh_token ?? previousRefreshToken ?? '',
    expiresAt: Date.now() + response.expires_in * 1000,
  };
}

/** Redirige a Hosted UI para iniciar sesión (registro incluido: Cognito muestra ambas pestañas). */
export async function redirectToLogin(): Promise<void> {
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const state = generateState();
  sessionStorage.setItem(PKCE_STORAGE_KEY, JSON.stringify({ codeVerifier, state } satisfies PkceState));

  const url = new URL(`${DOMAIN}/oauth2/authorize`);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', CLIENT_ID);
  url.searchParams.set('redirect_uri', redirectUri());
  url.searchParams.set('scope', 'openid email');
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('code_challenge', codeChallenge);
  url.searchParams.set('state', state);
  window.location.assign(url.toString());
}

export function logout(): void {
  clearStoredTokens();
  const url = new URL(`${DOMAIN}/logout`);
  url.searchParams.set('client_id', CLIENT_ID);
  url.searchParams.set('logout_uri', redirectUri());
  window.location.assign(url.toString());
}

async function exchangeCodeForTokens(code: string, codeVerifier: string): Promise<StoredTokens | null> {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    client_id: CLIENT_ID,
    code,
    redirect_uri: redirectUri(),
    code_verifier: codeVerifier,
  });
  const res = await fetch(`${DOMAIN}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) return null;
  const data = (await res.json()) as TokenResponse;
  return tokensFromResponse(data);
}

async function refreshTokens(refreshToken: string): Promise<StoredTokens | null> {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: CLIENT_ID,
    refresh_token: refreshToken,
  });
  try {
    const res = await fetch(`${DOMAIN}/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as TokenResponse;
    return tokensFromResponse(data, refreshToken);
  } catch {
    return null;
  }
}

/**
 * Se llama una vez al arrancar la app. Si venimos de Hosted UI (?code=...&state=...),
 * canjea el código por tokens; si no, comprueba si ya hay sesión guardada. Devuelve
 * si el usuario queda autenticado tras la llamada.
 *
 * Protegido contra: recarga con un ?code= ya usado (se prioriza la sesión ya guardada),
 * doble ejecución por StrictMode (flag en sessionStorage mientras el canje está en curso).
 */
export async function initAuth(): Promise<boolean> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code');
  const state = params.get('state');

  if (code && state) {
    const existing = getStoredTokens();
    if (existing && existing.expiresAt > Date.now()) {
      // Ya había sesión válida (p.ej. recarga tras el canje, antes de limpiar la URL) — no reintentar.
      window.history.replaceState({}, '', window.location.pathname);
      return true;
    }

    if (sessionStorage.getItem(EXCHANGING_STORAGE_KEY) === code) {
      // Ya hay un canje de este mismo code en curso (StrictMode monta el efecto dos veces) — no duplicar.
      return false;
    }
    sessionStorage.setItem(EXCHANGING_STORAGE_KEY, code);

    const pkceRaw = sessionStorage.getItem(PKCE_STORAGE_KEY);
    const pkce = pkceRaw ? (JSON.parse(pkceRaw) as PkceState) : null;
    window.history.replaceState({}, '', window.location.pathname);

    if (!pkce || pkce.state !== state) {
      sessionStorage.removeItem(EXCHANGING_STORAGE_KEY);
      return false; // state no coincide o no hay code_verifier guardado — no seguimos, posible CSRF o code caducado/reutilizado
    }

    const tokens = await exchangeCodeForTokens(code, pkce.codeVerifier);
    sessionStorage.removeItem(PKCE_STORAGE_KEY);
    sessionStorage.removeItem(EXCHANGING_STORAGE_KEY);
    if (!tokens) return false; // code inválido/caducado (invalid_grant) — se trata como "no autenticado", no como error fatal
    setStoredTokens(tokens);
    return true;
  }

  return (await getValidIdToken()) !== null;
}

/** Token listo para usar en Authorization: Bearer — refresca si hace falta, null si no hay sesión válida. */
export async function getValidIdToken(): Promise<string | null> {
  const tokens = getStoredTokens();
  if (!tokens) return null;

  if (tokens.expiresAt - REFRESH_MARGIN_MS > Date.now()) {
    return tokens.idToken;
  }

  if (!tokens.refreshToken) {
    clearStoredTokens();
    return null;
  }

  const refreshed = await refreshTokens(tokens.refreshToken);
  if (!refreshed) {
    clearStoredTokens();
    return null;
  }
  setStoredTokens(refreshed);
  return refreshed.idToken;
}

export function clearSession(): void {
  clearStoredTokens();
}
