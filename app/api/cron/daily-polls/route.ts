import { ensureDailyPolls } from '@/lib/dailyPolls';
import { HttpError, ok, withErrorHandling } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Vercel Cron (매일 KST 00:00 = UTC 15:00) — 매일 신규 사연 3개 생성 */
export const GET = withErrorHandling(async (req) => {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && req.headers.get('authorization') !== `Bearer ${secret}`) {
    throw new HttpError(401, 'Unauthorized', 'UNAUTHORIZED');
  }
  const created = await ensureDailyPolls();
  return ok({ created });
});
