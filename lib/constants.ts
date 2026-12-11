/**
 * SubTone 운영 규칙 상수 (서버·클라이언트 공용)
 */

import type { Lang } from '@/types';

export const LANGS: readonly Lang[] = ['ko', 'en', 'ja', 'zh', 'vi', 'es'] as const;

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v);
}

export function parseLang(v: unknown, fallback: Lang = 'ko'): Lang {
  return isLang(v) ? v : fallback;
}

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? 'SubTone';

export const DEMO_MODE_ALLOWED = process.env.NEXT_PUBLIC_ALLOW_DEMO_MODE !== 'false';
export const PI_SANDBOX = process.env.NEXT_PUBLIC_PI_SANDBOX !== 'false';

/** 구독 (Pro 패스) */
export const PASS = {
  PRICE_PI: 1,
  PERIOD_DAYS: 30,
  /** 만료 며칠 전부터 갱신 배너를 보여줄지 */
  RENEW_NUDGE_DAYS: 3,
} as const;

/** 해독 쿼터 · 원가 방어 */
export const QUOTA = {
  FREE_DAILY: 2,
  PRO_DAILY: 15,
  /** 투표 N개마다 무료 해독 +1 */
  VOTES_PER_BONUS: 3,
  MAX_BONUS: 3,
  /** 무료 사용자가 고민을 민심 법정에 올리려면 오늘 먼저 해야 하는 투표 수 */
  VOTES_TO_POST: 3,
  /** 1분당 최대 해독 요청 (사용자별) */
  PER_MINUTE: 3,
  MAX_TEXT_CHARS: 1500,
  /** 클라이언트 압축 후 이미지 최대 바이트 (base64 기준) */
  MAX_IMAGE_B64: 400_000,
} as const;

/** 관계 기억 금고 */
export const VAULT = {
  FREE_SLOTS: 1,
  PRO_SLOTS: 3,
  HISTORY_KEEP: 12,
} as const;

/** 페르소나 잠금 기간 */
export const PERSONA_LOCK_DAYS = 90;

/** 실제 투표가 이 수 미만이면 AI 예측을 함께 보여줌 */
export const MIN_REAL_VOTES_FOR_TRUST = 10;

/** 신고 누적 시 자동 격리 */
export const REPORT_QUARANTINE = 3;

/** 눈치 지수 등급 */
export const SENSE_TIERS = [
  { tier: 'Master', min: 800 },
  { tier: 'Platinum', min: 500 },
  { tier: 'Gold', min: 250 },
  { tier: 'Silver', min: 100 },
  { tier: 'Bronze', min: 0 },
] as const;

export function roundPi(value: number): number {
  return Math.round(value * 1e7) / 1e7;
}

/** KST 기준 날짜 키 (YYYY-MM-DD) */
export function dayKey(d = new Date()): string {
  return new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 10);
}
