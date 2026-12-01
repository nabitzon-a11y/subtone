import 'server-only';
import type { AuthMode, AuthSessionPayload, SubUser } from '@/types';
import { signPayload, verifyPayload } from './crypto';
import { HttpError } from './http';
import { getRepository } from './repository';

/**
 * 로그인 세션 (Bearer 토큰)
 *  Pi Sandbox 는 앱을 cross-origin iframe 에서 띄우므로 서드파티 쿠키가 막힐 수 있어
 *  쿠키 대신 Authorization 헤더를 사용합니다.
 */

const AUTH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface AuthTokenPayload extends AuthSessionPayload {
  typ: 'auth';
  app: 'subtone';
}

export function issueAuthToken(uid: string, username: string, mode: AuthMode): string {
  const payload: AuthTokenPayload = { typ: 'auth', app: 'subtone', uid, username, mode, exp: Date.now() + AUTH_TTL_MS };
  return signPayload(payload);
}

export function readAuth(req: Request): AuthSessionPayload | null {
  const match = req.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i);
  if (!match) return null;
  const p = verifyPayload<AuthTokenPayload>(match[1]);
  if (!p || p.typ !== 'auth' || p.app !== 'subtone' || typeof p.exp !== 'number' || p.exp < Date.now()) return null;
  return { uid: p.uid, username: p.username, mode: p.mode, exp: p.exp };
}

export async function requireUser(req: Request): Promise<{ auth: AuthSessionPayload; user: SubUser }> {
  const auth = readAuth(req);
  if (!auth) throw new HttpError(401, '로그인이 필요합니다.', 'UNAUTHORIZED');
  const user = await getRepository().getUser(auth.uid);
  if (!user) throw new HttpError(401, '사용자 정보를 찾을 수 없습니다. 다시 로그인해 주세요.', 'UNAUTHORIZED');
  return { auth, user };
}

/** 로그인은 선택 (비로그인도 체험 가능한 라우트용) */
export async function optionalUser(req: Request): Promise<SubUser | null> {
  const auth = readAuth(req);
  if (!auth) return null;
  return getRepository().getUser(auth.uid);
}
