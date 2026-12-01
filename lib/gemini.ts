import 'server-only';

/**
 * Gemini REST 헬퍼 (VeriLens 에서 검증된 동적 모델 탐색 + 폴백 패턴)
 *  - JSON 응답 강제(responseMimeType), 출력 토큰 상한으로 원가 고정
 *  - 이미지는 클라이언트에서 WebP 로 압축된 base64 만 받으며 서버에 저장하지 않음
 */

const API = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash'];

type G = typeof globalThis & { __subtoneModels?: { at: number; list: string[] } };

export function geminiKey(): string | null {
  return process.env.GEMINI_API_KEY?.trim() || null;
}

export function aiMode(): 'gemini' | 'engine' {
  return geminiKey() ? 'gemini' : 'engine';
}

async function listModels(apiKey: string): Promise<string[]> {
  const g = globalThis as G;
  if (g.__subtoneModels && Date.now() - g.__subtoneModels.at < 3600_000) return g.__subtoneModels.list;
  let list = DEFAULT_MODELS;
  try {
    const res = await fetch(`${API}/models?key=${encodeURIComponent(apiKey)}`, { signal: AbortSignal.timeout(5_000) });
    if (res.ok) {
      const json = (await res.json()) as { models?: Array<{ name?: string; supportedGenerationMethods?: string[] }> };
      const found = (json.models ?? [])
        .filter(
          (m) =>
            m.name &&
            m.name.includes('flash') &&
            !/tts|image|audio|live|thinking/.test(m.name) &&
            m.supportedGenerationMethods?.includes('generateContent'),
        )
        .map((m) => m.name!.replace(/^models\//, ''))
        // lite(저원가) 우선
        .sort((a, b) => Number(b.includes('lite')) - Number(a.includes('lite')) || b.localeCompare(a));
      list = [...new Set([...found, ...DEFAULT_MODELS])].slice(0, 4);
    }
  } catch {
    /* 기본 목록 사용 */
  }
  g.__subtoneModels = { at: Date.now(), list };
  return list;
}

export interface GeminiInput {
  system: string;
  text: string;
  image?: { mime: string; base64: string };
  maxOutputTokens?: number;
  temperature?: number;
}

/** JSON 객체를 반환. 실패 시 null (호출자가 내장 엔진으로 폴백) */
export async function generateJson<T>(input: GeminiInput): Promise<T | null> {
  const apiKey = geminiKey();
  if (!apiKey) return null;

  const parts: Array<Record<string, unknown>> = [{ text: input.text }];
  if (input.image) parts.push({ inline_data: { mime_type: input.image.mime, data: input.image.base64 } });

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: input.system }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: input.temperature ?? 0.7,
      maxOutputTokens: input.maxOutputTokens ?? 900,
    },
  });

  for (const model of await listModels(apiKey)) {
    try {
      const res = await fetch(`${API}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      const raw = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim();
      if (!raw) continue;
      const cleaned = raw.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
      return JSON.parse(cleaned) as T;
    } catch {
      /* 다음 모델 시도 */
    }
  }
  return null;
}
