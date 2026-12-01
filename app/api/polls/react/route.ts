import { z } from 'zod';
import type { ReactionKey } from '@/types';
import { requireUser } from '@/lib/auth';
import { HttpError, ok, parseBody, withErrorHandling } from '@/lib/http';
import { withLock } from '@/lib/lock';
import { getRepository } from '@/lib/repository';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  pollId: z.string().min(1).max(64),
  reaction: z.enum(['hit', 'redflag', 'oof', 'twist']),
});

const KEYS: ReactionKey[] = ['hit', 'redflag', 'oof', 'twist'];

/** 공감 스탬프 토글 (1인 1반응, 같은 버튼 다시 누르면 취소) */
export const POST = withErrorHandling(async (req) => {
  const { auth } = await requireUser(req);
  const { pollId, reaction } = await parseBody(req, schema);
  const repo = getRepository();

  return withLock(`poll:${pollId}`, async () => {
    const poll = await repo.getPoll(pollId);
    if (!poll || poll.status !== 'active') throw new HttpError(404, '사연을 찾을 수 없어요.', 'NOT_FOUND');

    const counts: Record<ReactionKey, number> = {
      hit: poll.reactions?.hit ?? 0,
      redflag: poll.reactions?.redflag ?? 0,
      oof: poll.reactions?.oof ?? 0,
      twist: poll.reactions?.twist ?? 0,
    };
    const userMap = { ...(poll.userReactions ?? {}) };
    const prev = userMap[auth.uid];

    if (prev && KEYS.includes(prev)) counts[prev] = Math.max(0, counts[prev] - 1);
    let myReaction: ReactionKey | null = null;
    if (prev === reaction) {
      delete userMap[auth.uid];
    } else {
      counts[reaction] += 1;
      userMap[auth.uid] = reaction;
      myReaction = reaction;
    }

    await repo.savePoll({ ...poll, reactions: counts, userReactions: userMap });
    return ok({ reactions: counts, myReaction });
  });
});
