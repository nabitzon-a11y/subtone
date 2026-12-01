import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, parseBody, withErrorHandling } from '@/lib/http';
import { approvePassPayment } from '@/lib/payments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  paymentId: z.string().min(1).max(128),
  mock: z.object({ amount: z.number().positive(), memo: z.string().max(200) }).optional(),
});

/** onReadyForServerApproval → 서버 검증 후 승인 (PI_API_KEY 미설정 시 Mock Approval) */
export const POST = withErrorHandling(async (req) => {
  const { auth } = await requireUser(req);
  const { paymentId, mock } = await parseBody(req, schema);
  const record = await approvePassPayment(auth, paymentId, mock);
  return ok({ paymentId: record.paymentId, status: record.status, mock: record.mock });
});
