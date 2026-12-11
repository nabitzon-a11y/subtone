import { z } from 'zod';
import type { DecodeResult } from '@/types';
import { requireUser } from '@/lib/auth';
import { dayKey } from '@/lib/constants';
import { HttpError, ok, parseBody, withErrorHandling } from '@/lib/http';
import { buildUserPoll, toView } from '@/lib/polls';
import { getRepository } from '@/lib/repository';
import { computeQuota, toProfile } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  category: z.enum(['couple', 'dating', 'work', 'family', 'friends', 'community']),
  lang: z.enum(['ko', 'en', 'ja', 'zh', 'vi', 'es']),
  dialogue: z
    .array(z.object({ speaker: z.enum(['me', 'them']), text: z.string().min(1).max(400) }))
    .min(1)
    .max(12),
  note: z.string().max(300).default(''),
});

const DAILY_POST_LIMIT = 5;

/**
 * 해독한 고민을 민심 법정에 올리기
 *  - 원본 캡처는 절대 게시하지 않음: AI 가 익명화한 '가상 말풍선 카드'만 게시
 *  - 무료 사용자는 오늘 먼저 남의 사연 3개에 투표해야 등록 가능 (Vote-3-to-Post)
 *  - 안전 필터(자해·폭력 / 성적 / 혐오·신상) 통과분만 게시
 */
export const POST = withErrorHandling(async (req) => {
  const { auth, user } = await requireUser(req);
  const body = await parseBody(req, schema);

  const quota = computeQuota(user);
  if (quota.votesNeededToPost > 0) {
    throw new HttpError(403, `다른 사연 ${quota.votesNeededToPost}개에 먼저 투표하면 올릴 수 있어요.`, 'VOTES_REQUIRED');
  }

  const repo = getRepository();
  const posted = await repo.incrementCounter(`post:${auth.uid}:${dayKey()}`);
  if (posted > DAILY_POST_LIMIT) throw new HttpError(429, '오늘은 사연을 충분히 올렸어요. 내일 다시 올려 주세요.', 'POST_LIMIT');

  const pseudo: DecodeResult = {
    lang: body.lang,
    category: body.category,
    dialogue: body.dialogue,
    microCues: [],
    surface: '',
    hidden: '',
    danger: 0,
    temperature: 'SAFE',
    replies: { warm: '', witty: '', firm: '' },
    tip: '',
    safety: 'safe',
    source: 'engine',
  };
  const { poll, blocked } = await buildUserPoll(pseudo, body.note, user);
  if (!poll) {
    throw new HttpError(
      422,
      blocked === 'self_harm_or_violence'
        ? '위험 신호가 감지되어 공개할 수 없어요. 혼자 감당하지 마시고 전문 상담(109 / 1393)에 도움을 요청해 주세요.'
        : '공개 규칙(성적 내용·혐오·신상 노출 금지)에 맞지 않아 게시할 수 없어요.',
      'BLOCKED',
    );
  }

  await repo.savePoll(poll);
  return ok({ poll: toView(poll, [], user, body.lang), profile: toProfile(user) });
});
