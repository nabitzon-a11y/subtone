import { optionalUser } from '@/lib/auth';
import { parseLang } from '@/lib/constants';
import { HttpError, ok, withErrorHandling } from '@/lib/http';
import { toView } from '@/lib/polls';
import { getRepository } from '@/lib/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 단일 사연 (공유 링크 /jury/[id] 용) */
export const GET = withErrorHandling(async (req) => {
  const url = new URL(req.url);
  const id = url.searchParams.get('id') ?? '';
  const lang = parseLang(url.searchParams.get('lang'));
  const repo = getRepository();
  const poll = await repo.getPoll(id);
  if (!poll || poll.status !== 'active') throw new HttpError(404, '사연을 찾을 수 없어요.', 'NOT_FOUND');
  const viewer = await optionalUser(req);
  return ok({ poll: toView(poll, await repo.listVotes(id), viewer, lang) });
});
