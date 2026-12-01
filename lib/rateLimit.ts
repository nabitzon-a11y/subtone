import 'server-only';
import { HttpError } from './http';

/** 사용자별 분당 요청 제한 (서버 인스턴스 메모리 기준 · 남용 방지용) */
type G = typeof globalThis & { __subtoneRate?: Map<string, number[]> };

export function rateLimit(key: string, perMinute: number) {
  const g = globalThis as G;
  const map = (g.__subtoneRate ??= new Map());
  const nowMs = Date.now();
  const hits = (map.get(key) ?? []).filter((t: number) => nowMs - t < 60_000);
  if (hits.length >= perMinute) {
    throw new HttpError(429, '요청이 너무 잦아요. 잠시 후 다시 시도해 주세요.', 'RATE_LIMITED');
  }
  hits.push(nowMs);
  map.set(key, hits);
}
