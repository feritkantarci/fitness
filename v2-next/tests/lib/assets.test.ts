import { afterEach, describe, it, expect, vi } from 'vitest';
import { resolveAssetUrl, validateAssetBaseUrl } from '@/lib/assets';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('validateAssetBaseUrl', () => {
  it('defaults to https://feritkantarci.github.io/celik-kodu-media/assets when unset', () => {
    vi.stubEnv('NEXT_PUBLIC_ASSET_BASE_URL', '');
    expect(validateAssetBaseUrl()).toBe('https://feritkantarci.github.io/celik-kodu-media/assets');
    expect(validateAssetBaseUrl(undefined)).toBe(
      'https://feritkantarci.github.io/celik-kodu-media/assets'
    );
    expect(validateAssetBaseUrl('   ')).toBe(
      'https://feritkantarci.github.io/celik-kodu-media/assets'
    );
  });

  it('reads NEXT_PUBLIC_ASSET_BASE_URL when raw argument is omitted', () => {
    vi.stubEnv('NEXT_PUBLIC_ASSET_BASE_URL', 'https://media.fitness.kantarci.io/');
    expect(validateAssetBaseUrl()).toBe('https://media.fitness.kantarci.io');
  });

  it('allows http://localhost for local development and https:// in production', () => {
    expect(validateAssetBaseUrl('http://localhost:3000/assets')).toBe('http://localhost:3000/assets');
    expect(validateAssetBaseUrl('http://127.0.0.1:8080/assets/')).toBe('http://127.0.0.1:8080/assets');
    expect(validateAssetBaseUrl('http://[::1]:3000/assets/')).toBe('http://[::1]:3000/assets');
    expect(validateAssetBaseUrl('https://media.fitness.kantarci.io/')).toBe('https://media.fitness.kantarci.io');
  });

  it('rejects non-https remote hosts, dangerous schemes, wildcards, query/hash, and credentials', () => {
    expect(() => validateAssetBaseUrl('javascript:alert(1)')).toThrow();
    expect(() => validateAssetBaseUrl('data:text/html,hi')).toThrow();
    expect(() => validateAssetBaseUrl('file:///etc/passwd')).toThrow();
    expect(() => validateAssetBaseUrl('http://media.fitness.kantarci.io/assets')).toThrow();
    expect(() => validateAssetBaseUrl('https://*.fitness.kantarci.io/assets')).toThrow();
    expect(() => validateAssetBaseUrl('https://user:pass@media.fitness.kantarci.io/assets')).toThrow();
    expect(() => validateAssetBaseUrl('https://token@media.fitness.kantarci.io/assets')).toThrow();
    expect(() => validateAssetBaseUrl('https://media.fitness.kantarci.io/assets?foo=1')).toThrow();
    expect(() => validateAssetBaseUrl('https://media.fitness.kantarci.io/assets#top')).toThrow();
    expect(() => validateAssetBaseUrl('https://fitness.kantarci.io/../secret')).toThrow();
    expect(() => validateAssetBaseUrl('not-a-valid-url')).toThrow();
  });
});

describe('resolveAssetUrl', () => {
  it('normalizes trailing and leading slashes without double slashes', () => {
    expect(resolveAssetUrl('/exercises/db_press.webp', 'https://media.fitness.kantarci.io/')).toBe(
      'https://media.fitness.kantarci.io/exercises/db_press.webp'
    );
    expect(resolveAssetUrl('assets/diagrams/seq.svg', 'https://fitness.kantarci.io/assets')).toBe(
      'https://fitness.kantarci.io/assets/diagrams/seq.svg'
    );
  });

  it('strips redundant leading assets/ only when baseUrl ends with /assets segment', () => {
    expect(resolveAssetUrl('/assets/diagrams/seq.svg', 'https://fitness.kantarci.io/assets/')).toBe(
      'https://fitness.kantarci.io/assets/diagrams/seq.svg'
    );
    expect(resolveAssetUrl('assets/diagrams/seq.svg', 'https://media.fitness.kantarci.io')).toBe(
      'https://media.fitness.kantarci.io/assets/diagrams/seq.svg'
    );
    expect(resolveAssetUrl('assets-extra/seq.svg', 'https://fitness.kantarci.io/assets')).toBe(
      'https://fitness.kantarci.io/assets/assets-extra/seq.svg'
    );
    expect(resolveAssetUrl('assets/diagrams/seq.svg', 'https://fitness.kantarci.io/my-assets')).toBe(
      'https://fitness.kantarci.io/my-assets/assets/diagrams/seq.svg'
    );
  });

  it('rejects directory traversal and dangerous protocols (Review Focus #4)', () => {
    expect(() => resolveAssetUrl('../secret.env', 'https://media.fitness.kantarci.io')).toThrow();
    expect(() => resolveAssetUrl('javascript:alert(1)', 'https://media.fitness.kantarci.io')).toThrow();
    expect(() => resolveAssetUrl('data:text/html,hi', 'https://media.fitness.kantarci.io')).toThrow();
    expect(() => validateAssetBaseUrl('javascript:alert(1)')).toThrow();
  });

  it('rejects encoded traversal, backslash traversal, protocol-relative URLs, empty paths, and schemes', () => {
    const base = 'https://media.fitness.kantarci.io';
    expect(() => resolveAssetUrl('', base)).toThrow();
    expect(() => resolveAssetUrl('   ', base)).toThrow();
    expect(() => resolveAssetUrl('assets/', 'https://fitness.kantarci.io/assets')).toThrow();
    expect(() => resolveAssetUrl('file:///etc/passwd', base)).toThrow();
    expect(() => resolveAssetUrl('https://evil.com/x.webp', base)).toThrow();
    expect(() => resolveAssetUrl('//evil.com/x.webp', base)).toThrow();
    expect(() => resolveAssetUrl('javascript%3aalert(1)', base)).toThrow();
    expect(() => resolveAssetUrl('exercises/../../secret.env', base)).toThrow();
    expect(() => resolveAssetUrl('exercises/..', base)).toThrow();
    expect(() => resolveAssetUrl('%2e%2e/secret.env', base)).toThrow();
    expect(() => resolveAssetUrl('%2E%2E/secret.env', base)).toThrow();
    expect(() => resolveAssetUrl('%2e./secret.env', base)).toThrow();
    expect(() => resolveAssetUrl('.%2e/secret.env', base)).toThrow();
    expect(() => resolveAssetUrl('%252e%252e/secret.env', base)).toThrow();
    expect(() => resolveAssetUrl('%2e%2e%2fsecret.env', base)).toThrow();
    expect(() => resolveAssetUrl('..\\secret.env', base)).toThrow();
    expect(() => resolveAssetUrl('exercises\\..\\secret.env', base)).toThrow();
    expect(() => resolveAssetUrl('exercises\\db_press.webp', base)).toThrow();
    expect(() => resolveAssetUrl('..%5csecret.env', base)).toThrow();
    expect(() => resolveAssetUrl('%ZZ/invalid.webp', base)).toThrow();
    expect(() => resolveAssetUrl('exercises/db_press.webp\0.png', base)).toThrow();
  });

  it('uses NEXT_PUBLIC_ASSET_BASE_URL or default when baseUrlOverride is omitted', () => {
    vi.stubEnv('NEXT_PUBLIC_ASSET_BASE_URL', '');
    expect(resolveAssetUrl('exercises/db_press.webp')).toBe(
      'https://feritkantarci.github.io/celik-kodu-media/assets/exercises/db_press.webp'
    );

    vi.stubEnv('NEXT_PUBLIC_ASSET_BASE_URL', 'https://cdn.fitness.kantarci.io/media/');
    expect(resolveAssetUrl('/exercises/db_press.webp')).toBe(
      'https://cdn.fitness.kantarci.io/media/exercises/db_press.webp'
    );
  });
});
