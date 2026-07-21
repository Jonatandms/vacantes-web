import { describe, expect, it } from 'vitest';
import { generateCodeChallenge, generateCodeVerifier, generateState } from '../pkce';

describe('generateCodeChallenge', () => {
  it('calcula SHA-256 + base64url del verifier (vector de referencia calculado con node:crypto)', async () => {
    const verifier = 'test-code-verifier-1234567890abcdefghijklmnop';
    const challenge = await generateCodeChallenge(verifier);
    expect(challenge).toBe('825xlyoSamIGLbT_QVgZN5C1W39I4tkRviGtLPk6R-8');
  });

  it('nunca lleva caracteres base64 estándar (+, /, =)', async () => {
    const challenge = await generateCodeChallenge('otro-verifier-cualquiera-1234567890');
    expect(challenge).not.toMatch(/[+/=]/);
  });
});

describe('generateCodeVerifier', () => {
  it('genera una cadena válida según RFC 7636 (43-128 chars, alfabeto permitido)', () => {
    const verifier = generateCodeVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier.length).toBeLessThanOrEqual(128);
    expect(verifier).toMatch(/^[A-Za-z0-9\-._~]+$/);
  });

  it('genera valores distintos en cada llamada', () => {
    expect(generateCodeVerifier()).not.toBe(generateCodeVerifier());
  });
});

describe('generateState', () => {
  it('genera valores distintos en cada llamada', () => {
    expect(generateState()).not.toBe(generateState());
  });
});
