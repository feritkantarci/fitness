/**
 * Masks API keys, bearer/basic auth tokens, and sensitive query/form parameters
 * before returning or logging any bridge error message.
 */
export function maskGatewayErrorText(raw: unknown): string {
  let s = String(raw ?? '');
  if (!s) return '';

  s = s.replace(
    /(^|[^a-zA-Z0-9])((?:key|api_key|apikey|gemini_api_key|token|access_token|refresh_token|tredict_token|intervals_token|secret|client_secret|password)=)[^&\s]+/gi,
    '$1$2[GİZLİ]'
  );
  s = s.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[GEMINI_ANAHTARI_GİZLİ]');
  s = s.replace(/sk-[0-9A-Za-z_-]{10,}/g, '[API_ANAHTARI_GİZLİ]');
  s = s.replace(/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{6,}/gi, '[YETKİ_ANAHTARI_GİZLİ]');

  return s;
}
