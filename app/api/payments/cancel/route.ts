import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { ok, parseBody, withErrorHandling } from '@/lib/http';
import { cancelPassPayment } from '@/lib/payments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ paymentId: z.string().min(1).max(128) });

export const POST = withErrorHandling(async (req) => {
  const { auth } = await requireUser(req);
  const { paymentId } = await parseBody(req, schema);
  return ok(await cancelPassPayment(auth, paymentId));
});
