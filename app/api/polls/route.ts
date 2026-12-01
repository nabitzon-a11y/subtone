import type { PollView } from '@/types';
import { optionalUser } from '@/lib/auth';
import { ok, withErrorHandling } from '@/lib/http';
import { toView } from '@/lib/polls';
import { getRepository } from '@/lib/repository';
import { toProfile } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 민심 법정 피드 — 핫 이슈 우선, 내가 안 본 사연 우선 */
export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url);
  const lang = url.searchParams.get('lang') === 'en' ? 'en' : 'ko';
  const category = url.searchParams.get('category');
  const viewer = await optionalUser(req);
  const repo = getRepository();

  const polls = (await repo.listPolls()).filter((p) => p.status === 'active' && (!category || category === 'all' || p.category === category));
  const views: PollView[] = [];
  for (const p of polls) views.push(toView(p, await repo.listVotes(p.id), viewer, lang));

  views.sort((a, b) => {
    const unvoted = Number(a.myChoice !== null) - Number(b.myChoice !== null);
    if (unvoted) return unvoted;
    if (a.hot !== b.hot) return a.hot ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return ok({ polls: views, profile: viewer ? toProfile(viewer) : null });
});
