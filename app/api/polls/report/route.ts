import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { REPORT_QUARANTINE } from '@/lib/constants';
import { HttpError, ok, parseBody, withErrorHandling } from '@/lib/http';
import { withLock } from '@/lib/lock';
import { getRepository } from '@/lib/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ pollId: z.string().min(1).max(64) });

/** 신고 — 서로 다른 사용자 3명 신고 시 자동 비공개(격리) */
export const POST = withErrorHandling(async (req) => {
  const { auth } = await requireUser(req);
  const { pollId } = await parseBody(req, schema);
  const repo = getRepository();

  return withLock(`poll:${pollId}`, async () => {
    const poll = await repo.getPoll(pollId);
    if (!poll) throw new HttpError(404, '사연을 찾을 수 없어요.', 'NOT_FOUND');
    if (!poll.reports.includes(auth.uid)) poll.reports.push(auth.uid);
    if (poll.origin === 'user' && poll.reports.length >= REPORT_QUARANTINE) poll.status = 'quarantined';
    await repo.savePoll(poll);
    return ok({ reported: true, quarantined: poll.status === 'quarantined' });
  });
});
