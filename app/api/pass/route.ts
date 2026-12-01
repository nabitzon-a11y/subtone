import type { PassResponse } from '@/types';
import { requireUser } from '@/lib/auth';
import { PASS } from '@/lib/constants';
import { ok, withErrorHandling } from '@/lib/http';
import { getPaymentsMode } from '@/lib/payments';
import { getRepository } from '@/lib/repository';
import { toProfile } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withErrorHandling(async (req) => {
  const { user } = await requireUser(req);
  return ok<PassResponse>({
    profile: toProfile(user),
    ledger: await getRepository().listLedger(user.uid),
    vault: user.vault,
    price: PASS.PRICE_PI,
    periodDays: PASS.PERIOD_DAYS,
    paymentsMode: getPaymentsMode(),
  });
});
