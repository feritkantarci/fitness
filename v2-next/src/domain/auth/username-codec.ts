const CK1_PREFIX = 'ck1:';
const CK1_MASK = [0x5a, 0x3c, 0x71, 0x19, 0x4e, 0x6b, 0x2d, 0x83] as const;
const URL_SAFE_BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const USERNAME_DOC_ID_RE = /^[a-z0-9._-]{2,40}$/;

const UTF8_ENCODER = new TextEncoder();
const UTF8_DECODER = new TextDecoder('utf-8', { fatal: true });

export function normalizeAuthString(raw: string): string {
  if (!raw) return '';
  return String(raw).trim().replace(/^@+/, '').toLocaleLowerCase('tr-TR').normalize('NFC');
}

export function foldTurkishToAscii(raw: string): string {
  return normalizeAuthString(raw)
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u');
}

export function toUsernameDocId(rawUname: string): string {
  return foldTurkishToAscii(rawUname).replace(/[^a-z0-9._-]/g, '');
}

export function isValidUsernameDocId(uname: string): boolean {
  if (typeof uname !== 'string') return false;
  if (!USERNAME_DOC_ID_RE.test(uname)) return false;
  if (uname === 'admin' || uname === '.' || uname === '..' || /^__.*__$/.test(uname)) {
    return false;
  }
  return true;
}

export function encodeUsernameAuthEmail(email: string): string {
  const norm = String(email || '').trim().toLowerCase();
  if (!norm) return '';

  const rawBytes = UTF8_ENCODER.encode(norm);
  const bytes = new Uint8Array(rawBytes.length);
  for (let i = 0; i < rawBytes.length; i++) {
    const b = rawBytes[i] ?? 0;
    const m = CK1_MASK[i % CK1_MASK.length] ?? 0;
    bytes[i] = (b ^ m) & 0xff;
  }

  let out = CK1_PREFIX;
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const has1 = i + 1 < bytes.length;
    const has2 = i + 2 < bytes.length;
    const b1 = has1 ? (bytes[i + 1] ?? 0) : 0;
    const b2 = has2 ? (bytes[i + 2] ?? 0) : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += URL_SAFE_BASE64.charAt((n >>> 18) & 63) + URL_SAFE_BASE64.charAt((n >>> 12) & 63);
    out += has1 ? URL_SAFE_BASE64.charAt((n >>> 6) & 63) : '';
    out += has2 ? URL_SAFE_BASE64.charAt(n & 63) : '';
  }
  return out.slice(0, 254);
}

export function decodeUsernameAuthEmail(raw: string): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (!val.startsWith(CK1_PREFIX)) return val.toLowerCase();

  const body = val.slice(CK1_PREFIX.length);
  if (!body) return '';

  const bytes: number[] = [];
  for (let i = 0; i < body.length; i += 4) {
    const ch0 = body[i];
    const ch1 = body[i + 1];
    if (ch0 === undefined || ch1 === undefined) return '';

    const c0 = URL_SAFE_BASE64.indexOf(ch0);
    const c1 = URL_SAFE_BASE64.indexOf(ch1);
    const has2 = i + 2 < body.length;
    const has3 = i + 3 < body.length;
    const c2 = has2 ? URL_SAFE_BASE64.indexOf(body[i + 2] ?? '') : -1;
    const c3 = has3 ? URL_SAFE_BASE64.indexOf(body[i + 3] ?? '') : -1;

    if (c0 < 0 || c1 < 0) return '';
    if (has2 && c2 < 0) return '';
    if (has3 && c3 < 0) return '';

    const n = (c0 << 18) | (c1 << 12) | ((has2 ? c2 : 0) << 6) | (has3 ? c3 : 0);
    bytes.push((n >>> 16) & 0xff);
    if (has2) bytes.push((n >>> 8) & 0xff);
    if (has3) bytes.push(n & 0xff);
  }

  const decoded = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i] ?? 0;
    const m = CK1_MASK[i % CK1_MASK.length] ?? 0;
    decoded[i] = (b ^ m) & 0xff;
  }

  try {
    return UTF8_DECODER.decode(decoded).trim().toLowerCase();
  } catch {
    return '';
  }
}
