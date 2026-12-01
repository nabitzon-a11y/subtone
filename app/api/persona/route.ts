import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { PERSONA_LOCK_DAYS } from '@/lib/constants';
import { HttpError, ok, parseBody, withErrorHandling } from '@/lib/http';
import { withLock } from '@/lib/lock';
import { getRepository } from '@/lib/repository';
import { toProfile } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  gender: z.enum(['M', 'F']),
  ageBand: z.enum(['10s', '20s', '30s', '40s', '50s+']),
});

/**
 * 배심원 페르소나 서명 — 1회 설정 후 90일 잠금
 *  Pi API 는 성별을 제공하지 않으므로 사용자 자기 서명 + 1 UID 1표로 여론 조작을 막습니다.
 */
export const POST = withErrorHandling(async (req) => {
  const { auth } = await requireUser(req);
  const body = await parseBody(req, schema);
  const repo = getRepository();

  const user = await withLock(`user:${auth.uid}`, async () => {
    const u = await repo.getUser(auth.uid);
    if (!u) throw new HttpError(401, '다시 로그인해 주세요.', 'UNAUTHORIZED');
    if (u.persona && Date.now() - Date.parse(u.persona.lockedAt) < PERSONA_LOCK_DAYS * 86_400_000) {
      throw new HttpError(409, `페르소나는 ${PERSONA_LOCK_DAYS}일 동안 바꿀 수 없어요.`, 'PERSONA_LOCKED');
    }
    u.persona = { ...body, lockedAt: new Date().toISOString() };
    return repo.saveUser(u);
  });
  return ok({ profile: toProfile(user) });
});
