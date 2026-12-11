import { z } from 'zod';
import type { VoteResponse } from '@/types';
import { requireUser } from '@/lib/auth';
import { dayKey } from '@/lib/constants';
import { HttpError, ok, parseBody, withErrorHandling } from '@/lib/http';
import { withLock } from '@/lib/lock';
import { majorityOf, tallyOf, toView } from '@/lib/polls';
import { getRepository } from '@/lib/repository';
import { rollDay, toProfile } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  pollId: z.string().min(1).max(64),
  choice: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  lang: z.enum(['ko', 'en', 'ja', 'zh', 'vi', 'es']).default('ko'),
});

/**
 * 투표 — 1 Pioneer UID = 사연당 1표 (DB 유니크 제약)
 *  - 페르소나(성별·연령대) 서명이 있어야 투표 가능
 *  - 투표 전 다수 의견을 맞히면 눈치 지수 +10, 아니면 +2
 */
export const POST = withErrorHandling(async (req) => {
  const { auth, user } = await requireUser(req);
  const { pollId, choice, lang } = await parseBody(req, schema);
  if (!user.persona) throw new HttpError(409, '투표 전에 성별·연령대를 한 번만 설정해 주세요.', 'PERSONA_REQUIRED');

  const repo = getRepository();
  const poll = await repo.getPoll(pollId);
  if (!poll || poll.status !== 'active') throw new HttpError(404, '사연을 찾을 수 없어요.', 'NOT_FOUND');
  if (poll.authorUid === auth.uid) throw new HttpError(403, '내가 올린 사연에는 투표할 수 없어요.', 'OWN_POLL');

  const before = await repo.listVotes(pollId);
  const majority = majorityOf(poll, tallyOf(before));

  await repo.addVote({
    pollId,
    uid: auth.uid,
    gender: user.persona.gender,
    ageBand: user.persona.ageBand,
    choice,
    createdAt: new Date().toISOString(),
  });

  const senseGain = choice === majority ? 10 : 2;
  const updated = await withLock(`user:${auth.uid}`, async () => {
    const u = await repo.getUser(auth.uid);
    if (!u) throw new HttpError(401, '다시 로그인해 주세요.', 'UNAUTHORIZED');
    rollDay(u);
    u.usage.votes += 1;
    u.votesTotal += 1;
    u.sense += senseGain;
    const today = dayKey();
    const yesterday = dayKey(new Date(Date.now() - 86_400_000));
    if (u.streak.day !== today) u.streak = { day: today, count: u.streak.day === yesterday ? u.streak.count + 1 : 1 };
    return repo.saveUser(u);
  });

  const votes = await repo.listVotes(pollId);
  return ok<VoteResponse>({ poll: toView(poll, votes, updated, lang), senseGain, profile: toProfile(updated) });
});
