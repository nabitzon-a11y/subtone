import type { MeResponse } from '@/types';
import { optionalUser } from '@/lib/auth';
import { DEMO_MODE_ALLOWED } from '@/lib/constants';
import { aiMode } from '@/lib/gemini';
import { ok, withErrorHandling } from '@/lib/http';
import { getPaymentsMode } from '@/lib/payments';
import { toProfile } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withErrorHandling(async (req) => {
  const user = await optionalUser(req);
  return ok<MeResponse>({
    profile: user ? toProfile(user) : null,
    paymentsMode: getPaymentsMode(),
    aiMode: aiMode(),
    demoAllowed: DEMO_MODE_ALLOWED,
  });
});
