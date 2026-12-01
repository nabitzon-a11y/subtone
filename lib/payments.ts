import 'server-only';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import type {
  AuthSessionPayload,
  IncompletePaymentResponse,
  PaymentCompleteResponse,
  PaymentRecord,
  PaymentsMode,
  PiPaymentDTO,
  ProPassMetadata,
} from '@/types';
import { PASS, roundPi } from './constants';
import { HttpError } from './http';
import { withLock } from './lock';
import * as pi from './piPlatform';
import { getRepository } from './repository';
import { activeSubscriptionAdapter } from './subscription';

/**
 * Pro 패스(30일) 결제 — U2A (VeriLens 에서 검증된 멱등·복구 엔진 재사용)
 *
 * 흐름: Pi.createPayment(metadata.kind='pro_pass')
 *   → POST /api/payments/approve  (서버가 Pi 서버 조회값으로 금액·방향·소유자 검증 후 승인)
 *   → 지갑 서명 → POST /api/payments/complete (txid 검증 → 구독 기간 연장)
 *
 * Mock 결제(mock_*)는 PI_API_KEY 미설정이거나 데모 사용자일 때만 허용합니다.
 */

const metadataSchema = z.object({
  kind: z.literal('pro_pass'),
  planId: z.literal('pro_30d'),
  periodDays: z.literal(30),
});

const now = () => new Date().toISOString();
const sameAmount = (a: number, b: number) => Math.abs(a - b) < 1e-7;
const PRO_META: ProPassMetadata = { kind: 'pro_pass', planId: 'pro_30d', periodDays: 30 };

export function getPaymentsMode(): PaymentsMode {
  return pi.isPiApiConfigured() ? 'live' : 'mock';
}

function canUseMock(auth: AuthSessionPayload) {
  return getPaymentsMode() === 'mock' || auth.mode === 'demo';
}

function assertPaymentId(id: string) {
  if (!pi.isValidPaymentId(id)) throw new HttpError(400, '잘못된 결제 ID 형식입니다.', 'BAD_PAYMENT_ID');
}

function validateLivePayment(p: PiPaymentDTO, uid: string): ProPassMetadata {
  if (p.user_uid !== uid) throw new HttpError(403, '본인의 결제가 아닙니다.', 'FORBIDDEN');
  if (p.direction !== 'user_to_app') throw new HttpError(400, '결제 방향이 올바르지 않습니다.', 'BAD_DIRECTION');
  if (p.status.cancelled || p.status.user_cancelled) throw new HttpError(409, '취소된 결제입니다.', 'PAYMENT_CANCELLED');
  if (!sameAmount(p.amount, PASS.PRICE_PI)) throw new HttpError(400, '결제 금액이 Pro 패스 가격과 다릅니다.', 'BAD_AMOUNT');
  const md = metadataSchema.safeParse(p.metadata);
  if (!md.success) throw new HttpError(400, '결제 메타데이터가 올바르지 않습니다.', 'BAD_METADATA');
  return md.data;
}

/* 1) 승인 ------------------------------------------------------------ */

export async function approvePassPayment(auth: AuthSessionPayload, paymentId: string, mock?: { amount: number; memo: string }) {
  assertPaymentId(paymentId);
  const repo = getRepository();

  return withLock(`payment:${paymentId}`, async () => {
    const existing = await repo.getPayment(paymentId);
    if (existing) {
      if (existing.uid !== auth.uid) throw new HttpError(403, '본인의 결제가 아닙니다.', 'FORBIDDEN');
      if (existing.status === 'approved' || existing.status === 'completed') return existing;
      throw new HttpError(409, '취소되었거나 실패한 결제입니다.', 'PAYMENT_CLOSED');
    }

    const isMock = paymentId.startsWith('mock_');
    let amount: number = PASS.PRICE_PI;
    let memo = 'SubTone Pro Pass (30 days)';
    let metadata = PRO_META;

    if (isMock) {
      if (!canUseMock(auth)) throw new HttpError(400, '실결제 모드에서는 Mock 결제를 사용할 수 없습니다.', 'MOCK_NOT_ALLOWED');
      if (!mock || !sameAmount(mock.amount, PASS.PRICE_PI)) throw new HttpError(400, '결제 금액이 올바르지 않습니다.', 'BAD_AMOUNT');
      memo = mock.memo;
    } else {
      if (getPaymentsMode() !== 'live') throw new HttpError(503, 'PI_API_KEY 가 없어 실결제를 승인할 수 없습니다.', 'PI_API_NOT_CONFIGURED');
      if (auth.mode !== 'pi') throw new HttpError(403, 'Pi 계정으로 로그인해야 결제할 수 있습니다.', 'FORBIDDEN');
      const payment = await pi.fetchPayment(paymentId);
      metadata = validateLivePayment(payment, auth.uid);
      amount = payment.amount;
      memo = payment.memo;
      await pi.approvePayment(paymentId);
    }

    const ts = now();
    const record: PaymentRecord = { paymentId, uid: auth.uid, amount, memo, metadata, status: 'approved', mock: isMock, createdAt: ts, updatedAt: ts };
    return repo.savePayment(record);
  });
}

/* 2) 완료 → 구독 기간 연장 (반드시 lock 내부) --------------------------- */

async function finalizeCompletion(record: PaymentRecord, txid: string): Promise<PaymentCompleteResponse> {
  const repo = getRepository();
  const wasCompleted = record.status === 'completed';
  await repo.savePayment({ ...record, status: 'completed', txid, updatedAt: now() });

  const user = await repo.getUser(record.uid);
  if (!user) return { paymentId: record.paymentId, status: 'completed', proExpiresAt: null, mock: record.mock };

  if (!wasCompleted) {
    const periodEnd = activeSubscriptionAdapter.extend(user.proExpiresAt, record.metadata.periodDays);
    try {
      await repo.addLedgerEntry({
        id: randomUUID(),
        uid: record.uid,
        type: 'pro_pass_purchase',
        amount: roundPi(-record.amount),
        memo: record.memo,
        paymentId: record.paymentId,
        txid,
        mock: record.mock,
        periodEnd,
        createdAt: now(),
      });
      user.proExpiresAt = periodEnd; // 원장 기록 성공 시에만 연장 (중복 연장 방지)
      await repo.saveUser(user);
    } catch (err) {
      if (!(err instanceof HttpError && err.code === 'DUPLICATE')) throw err;
    }
  }
  const fresh = await repo.getUser(record.uid);
  return { paymentId: record.paymentId, status: 'completed', proExpiresAt: fresh?.proExpiresAt ?? null, mock: record.mock };
}

async function rebuildRecordFromPi(uid: string, paymentId: string): Promise<PaymentRecord> {
  if (getPaymentsMode() !== 'live' || paymentId.startsWith('mock_')) throw new HttpError(404, '결제 기록을 찾을 수 없습니다.', 'PAYMENT_NOT_FOUND');
  const payment = await pi.fetchPayment(paymentId);
  const metadata = validateLivePayment(payment, uid);
  if (!payment.status.developer_approved) throw new HttpError(409, '서버 승인이 되지 않은 결제입니다.', 'PAYMENT_NOT_APPROVED');
  const ts = now();
  return getRepository().savePayment({ paymentId, uid, amount: payment.amount, memo: payment.memo, metadata, status: 'approved', mock: false, createdAt: ts, updatedAt: ts });
}

export async function completePassPayment(auth: AuthSessionPayload, paymentId: string, txid: string) {
  assertPaymentId(paymentId);
  if (!pi.isValidTxid(txid)) throw new HttpError(400, '잘못된 txid 형식입니다.', 'BAD_TXID');

  return withLock(`payment:${paymentId}`, async () => {
    const record = (await getRepository().getPayment(paymentId)) ?? (await rebuildRecordFromPi(auth.uid, paymentId));
    if (record.uid !== auth.uid) throw new HttpError(403, '본인의 결제가 아닙니다.', 'FORBIDDEN');
    if (record.status === 'completed') {
      if (record.txid !== txid) throw new HttpError(409, '이미 다른 트랜잭션으로 완료된 결제입니다.', 'TXID_MISMATCH');
      return finalizeCompletion(record, txid);
    }
    if (record.status !== 'approved') throw new HttpError(409, '승인 상태가 아닌 결제는 완료할 수 없습니다.', 'PAYMENT_NOT_APPROVED');

    if (record.mock) {
      if (!txid.startsWith('mocktx_')) throw new HttpError(400, 'Mock 결제의 txid 형식이 아닙니다.', 'BAD_TXID');
    } else {
      const payment = await pi.fetchPayment(paymentId);
      validateLivePayment(payment, auth.uid);
      if (!payment.transaction || payment.transaction.txid !== txid) throw new HttpError(400, '블록체인 트랜잭션 정보가 일치하지 않습니다.', 'TXID_MISMATCH');
      if (!payment.status.developer_completed) await pi.completePayment(paymentId, txid);
    }
    return withLock(`user:${record.uid}`, () => finalizeCompletion(record, txid));
  });
}

/* 3) 취소 ------------------------------------------------------------ */

export async function cancelPassPayment(auth: AuthSessionPayload, paymentId: string) {
  assertPaymentId(paymentId);
  const repo = getRepository();
  return withLock(`payment:${paymentId}`, async () => {
    const record = await repo.getPayment(paymentId);
    if (!record) return { paymentId, status: 'cancelled' as const };
    if (record.uid !== auth.uid) throw new HttpError(403, '본인의 결제가 아닙니다.', 'FORBIDDEN');
    if (record.status === 'completed') throw new HttpError(409, '이미 완료된 결제는 취소할 수 없습니다.', 'PAYMENT_COMPLETED');
    await repo.savePayment({ ...record, status: 'cancelled', updatedAt: now() });
    return { paymentId, status: 'cancelled' as const };
  });
}

/* 4) 미완료 결제 복구 (onIncompletePaymentFound) ------------------------ */

export async function recoverIncompletePayment(auth: AuthSessionPayload, paymentId: string): Promise<IncompletePaymentResponse> {
  assertPaymentId(paymentId);
  if (paymentId.startsWith('mock_') || getPaymentsMode() !== 'live' || auth.mode !== 'pi') return { action: 'none' };
  const repo = getRepository();

  return withLock(`payment:${paymentId}`, async () => {
    const payment = await pi.fetchPayment(paymentId);
    if (payment.user_uid !== auth.uid) throw new HttpError(403, '본인의 결제가 아닙니다.', 'FORBIDDEN');
    const md = metadataSchema.safeParse(payment.metadata);
    const ts = now();
    const record: PaymentRecord = (await repo.getPayment(paymentId)) ?? {
      paymentId,
      uid: auth.uid,
      amount: payment.amount,
      memo: payment.memo,
      metadata: md.success ? md.data : PRO_META,
      status: 'approved',
      mock: false,
      createdAt: ts,
      updatedAt: ts,
    };
    const txid = payment.transaction?.txid;

    if (payment.status.developer_completed) {
      if (record.status !== 'completed' && txid && md.success) await withLock(`user:${auth.uid}`, () => finalizeCompletion(record, txid));
      return { action: 'already_completed' };
    }
    if (txid) {
      await pi.completePayment(paymentId, txid);
      // 우리 앱의 Pro 패스 결제일 때만 기간 연장
      if (md.success && sameAmount(payment.amount, PASS.PRICE_PI)) {
        await withLock(`user:${auth.uid}`, () => finalizeCompletion(record, txid));
      } else {
        await repo.savePayment({ ...record, status: 'completed', txid, updatedAt: ts });
      }
      return { action: 'completed' };
    }
    try {
      await pi.cancelPayment(paymentId);
    } catch (err) {
      console.error('[payments] 미완료 결제 취소 실패', paymentId, err);
      return { action: 'none' };
    }
    await repo.savePayment({ ...record, status: 'cancelled', updatedAt: ts });
    return { action: 'cancelled' };
  });
}
