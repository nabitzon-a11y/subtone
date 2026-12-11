import { z } from 'zod';
import type { DecodeResponse } from '@/types';
import { requireUser } from '@/lib/auth';
import { LANGS, QUOTA, VAULT, dayKey } from '@/lib/constants';
import { decodeMessage } from '@/lib/decoder';
import { HttpError, ok, parseBody, withErrorHandling } from '@/lib/http';
import { withLock } from '@/lib/lock';
import { rateLimit } from '@/lib/rateLimit';
import { getRepository } from '@/lib/repository';
import { computeQuota, rollDay, toProfile } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CATEGORY = z.enum(['couple', 'dating', 'work', 'family', 'friends', 'community']);

const schema = z.object({
  text: z.string().max(QUOTA.MAX_TEXT_CHARS).default(''),
  image: z
    .object({
      mime: z.enum(['image/webp', 'image/jpeg', 'image/png']),
      base64: z.string().max(QUOTA.MAX_IMAGE_B64).regex(/^[A-Za-z0-9+/=]+$/),
    })
    .optional(),
  category: CATEGORY,
  mySide: z.enum(['right', 'left']).default('right'),
  lang: z.enum(LANGS as [string, ...string[]]).default('ko') as z.ZodType<'ko' | 'en' | 'ja' | 'zh' | 'vi' | 'es'>,
  slotId: z.string().max(64).optional(),
  swapRetry: z.boolean().optional(),
});

/**
 * 메시지 해독
 *  - 원문·이미지는 저장하지 않음 (금고에는 위험도·신호 요약만 누적)
 *  - 일일 쿼터 / 분당 제한 / 전역 일일 상한(넘으면 내장 엔진) 으로 원가 방어
 */
export const POST = withErrorHandling(async (req) => {
  const { auth } = await requireUser(req);
  const body = await parseBody(req, schema);
  if (!body.text.trim() && !body.image) throw new HttpError(400, '해독할 메시지나 캡처를 넣어 주세요.', 'EMPTY');

  rateLimit(`decode:${auth.uid}`, QUOTA.PER_MINUTE);
  const repo = getRepository();

  // 쿼터 사전 확인 (화자 반전 무료 재시도는 이미지가 있고 오늘 최소 1회 해독한 경우에만 허용)
  const pre = await repo.getUser(auth.uid);
  if (!pre) throw new HttpError(401, '다시 로그인해 주세요.', 'UNAUTHORIZED');
  const freeSwap = !!body.swapRetry && !!body.image && pre.usage.day === dayKey() && pre.usage.decodes >= 1;
  if (!freeSwap && computeQuota(pre).remaining <= 0) {
    throw new HttpError(402, '오늘 해독 횟수를 모두 썼어요. 민심 투표로 보너스를 받거나 Pro 패스를 이용해 보세요.', 'QUOTA_EXCEEDED');
  }

  const cap = Number(process.env.DAILY_GLOBAL_DECODE_CAP || 3000);
  const globalCount = await repo.incrementCounter(`decode:${dayKey()}`);
  const slot = body.slotId ? pre.vault.find((s) => s.id === body.slotId) ?? null : null;

  const result = await decodeMessage({
    text: body.text,
    image: body.image,
    category: body.category,
    mySide: body.mySide,
    lang: body.lang,
    slot,
    forceEngine: globalCount > cap,
  });

  // 사용량 차감 + 금고 기록 (원문 없이 위험도·신호만)
  const user = await withLock(`user:${auth.uid}`, async () => {
    const u = await repo.getUser(auth.uid);
    if (!u) throw new HttpError(401, '다시 로그인해 주세요.', 'UNAUTHORIZED');
    rollDay(u);
    if (!freeSwap) u.usage.decodes += 1;
    if (slot) {
      const s = u.vault.find((x) => x.id === slot.id);
      if (s) {
        s.history.push({ at: new Date().toISOString(), danger: result.danger, cues: result.microCues.slice(0, 3) });
        s.history = s.history.slice(-VAULT.HISTORY_KEEP);
      }
    }
    return repo.saveUser(u);
  });

  return ok<DecodeResponse>({ result, profile: toProfile(user) });
});
