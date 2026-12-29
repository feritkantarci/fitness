import { describe, it, expect } from 'vitest';
import { evaluatePasswordSecurity } from '@/domain/auth/password-policy';

describe('evaluatePasswordSecurity', () => {
  it('rejects passwords shorter than 8 characters', () => {
    for (const pwd of ['', 'Ab1!', 'ab12345']) {
      const res = evaluatePasswordSecurity(pwd);
      expect(res.isValid).toBe(false);
      expect(res.strengthLevel).toBe('weak');
      expect(res.reason).toContain('8 karakter');
    }
  });

  it('rejects passwords missing a letter or missing a digit', () => {
    const noDigit = evaluatePasswordSecurity('StrongPass!');
    expect(noDigit.isValid).toBe(false);
    expect(noDigit.strengthLevel).toBe('weak');

    const noLetter = evaluatePasswordSecurity('92837465');
    expect(noLetter.isValid).toBe(false);
    expect(noLetter.strengthLevel).toBe('weak');
  });

  it('rejects common weak passwords', () => {
    for (const pwd of ['12345678', 'password1', 'qwerty123', 'celikkodu123', 'istanbul34']) {
      const res = evaluatePasswordSecurity(pwd);
      expect(res.isValid).toBe(false);
      expect(res.strengthLevel).toBe('weak');
    }
  });

  it('rejects repeated character runs anywhere in the password', () => {
    for (const pwd of ['aaaaa123', 'AAAAAAAA1', 'zx99999k', 'Aaaaa123']) {
      const res = evaluatePasswordSecurity(pwd);
      expect(res.isValid).toBe(false);
      expect(res.strengthLevel).toBe('weak');
      expect(res.reason).toContain('Tekrarlayan');
    }
  });

  it('rejects 4-character ascending or descending letter/digit sequences', () => {
    for (const pwd of ['abcd1234', '1234abcd', 'dcba9081', '7890kale', 'kale4321', '0987kale']) {
      const res = evaluatePasswordSecurity(pwd);
      expect(res.isValid).toBe(false);
      expect(res.strengthLevel).toBe('weak');
      expect(res.reason).toContain('Ardışık');
    }
  });

  it('rejects passwords containing personal info substrings (username, first name, email local-part)', () => {
    const ctx = {
      username: 'muratk',
      name: 'Çağrı Yılmaz',
      email: 'kantarci.m@example.com',
    };

    expect(evaluatePasswordSecurity('xMuratK99!', ctx).isValid).toBe(false);
    expect(evaluatePasswordSecurity('Z9!cagri#8', ctx).isValid).toBe(false);
    expect(evaluatePasswordSecurity('pre_kantarci.m7', ctx).isValid).toBe(false);
    expect(evaluatePasswordSecurity('Kantarci2026!', { email: 'kantarci@example.com' }).isValid).toBe(false);
  });

  it('does not falsely block passwords for very short (<3 char) personal tokens', () => {
    const res = evaluatePasswordSecurity('Guc9x!Kaya', { username: 'ab', name: 'A B', email: 'xy@test.com' });
    expect(res.isValid).toBe(true);
    expect(res.strengthLevel).toBe('strong');
  });

  it('accepts valid medium and strong passwords', () => {
    const medium = evaluatePasswordSecurity('kale9x2m');
    expect(medium.isValid).toBe(true);
    expect(medium.strengthLevel).toBe('medium');

    const strong1 = evaluatePasswordSecurity('CelikKodu!9');
    expect(strong1.isValid).toBe(true);
    expect(strong1.strengthLevel).toBe('strong');

    const strong2 = evaluatePasswordSecurity('Kuvvet#2026', {
      username: 'ahmet',
      name: 'Ahmet Demir',
      email: 'ahmet@example.com',
    });
    expect(strong2.isValid).toBe(true);
    expect(strong2.strengthLevel).toBe('strong');
  });
});
