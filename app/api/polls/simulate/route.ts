import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { HttpError, ok, parseBody, withErrorHandling } from '@/lib/http';
import { withLock } from '@/lib/lock';
import { getPaymentsMode } from '@/lib/payments';
import { simulateVotes, toView } from '@/lib/polls';
import { getRepository } from '@/lib/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({ pollId: z.string().min(1).max(64), lang: z.enum(['ko', 'en', 'ja', 'zh', 'vi', 'es']).default('ko') });

/**
 * 심사위원 데모 전용 — 시뮬레이션 표 10개 추가
 *  실제 표와 분리 저장되고 화면에 '시뮬레이션'으로 명시됩니다. (실서비스·실결제 모드에선 차단)
 */
export const POST = withErrorHandling(async (req) => {
  const { auth, user } = await requireUser(req);
  if (auth.mode !== 'demo' && getPaymentsMode() === 'live') {
    throw new HttpError(403, '데모 모드에서만 사용할 수 있어요.', 'DEMO_ONLY');
  }
  const { pollId, lang } = await parseBody(req, schema);
  const repo = getRepository();

  return withLock(`poll:${pollId}`, async () => {
    const poll = await repo.getPoll(pollId);
    if (!poll) throw new HttpError(404, '사연을 찾을 수 없어요.', 'NOT_FOUND');
    const next = simulateVotes(poll, 10);
    await repo.savePoll(next);
    const votes = await repo.listVotes(pollId);
    const view = toView(next, votes, user, lang);
    // 작성자가 아니고 아직 투표 전이어도 시뮬레이션 결과는 데모로 공개
    return ok({ poll: { ...view, simulated: { M: next.simulated!.M, F: next.simulated!.F, total: [...next.simulated!.M, ...next.simulated!.F].reduce((a, b) => a + b, 0) }, prediction: next.prediction } });
  });
});
