import type { PollView, PollVote } from '@/types';
import { optionalUser } from '@/lib/auth';
import { parseLang } from '@/lib/constants';
import { ensureDailyPolls } from '@/lib/dailyPolls';
import { ok, withErrorHandling } from '@/lib/http';
import { toView } from '@/lib/polls';
import { getRepository } from '@/lib/repository';
import { toProfile } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 민심 법정 피드 — 병렬 단건 조회(N+1 제거)로 빠른 응답 */
export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url);
  const lang = parseLang(url.searchParams.get('lang'));
  const category = url.searchParams.get('category');
  const repo = getRepository();

  await ensureDailyPolls().catch(() => undefined);

  const [viewer, allPolls, allVotes] = await Promise.all([optionalUser(req), repo.listPolls(), repo.listAllVotes()]);

  const votesByPoll = new Map<string, PollVote[]>();
  for (const v of allVotes) {
    const arr = votesByPoll.get(v.pollId);
    if (arr) arr.push(v);
    else votesByPoll.set(v.pollId, [v]);
  }

  const polls = allPolls.filter((p) => p.status === 'active' && (!category || category === 'all' || p.category === category));
  const views: PollView[] = polls.map((p) => toView(p, votesByPoll.get(p.id) ?? [], viewer, lang));

  views.sort((a, b) => {
    const unvoted = Number(a.myChoice !== null) - Number(b.myChoice !== null);
    if (unvoted) return unvoted;
    if (a.hot !== b.hot) return a.hot ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return ok({ polls: views, profile: viewer ? toProfile(viewer) : null });
});
