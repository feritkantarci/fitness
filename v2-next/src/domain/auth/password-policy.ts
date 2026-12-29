import { foldTurkishToAscii, normalizeAuthString } from './username-codec';

export interface PasswordSecurityContext {
  username?: string;
  name?: string;
  email?: string;
}

export interface PasswordSecurityResult {
  isValid: boolean;
  reason: string;
  strengthLevel: 'weak' | 'medium' | 'strong';
  hasMinLength: boolean;
  hasLetterAndNumber: boolean;
  isUnpredictable: boolean;
  score: number;
  levelLabel: 'Zayıf' | 'Geliştirilmeli' | 'Yeterli' | 'Güçlü' | 'Çok Güçlü';
}

const COMMON_WEAK_PASSWORDS_SET = new Set([
  '123',
  '1234',
  '12345',
  '12345678',
  '123456789',
  '87654321',
  '111111',
  '11111111',
  '000000',
  '00000000',
  '22222222',
  '33333333',
  '44444444',
  '55555555',
  '66666666',
  '77777777',
  '88888888',
  '99999999',
  'password',
  'password1',
  'password123',
  'pass1234',
  'qwerty',
  'qwerty123',
  'qwerty1234',
  'qwertyui',
  'asdfgh',
  'asdfghjk',
  'asdf1234',
  'zxcvbnm',
  'admin',
  'admin123',
  'admin1234',
  'celik',
  'celik123',
  'celikkodu',
  'celikkodu123',
  'sanane',
  'sanane123',
  'deneme',
  'deneme123',
  'fitness',
  'fitness123',
  'sporcu123',
  'turkiye123',
  'istanbul34',
]);

function hasSequentialRun(input: string, minRun = 4): boolean {
  const s = foldTurkishToAscii(input);
  if (s.length < minRun) return false;

  let asc = 1;
  let desc = 1;
  for (let i = 1; i < s.length; i++) {
    const prev = s.charCodeAt(i - 1);
    const curr = s.charCodeAt(i);
    const isNumPrev = prev >= 48 && prev <= 57;
    const isNumCurr = curr >= 48 && curr <= 57;
    const isAlphaPrev = prev >= 97 && prev <= 122;
    const isAlphaCurr = curr >= 97 && curr <= 122;

    if ((isNumPrev && isNumCurr) || (isAlphaPrev && isAlphaCurr)) {
      const isAscWrap = isNumPrev && prev === 57 && curr === 48;
      const isDescWrap = isNumPrev && prev === 48 && curr === 57;
      asc = curr - prev === 1 || isAscWrap ? asc + 1 : 1;
      desc = prev - curr === 1 || isDescWrap ? desc + 1 : 1;
      if (asc >= minRun || desc >= minRun) return true;
    } else {
      asc = 1;
      desc = 1;
    }
  }
  return false;
}

function collectPersonalTokens(context: PasswordSecurityContext): string[] {
  const tokens = new Set<string>();
  const addCandidate = (raw: string | undefined) => {
    if (!raw) return;
    const norm = normalizeAuthString(raw);
    const ascii = foldTurkishToAscii(raw);
    if (norm.length >= 3) tokens.add(norm);
    if (ascii.length >= 3) tokens.add(ascii);
  };

  addCandidate(context.username);
  const firstWord = String(context.name || '').trim().split(/\s+/)[0] ?? '';
  addCandidate(firstWord);
  const emailLocal = String(context.email || '').split('@')[0] ?? '';
  addCandidate(emailLocal);

  return [...tokens];
}

export function evaluatePasswordSecurity(
  password: string,
  context?: PasswordSecurityContext
): PasswordSecurityResult {
  const pwd = String(password || '').trim();
  const lower = pwd.toLocaleLowerCase('tr-TR').normalize('NFC');
  const asciiLower = foldTurkishToAscii(pwd);

  const hasMinLength = pwd.length >= 8;
  const hasLetter = /[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(pwd);
  const hasNumber = /[0-9]/.test(pwd);
  const hasLetterAndNumber = hasLetter && hasNumber;
  const hasUpperAndLower = /[a-zçğıöşü]/.test(pwd) && /[A-ZÇĞİÖŞÜ]/.test(pwd);
  const hasSymbol = /[^a-zA-Z0-9çğıöşüÇĞİÖŞÜ\s]/.test(pwd);

  let isUnpredictable = pwd.length > 0;
  let weakReason = '';

  if (COMMON_WEAK_PASSWORDS_SET.has(lower) || COMMON_WEAK_PASSWORDS_SET.has(asciiLower)) {
    isUnpredictable = false;
    weakReason = 'Çok yaygın kullanılan kolay bir şifre seçtiniz.';
  } else if (/(.)\1{4,}/.test(lower) || /(.)\1{4,}/.test(asciiLower)) {
    isUnpredictable = false;
    weakReason = 'Tekrarlayan aynı karakterlerden oluşan şifre kullanılamaz.';
  } else if (hasSequentialRun(pwd, 4)) {
    isUnpredictable = false;
    weakReason = 'Ardışık sıralı harf veya rakam dizisi kullanılamaz.';
  }

  if (isUnpredictable && context) {
    const tokens = collectPersonalTokens(context);
    for (const tk of tokens) {
      if (lower.includes(tk) || asciiLower.includes(tk)) {
        isUnpredictable = false;
        weakReason = 'Şifreniz kullanıcı adınız, isminiz veya e-posta bilginizi içeremez.';
        break;
      }
    }
  }

  const isValid = hasMinLength && hasLetterAndNumber && isUnpredictable;

  let score = 0;
  if (hasMinLength) score += 1;
  if (pwd.length >= 10) score += 1;
  if (hasLetterAndNumber) score += 1;
  if (isUnpredictable && pwd.length >= 6) score += 1;
  if (hasUpperAndLower || hasSymbol) score += 1;

  let levelLabel: PasswordSecurityResult['levelLabel'] = 'Zayıf';
  if (isValid) {
    levelLabel = score >= 5 ? 'Çok Güçlü' : score >= 4 ? 'Güçlü' : 'Yeterli';
  } else if (pwd.length >= 5) {
    levelLabel = 'Geliştirilmeli';
  }

  const strengthLevel: PasswordSecurityResult['strengthLevel'] = !isValid
    ? 'weak'
    : score >= 4
      ? 'strong'
      : 'medium';

  let reason = 'Şifre güvenlik kriterlerini karşılıyor.';
  if (!hasMinLength) {
    reason = 'Şifreniz en az 8 karakter uzunluğunda olmalıdır.';
  } else if (!hasLetterAndNumber) {
    reason = 'Şifreniz en az 1 harf ve 1 rakam içermelidir.';
  } else if (!isUnpredictable) {
    reason = weakReason || 'Bu şifre çok kolay tahmin edilebilir düzeyde.';
  }

  return {
    isValid,
    reason,
    strengthLevel,
    hasMinLength,
    hasLetterAndNumber,
    isUnpredictable,
    score,
    levelLabel,
  };
}
