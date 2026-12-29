import { describe, it, expect } from 'vitest';
import {
  normalizeAuthString,
  toUsernameDocId,
  isValidUsernameDocId,
  encodeUsernameAuthEmail,
  decodeUsernameAuthEmail,
} from '@/domain/auth/username-codec';

// Exact v1 reference implementation copied from js/chiefs/profile-chief.js:1503-1527
function v1EncodeReference(email: string): string {
  const norm = String(email || '').trim().toLowerCase();
  if (!norm) return '';
  const utf8 = unescape(encodeURIComponent(norm));
  const mask = [0x5a, 0x3c, 0x71, 0x19, 0x4e, 0x6b, 0x2d, 0x83];
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const bytes: number[] = [];
  for (let i = 0; i < utf8.length; i++) {
    bytes.push((utf8.charCodeAt(i) ^ (mask[i % mask.length] ?? 0)) & 0xff);
  }
  let out = 'ck1:';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = has2 ? (bytes[i + 2] ?? 0) : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += (chars[(n >>> 18) & 63] ?? '') + (chars[(n >>> 12) & 63] ?? '');
    out += has1 ? (chars[(n >>> 6) & 63] ?? '') : '';
    out += has2 ? (chars[n & 63] ?? '') : '';
  }
  return out.slice(0, 254);
}

describe('username-codec', () => {
  it('normalizes Turkish characters, trims whitespace, and strips leading @', () => {
    expect(normalizeAuthString('  @@İBRAHİM_IŞIK  ')).toBe('ibrahim_ışık');
    expect(normalizeAuthString('ÇAĞRI.ÖŞÜ')).toBe('çağrı.öşü');
    expect(normalizeAuthString('')).toBe('');
  });

  it('folds Turkish letters to ASCII username doc IDs and strips disallowed characters', () => {
    expect(toUsernameDocId('  @İbrahim_IŞIK! ')).toBe('ibrahim_isik');
    expect(toUsernameDocId('ÇAĞRI-ÖŞÜ.99')).toBe('cagri-osu.99');
    expect(toUsernameDocId('ahmet yilmaz')).toBe('ahmetyilmaz');
  });

  it('validates username doc ID rules strictly matching firestore.rules', () => {
    expect(isValidUsernameDocId('ab')).toBe(true);
    expect(isValidUsernameDocId('ahmet.yilmaz_1-2')).toBe(true);
    expect(isValidUsernameDocId('a'.repeat(40))).toBe(true);

    expect(isValidUsernameDocId('admin')).toBe(false);
    expect(isValidUsernameDocId('..')).toBe(false);
    expect(isValidUsernameDocId('__reserved__')).toBe(false);
    expect(isValidUsernameDocId('ali_99')).toBe(true);
    expect(isValidUsernameDocId('a')).toBe(false);
    expect(isValidUsernameDocId('a'.repeat(41))).toBe(false);
    expect(isValidUsernameDocId('Ahmet')).toBe(false);
    expect(isValidUsernameDocId('çağrı')).toBe(false);
    expect(isValidUsernameDocId('@ahmet')).toBe(false);
    expect(isValidUsernameDocId('ahmet yilmaz')).toBe(false);
    expect(isValidUsernameDocId('')).toBe(false);
  });

  it('produces exact byte-compatible v1 ck1: vectors for all base64 tail lengths and UTF-8 emails', () => {
    const samples = [
      'a@b.co', // 6 bytes (mod 3 === 0)
      'a@b.com', // 7 bytes (mod 3 === 1)
      'ab@b.com', // 8 bytes (mod 3 === 2)
      'sporcu.test+1@celikkodu.app',
      '  USER.NAME@Example.COM  ',
      'çağrı@örnek.com',
    ];

    for (const email of samples) {
      const encoded = encodeUsernameAuthEmail(email);
      const expected = v1EncodeReference(email);
      expect(encoded).toBe(expected);
      expect(encoded.startsWith('ck1:')).toBe(true);
      expect(decodeUsernameAuthEmail(encoded)).toBe(email.trim().toLowerCase());
    }

    // Known fixed vector verified with v1 mask [0x5A,0x3C,0x71,0x19,0x4E,0x6B,0x2D,0x83]
    expect(encodeUsernameAuthEmail('ali@test.com')).toBe('ck1:O1AYWToOXvd0Xx50');
    expect(decodeUsernameAuthEmail('ck1:O1AYWToOXvd0Xx50')).toBe('ali@test.com');
  });

  it('handles empty, plaintext legacy, and malformed ck1: inputs safely', () => {
    expect(encodeUsernameAuthEmail('')).toBe('');
    expect(encodeUsernameAuthEmail('   ')).toBe('');
    expect(decodeUsernameAuthEmail('')).toBe('');
    expect(decodeUsernameAuthEmail('Legacy@Example.COM')).toBe('legacy@example.com');
    expect(decodeUsernameAuthEmail('ck1:')).toBe('');
    expect(decodeUsernameAuthEmail('ck1:a')).toBe('');
    expect(decodeUsernameAuthEmail('ck1:ab$$')).toBe('');
    expect(decodeUsernameAuthEmail('ck1:!!!!')).toBe('');
  });
});
