import { BridgeHttpError } from './tredict-client';

const GEMINI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const AI_CONFIG_DOC_URL =
  'https://firestore.googleapis.com/v1/projects/fitness-4f427/databases/(default)/documents/app_system/ai_config';

export const GEMINI_CANDIDATE_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
] as const;

export interface GeminiBridgeEnv {
  GEMINI_API_KEY?: string | undefined;
  [key: string]: string | undefined;
}

export function unsealSystemVaultKeyServer(sealed: unknown): string {
  const raw = String(sealed || '').trim();
  if (!raw) return '';
  if (!raw.startsWith('v1:')) return raw;
  const xBytes = Array.from(Buffer.from(raw.slice(3), 'base64'));
  const kBytes = Array.from(Buffer.from('fitness-4f427:celik-kodu-sys-vault-v1', 'utf8'));
  const pBytes = xBytes.map(
    (b, idx) => (b ^ (kBytes[idx % kBytes.length] ?? 0) ^ ((idx * 31 + 17) & 0xff)) & 0xff
  );
  return Buffer.from(pBytes).toString('utf8');
}

export async function resolveCentralGeminiApiKey(
  request: Request,
  env: GeminiBridgeEnv = process.env,
  fetchFn: typeof fetch = globalThis.fetch
): Promise<{ apiKey: string; source: 'user_byok' | 'central_ai_bridge' }> {
  const headerKey = (request.headers.get('x-gemini-key') || '').trim();
  if (headerKey) {
    return { apiKey: headerKey, source: 'user_byok' };
  }

  const envKey = (env.GEMINI_API_KEY || '').trim();
  if (envKey) {
    return { apiKey: envKey, source: 'central_ai_bridge' };
  }

  try {
    const res = await fetchFn(AI_CONFIG_DOC_URL, {
      signal: AbortSignal.timeout(4_000),
    });
    if (!res.ok) {
      return { apiKey: '', source: 'central_ai_bridge' };
    }
    const doc = (await res.json()) as {
      fields?: {
        sealedAiKey?: { stringValue?: string };
        geminiApiKey?: { stringValue?: string };
      };
    } | null;
    const sealed = doc?.fields?.sealedAiKey?.stringValue || '';
    const plain = doc?.fields?.geminiApiKey?.stringValue || '';
    const resolved = (sealed ? unsealSystemVaultKeyServer(sealed) : plain).trim();
    return { apiKey: resolved, source: 'central_ai_bridge' };
  } catch {
    return { apiKey: '', source: 'central_ai_bridge' };
  }
}

export interface GeminiGenerateParams {
  prompt: string;
  systemInstruction?: string;
  maxTokens?: number;
  apiKey: string;
  source: 'user_byok' | 'central_ai_bridge';
  fetchFn?: typeof fetch;
}

export interface GeminiGenerateResult {
  ok: true;
  text: string;
  model: string;
  source: 'user_byok' | 'central_ai_bridge';
}

function extractGeminiResponseText(gData: Record<string, unknown> | null): string {
  if (!gData) return '';

  if (typeof gData.output_text === 'string' && gData.output_text.trim()) {
    return gData.output_text.trim();
  }

  if (Array.isArray(gData.steps)) {
    const stepTexts: string[] = [];
    for (const step of gData.steps) {
      if (!step || typeof step !== 'object') continue;
      const s = step as { type?: unknown; content?: unknown };
      if (s.type !== 'model_output' || !Array.isArray(s.content)) continue;
      for (const block of s.content) {
        if (!block || typeof block !== 'object') continue;
        const b = block as { thought?: unknown; type?: unknown; text?: unknown };
        if (!b.thought && (b.type === 'text' || !b.type) && typeof b.text === 'string') {
          stepTexts.push(b.text);
        }
      }
    }
    const joined = stepTexts.join('').trim();
    if (joined) return joined;
  }

  const candidates = Array.isArray(gData.candidates) ? gData.candidates : [];
  const firstCandidate = candidates[0] as
    | { content?: { parts?: Array<{ thought?: unknown; text?: unknown }> } }
    | undefined;
  const parts = Array.isArray(firstCandidate?.content?.parts)
    ? firstCandidate.content.parts
    : [];

  return parts
    .filter((p) => p && !p.thought && typeof p.text === 'string')
    .map((p) => String(p.text))
    .join('')
    .trim();
}

export async function generateWithGeminiBridge(
  params: GeminiGenerateParams
): Promise<GeminiGenerateResult> {
  const fetchFn = params.fetchFn ?? globalThis.fetch;
  const rawMaxTokens = Number(params.maxTokens);
  const maxTokens = Number.isFinite(rawMaxTokens)
    ? Math.min(65_536, Math.max(64, Math.round(rawMaxTokens)))
    : 32_768;
  const deadline = Date.now() + 11_500;
  let lastErr = 'Gemini yanıt üretemedi.';

  for (const model of GEMINI_CANDIDATE_MODELS) {
    const remMs = deadline - Date.now();
    if (remMs <= 400) {
      lastErr = 'Gemini zaman aşımına uğradı.';
      break;
    }

    const isGemini4 = /^gemini-4-/i.test(model);
    const payload: Record<string, unknown> = {
      model,
      input: params.prompt,
      store: false,
      generation_config: {
        thinking_level: isGemini4 ? 'low' : 'minimal',
        max_output_tokens:
          model === 'gemini-3.1-flash-lite' ? 16_384 : Math.max(32_768, maxTokens),
      },
    };
    if (params.systemInstruction) {
      payload.system_instruction = params.systemInstruction;
    }

    try {
      const gResp = await fetchFn(GEMINI_INTERACTIONS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': params.apiKey,
          'Api-Revision': '2026-05-20',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(Math.min(9_500, Math.max(1_500, remMs))),
      });

      if (!gResp.ok) {
        const errJson = (await gResp.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        lastErr = errJson?.error?.message || `Gemini HTTP ${gResp.status}`;
        if (gResp.status === 401 || gResp.status === 403) {
          throw new BridgeHttpError(lastErr, gResp.status, 'gemini-bridge');
        }
        continue;
      }

      const gData = (await gResp.json()) as Record<string, unknown> | null;
      const text = extractGeminiResponseText(gData);
      if (text) {
        return { ok: true, text, model, source: params.source };
      }

      const errMsg = (gData?.error as { message?: string } | undefined)?.message;
      if (gData?.status === 'failed' && errMsg) {
        lastErr = errMsg;
      }
    } catch (modelErr) {
      if (
        modelErr instanceof BridgeHttpError &&
        (modelErr.statusCode === 401 || modelErr.statusCode === 403)
      ) {
        throw modelErr;
      }
      lastErr = modelErr instanceof Error ? modelErr.message : String(modelErr);
    }
  }

  throw new BridgeHttpError(lastErr, 502, 'gemini-bridge');
}
