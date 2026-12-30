import { describe, it, expect } from 'vitest';
import { buildContentSecurityPolicy, getSecurityHeaders } from '@/lib/security-headers';

describe('security headers & CSP', () => {
  it('forbids wildcard hosts and wasm-unsafe-eval in Phases 0-7', () => {
    const csp = buildContentSecurityPolicy({ assetBaseUrl: 'https://media.fitness.kantarci.io' });
    expect(csp).not.toMatch(/https:\/\/\*/);
    expect(csp).not.toMatch(/\s\*\s/);
    expect(csp).not.toContain('wasm-unsafe-eval');
    expect(csp).toContain('https://media.fitness.kantarci.io');
    expect(csp).toContain('https://feritkantarci.github.io');
    expect(csp).toContain('https://firestore.googleapis.com');
    expect(csp).toContain('https://identitytoolkit.googleapis.com');
    expect(csp).toContain('https://accounts.google.com');
  });

  it('includes nosniff and strict-origin-when-cross-origin headers', () => {
    const headers = getSecurityHeaders();
    const map = Object.fromEntries(headers.map((h) => [h.key.toLowerCase(), h.value]));
    expect(map['x-content-type-options']).toBe('nosniff');
    expect(map['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(map['content-security-policy']).toBeTruthy();
  });

  it('ignores non-https assetBaseUrl in img-src except localhost', () => {
    const csp = buildContentSecurityPolicy({ assetBaseUrl: 'javascript:alert(1)' });
    expect(csp).not.toContain('javascript:');
  });

  it('includes local Firebase emulator origins in connect-src only when useEmulator is true', () => {
    const defaultCsp = buildContentSecurityPolicy();
    expect(defaultCsp).not.toContain('http://127.0.0.1:9099');
    expect(defaultCsp).not.toContain('http://127.0.0.1:8080');

    const emulatorCsp = buildContentSecurityPolicy({ useEmulator: true });
    expect(emulatorCsp).toContain('http://127.0.0.1:9099');
    expect(emulatorCsp).toContain('http://127.0.0.1:8080');
  });

  it('reads NEXT_PUBLIC_USE_FIREBASE_EMULATOR in getSecurityHeaders when useEmulator option is omitted', () => {
    const prev = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR;
    try {
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR = 'true';
      const headers = getSecurityHeaders();
      const csp = headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
      expect(csp).toContain('http://127.0.0.1:9099');
      expect(csp).toContain('http://127.0.0.1:8080');

      const disabledHeaders = getSecurityHeaders({ useEmulator: false });
      const disabledCsp =
        disabledHeaders.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
      expect(disabledCsp).not.toContain('http://127.0.0.1:9099');
      expect(disabledCsp).not.toContain('http://127.0.0.1:8080');
    } finally {
      if (prev === undefined) {
        delete process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR;
      } else {
        process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR = prev;
      }
    }
  });
});
