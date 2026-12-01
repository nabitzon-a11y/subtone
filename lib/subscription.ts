/**
 * 구독 어댑터 (PiRC2 대비 설계)
 *
 * PiRC2 는 Soroban 기반 정기구독 계약 표준(허용 한도 · 주기별 인출 · 해지)입니다.
 * 현재 Pi SDK 에 공개 클라이언트 훅이 확정되지 않아, 심사 중 실패 위험이 없는
 * U2A 30일 패스(Pi.createPayment)로 동작하고, 같은 인터페이스로 PiRC2 어댑터를 끼울 수 있게 했습니다.
 */

export interface SubscriptionAdapter {
  readonly kind: 'u2a_pass' | 'pirc2';
  /** 현재 만료 시각에서 periodDays 만큼 연장한 새 만료 시각 (남은 기간은 보존) */
  extend(currentExpiresAt: string | undefined, periodDays: number): string;
}

/** 운영 중: 사용자가 매번 직접 서명하는 30일 패스 (원치 않는 자동 결제 없음) */
export const u2aPassAdapter: SubscriptionAdapter = {
  kind: 'u2a_pass',
  extend(currentExpiresAt, periodDays) {
    const base = Math.max(Date.now(), currentExpiresAt ? Date.parse(currentExpiresAt) || 0 : 0);
    return new Date(base + periodDays * 86_400_000).toISOString();
  },
};

/**
 * PiRC2 온체인 어댑터 (공개 SDK 훅 확정 시 교체)
 *  authorizeAllowance → executeEpochCharge → revokeAllowance 로 매핑 예정.
 *  기간 계산 규칙은 U2A 패스와 동일하게 유지해 UI·API 변경이 필요 없습니다.
 */
export const pirc2Adapter: SubscriptionAdapter = {
  kind: 'pirc2',
  extend: u2aPassAdapter.extend,
};

export const activeSubscriptionAdapter: SubscriptionAdapter = u2aPassAdapter;
