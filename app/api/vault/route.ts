import { randomUUID } from 'crypto';
import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { HttpError, ok, parseBody, withErrorHandling } from '@/lib/http';
import { withLock } from '@/lib/lock';
import { scrubPII } from '@/lib/privacy';
import { getRepository } from '@/lib/repository';
import { toProfile, vaultLimit } from '@/lib/users';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('add'),
    name: z.string().trim().min(1).max(20),
    kind: z.enum(['partner', 'crush', 'spouse', 'boss', 'family', 'friend']),
    baseline: z.string().max(200).default(''),
  }),
  z.object({ action: z.literal('update'), id: z.string().max(64), baseline: z.string().max(200) }),
  z.object({ action: z.literal('remove'), id: z.string().max(64) }),
]);

/** 관계 기억 금고 — Free 1칸 / Pro 3칸 (원문 대화는 저장하지 않음) */
export const POST = withErrorHandling(async (req) => {
  const { auth } = await requireUser(req);
  const body = await parseBody(req, schema);
  const repo = getRepository();

  const user = await withLock(`user:${auth.uid}`, async () => {
    const u = await repo.getUser(auth.uid);
    if (!u) throw new HttpError(401, '다시 로그인해 주세요.', 'UNAUTHORIZED');
    if (body.action === 'add') {
      if (u.vault.length >= vaultLimit(u)) {
        throw new HttpError(402, 'Pro 패스로 관계 슬롯을 3칸까지 늘릴 수 있어요.', 'VAULT_FULL');
      }
      u.vault.push({
        id: randomUUID().slice(0, 12),
        name: scrubPII(body.name).text,
        kind: body.kind,
        baseline: scrubPII(body.baseline).text,
        history: [],
        createdAt: new Date().toISOString(),
      });
    } else if (body.action === 'update') {
      const s = u.vault.find((x) => x.id === body.id);
      if (!s) throw new HttpError(404, '슬롯을 찾을 수 없어요.', 'NOT_FOUND');
      s.baseline = scrubPII(body.baseline).text;
    } else {
      u.vault = u.vault.filter((x) => x.id !== body.id);
    }
    return repo.saveUser(u);
  });
  return ok({ vault: user.vault, profile: toProfile(user) });
});
