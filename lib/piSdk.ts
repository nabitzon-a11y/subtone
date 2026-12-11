import type { IncompletePaymentResponse, Lang, PaymentCompleteResponse, PaymentsMode, PiAuthResult, PiPaymentDTO, PiSdk, SignInResponse } from '@/types';
import { ApiError, api, setAuthToken } from './apiClient';
import { DEMO_MODE_ALLOWED, PASS, PI_SANDBOX } from './constants';

/**
 * Pi SDK 클라이언트 래퍼 (VeriLens 에서 검증된 로직 재사용)
 *  - pi-sdk.js 는 일반 Chrome 에서도 window.Pi 를 만들므로 UA + iframe 으로 Pi 환경 판별
 *  - 일반 웹에서는 Demo Sandbox Mode(가상 로그인 + Mock 결제)로 자동 전환
 *  - onIncompletePaymentFound 는 앱 로그인 전에 호출되므로 대기열에 넣었다가 로그인 직후 서버로 전송
 */

export const PI_SDK_URL = 'https://sdk.minepi.com/pi-sdk.js';
const SDK_LOAD_TIMEOUT_MS = 8_000;
const AUTH_TIMEOUT_MS = 15_000;
const DEMO_PREF_KEY = 'st_demo_mode';

export type PiEnvironment = 'pi-browser' | 'pi-sandbox' | 'web';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
}

export function detectEnvironment(): PiEnvironment {
  if (typeof window === 'undefined') return 'web';
  if (/PiBrowser/i.test(navigator.userAgent)) return 'pi-browser';
  let inIframe = false;
  try {
    inIframe = window.self !== window.top;
  } catch {
    inIframe = true;
  }
  return PI_SANDBOX && inIframe ? 'pi-sandbox' : 'web';
}

export function getDemoPreference(): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const v = window.localStorage.getItem(DEMO_PREF_KEY);
    return v === null ? null : v === 'true';
  } catch {
    return null;
  }
}

export function setDemoPreference(on: boolean | null): void {
  try {
    if (on === null) window.localStorage.removeItem(DEMO_PREF_KEY);
    else window.localStorage.setItem(DEMO_PREF_KEY, String(on));
  } catch {
    /* 무시 */
  }
}

export function shouldUseDemoMode(): boolean {
  if (!DEMO_MODE_ALLOWED) return false;
  const pref = getDemoPreference();
  if (pref !== null) return pref;
  return detectEnvironment() === 'web';
}

let sdkPromise: Promise<PiSdk | null> | null = null;
let initPromise: Promise<void> | null = null;
let piAuthenticated = false;

export function loadPiSdk(): Promise<PiSdk | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (window.Pi) return Promise.resolve(window.Pi);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<PiSdk | null>((resolve) => {
    const done = () => resolve(window.Pi ?? null);
    const timer = setTimeout(done, SDK_LOAD_TIMEOUT_MS);
    let script = document.querySelector<HTMLScriptElement>(`script[src="${PI_SDK_URL}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = PI_SDK_URL;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => {
      clearTimeout(timer);
      done();
    });
    script.addEventListener('error', () => {
      clearTimeout(timer);
      resolve(null);
    });
  }).then((pi) => {
    if (!pi) sdkPromise = null;
    return pi;
  });
  return sdkPromise;
}

async function getInitializedPi(): Promise<PiSdk> {
  const Pi = await loadPiSdk();
  if (!Pi) throw new Error('Pi SDK 를 불러오지 못했습니다. 네트워크 상태를 확인해 주세요.');
  if (!initPromise) {
    initPromise = Promise.resolve(Pi.init({ version: '2.0', sandbox: PI_SANDBOX })).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return Pi;
}

const pendingIncomplete: PiPaymentDTO[] = [];

function onIncompletePaymentFound(payment: PiPaymentDTO) {
  if (payment?.identifier && !pendingIncomplete.some((p) => p.identifier === payment.identifier)) pendingIncomplete.push(payment);
}

async function flushIncompletePayments(): Promise<IncompletePaymentResponse[]> {
  const results: IncompletePaymentResponse[] = [];
  while (pendingIncomplete.length) {
    const payment = pendingIncomplete.shift()!;
    try {
      results.push(await api<IncompletePaymentResponse>('/api/payments/incomplete', { body: { paymentId: payment.identifier } }));
    } catch (err) {
      console.warn('[piSdk] 미완료 결제 복구 실패', payment.identifier, err);
    }
  }
  return results;
}

async function authenticateWithPi(): Promise<PiAuthResult> {
  const Pi = await getInitializedPi();
  const res = await withTimeout(
    Pi.authenticate(['username', 'payments'], onIncompletePaymentFound),
    AUTH_TIMEOUT_MS,
    'Pi 인증 응답이 없습니다. Pi Browser 에서 앱을 열었는지 확인해 주세요.',
  );
  piAuthenticated = true;
  return res;
}

export interface SignInResult extends SignInResponse {
  mode: 'pi' | 'demo';
  recoveredPayments: IncompletePaymentResponse[];
}

export async function signInDemo(): Promise<SignInResult> {
  const res = await api<SignInResponse>('/api/auth/demo', { body: {} });
  setAuthToken(res.token);
  return { ...res, mode: 'demo', recoveredPayments: [] };
}

export async function signIn(opts: { forceDemo?: boolean } = {}): Promise<SignInResult> {
  if (opts.forceDemo || shouldUseDemoMode()) return signInDemo();
  const auth = await authenticateWithPi();
  const res = await api<SignInResponse>('/api/auth/signin', { body: { accessToken: auth.accessToken }, auth: false });
  setAuthToken(res.token);
  const recoveredPayments = await flushIncompletePayments();
  return { ...res, mode: 'pi', recoveredPayments };
}

export function signOut(): void {
  piAuthenticated = false;
  setAuthToken(null);
}

/* ------------------------------------------------------------------ */
/* Pro 패스 결제 (U2A · PiRC2 호환 어댑터는 서버 lib/subscription.ts)   */
/* ------------------------------------------------------------------ */

export type PayStage = 'creating' | 'approving' | 'signing' | 'completing';

const PAY_MSG: Record<Lang, { memo: string; cancelled: string; error: string }> = {
  ko: { memo: 'SubTone Pro 패스 (30일)', cancelled: '결제가 취소되었습니다.', error: '결제 중 오류가 발생했습니다.' },
  en: { memo: 'SubTone Pro Pass (30 days)', cancelled: 'Payment was cancelled.', error: 'Payment error occurred.' },
  ja: { memo: 'SubTone Proパス (30日)', cancelled: '決済がキャンセルされました。', error: '決済中にエラーが発生しました。' },
  zh: { memo: 'SubTone Pro 通行证 (30天)', cancelled: '支付已取消。', error: '支付时发生错误。' },
  vi: { memo: 'SubTone Pro Pass (30 ngày)', cancelled: 'Thanh toán đã bị hủy.', error: 'Đã xảy ra lỗi thanh toán.' },
  es: { memo: 'SubTone Pro Pass (30 días)', cancelled: 'El pago fue cancelado.', error: 'Ocurrió un error en el pago.' },
};

export async function payProPass(params: {
  lang: Lang;
  paymentsMode: PaymentsMode;
  isDemoUser: boolean;
  onStage?: (s: PayStage) => void;
}): Promise<PaymentCompleteResponse> {
  const msg = PAY_MSG[params.lang] ?? PAY_MSG.en;
  const useMock = params.paymentsMode === 'mock' || params.isDemoUser;
  return useMock ? payWithMock(msg.memo, params.onStage) : payWithPi(msg, params.onStage);
}

async function payWithMock(memo: string, onStage?: (s: PayStage) => void): Promise<PaymentCompleteResponse> {
  onStage?.('creating');
  const paymentId = `mock_${uuid()}`;
  onStage?.('approving');
  await api('/api/payments/approve', { body: { paymentId, mock: { amount: PASS.PRICE_PI, memo } } });
  onStage?.('signing');
  await sleep(900);
  onStage?.('completing');
  const txid = `mocktx_${uuid().replace(/-/g, '')}`;
  return api<PaymentCompleteResponse>('/api/payments/complete', { body: { paymentId, txid } });
}

async function payWithPi(
  msg: { memo: string; cancelled: string; error: string },
  onStage?: (s: PayStage) => void,
): Promise<PaymentCompleteResponse> {
  const Pi = await getInitializedPi();
  if (!piAuthenticated) {
    await authenticateWithPi();
    await flushIncompletePayments();
  }
  onStage?.('creating');
  return new Promise<PaymentCompleteResponse>((resolve, reject) => {
    Pi.createPayment(
      { amount: PASS.PRICE_PI, memo: msg.memo, metadata: { kind: 'pro_pass', planId: 'pro_30d', periodDays: 30 } },
      {
        onReadyForServerApproval: (paymentId) => {
          onStage?.('approving');
          api('/api/payments/approve', { body: { paymentId } })
            .then(() => onStage?.('signing'))
            .catch(reject);
        },
        onReadyForServerCompletion: (paymentId, txid) => {
          onStage?.('completing');
          api<PaymentCompleteResponse>('/api/payments/complete', { body: { paymentId, txid } }).then(resolve).catch(reject);
        },
        onCancel: (paymentId) => {
          api('/api/payments/cancel', { body: { paymentId } }).catch(() => undefined);
          reject(new ApiError(0, msg.cancelled, 'PAYMENT_CANCELLED'));
        },
        onError: (error, payment) => {
          if (payment?.identifier) api('/api/payments/cancel', { body: { paymentId: payment.identifier } }).catch(() => undefined);
          reject(error instanceof Error ? error : new Error(msg.error));
        },
      },
    );
  });
}

/* ------------------------------------------------------------------ */
/* 공유                                                                */
/* ------------------------------------------------------------------ */

const DEFAULT_PINET_URL = 'https://subtone1409.pinet.com';

export function buildShareUrl(path = '/'): string {
  const base =
    process.env.NEXT_PUBLIC_PINET_URL ||
    DEFAULT_PINET_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base.replace(/\/+$/, '')}${path.startsWith('/') ? path : `/${path}`}`;
}

export async function shareLink(title: string, message: string, url: string): Promise<'pi' | 'native' | 'clipboard' | 'failed'> {
  const text = `${message}\n${url}`;
  if (detectEnvironment() !== 'web') {
    try {
      const Pi = await getInitializedPi();
      if (Pi.openShareDialog) {
        Pi.openShareDialog(title, text);
        return 'pi';
      }
    } catch {
      /* 다음 방법 */
    }
  }
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({ title, text: message, url });
      return 'native';
    } catch {
      /* 클립보드로 */
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'clipboard';
  } catch {
    return 'failed';
  }
}
