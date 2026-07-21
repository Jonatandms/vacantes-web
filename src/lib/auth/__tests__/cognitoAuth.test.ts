import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateCodeChallenge, generateCodeVerifier, generateState } from '../pkce';

async function freshModule() {
  vi.resetModules();
  return import('../cognitoAuth');
}

function setUrl(search: string) {
  window.history.pushState({}, '', `/${search}`);
}

const TOKENS_KEY = 'vacantes-web:auth:tokens';
const PKCE_KEY = 'vacantes-web:auth:pkce';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  setUrl('');
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getValidIdToken', () => {
  it('devuelve null si no hay sesión guardada', async () => {
    const { getValidIdToken } = await freshModule();
    expect(await getValidIdToken()).toBeNull();
  });

  it('devuelve el idToken guardado si todavía no está cerca de caducar', async () => {
    localStorage.setItem(
      TOKENS_KEY,
      JSON.stringify({ idToken: 'id-1', accessToken: 'access-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 60 * 60 * 1000 }),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { getValidIdToken } = await freshModule();
    expect(await getValidIdToken()).toBe('id-1');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refresca cuando el token está a punto de caducar, y guarda los tokens nuevos', async () => {
    localStorage.setItem(
      TOKENS_KEY,
      JSON.stringify({ idToken: 'id-viejo', accessToken: 'access-viejo', refreshToken: 'refresh-1', expiresAt: Date.now() + 1000 }),
    );
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id_token: 'id-nuevo', access_token: 'access-nuevo', expires_in: 3600 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { getValidIdToken } = await freshModule();
    const token = await getValidIdToken();

    expect(token).toBe('id-nuevo');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const stored = JSON.parse(localStorage.getItem(TOKENS_KEY)!);
    expect(stored.idToken).toBe('id-nuevo');
    // Cognito no siempre devuelve refresh_token nuevo — se conserva el anterior.
    expect(stored.refreshToken).toBe('refresh-1');
  });

  it('si el refresco falla, limpia la sesión y devuelve null', async () => {
    localStorage.setItem(
      TOKENS_KEY,
      JSON.stringify({ idToken: 'id-viejo', accessToken: 'access-viejo', refreshToken: 'refresh-1', expiresAt: Date.now() + 1000 }),
    );
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));

    const { getValidIdToken } = await freshModule();
    expect(await getValidIdToken()).toBeNull();
    expect(localStorage.getItem(TOKENS_KEY)).toBeNull();
  });
});

describe('initAuth', () => {
  it('sin sesión guardada y sin ?code= en la URL, devuelve false', async () => {
    const { initAuth } = await freshModule();
    expect(await initAuth()).toBe(false);
  });

  it('con una sesión válida ya guardada, devuelve true sin llamar a fetch', async () => {
    localStorage.setItem(
      TOKENS_KEY,
      JSON.stringify({ idToken: 'id-1', accessToken: 'access-1', refreshToken: 'refresh-1', expiresAt: Date.now() + 60 * 60 * 1000 }),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { initAuth } = await freshModule();
    expect(await initAuth()).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('con ?code=&state= válidos (coincide con el guardado por redirectToLogin), canjea y guarda tokens', async () => {
    const verifier = generateCodeVerifier();
    const challenge = await generateCodeChallenge(verifier);
    void challenge; // el challenge viaja en la URL de authorize, no hace falta aquí
    const state = generateState();
    sessionStorage.setItem(PKCE_KEY, JSON.stringify({ codeVerifier: verifier, state }));
    setUrl(`?code=abc123&state=${state}`);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id_token: 'id-nuevo', access_token: 'access-nuevo', refresh_token: 'refresh-nuevo', expires_in: 3600 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { initAuth } = await freshModule();
    expect(await initAuth()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const stored = JSON.parse(localStorage.getItem(TOKENS_KEY)!);
    expect(stored.idToken).toBe('id-nuevo');
    expect(sessionStorage.getItem(PKCE_KEY)).toBeNull();
    // La URL debe quedar limpia de ?code=/&state= tras el canje.
    expect(window.location.search).toBe('');
  });

  it('si el state no coincide (posible CSRF), no canjea y devuelve false', async () => {
    sessionStorage.setItem(PKCE_KEY, JSON.stringify({ codeVerifier: 'x', state: 'state-esperado' }));
    setUrl('?code=abc123&state=state-distinto');

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const { initAuth } = await freshModule();
    expect(await initAuth()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('si el canje falla (code caducado/reutilizado), se trata como no autenticado, no como error fatal', async () => {
    const state = generateState();
    sessionStorage.setItem(PKCE_KEY, JSON.stringify({ codeVerifier: 'x', state }));
    setUrl(`?code=abc123&state=${state}`);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));

    const { initAuth } = await freshModule();
    await expect(initAuth()).resolves.toBe(false);
  });
});
