import 'server-only';
import type { QuotaInfo, SenseTier, SubUser, UserProfile } from '@/types';
import { QUOTA, SENSE_TIERS, VAULT, dayKey } from './constants';
import { getRepository } from './repository';

const now = () => new Date().toISOString();

export function isPro(user: SubUser): boolean {
  return !!user.proExpiresAt && Date.parse(user.proExpiresAt) > Date.now();
}

/** 날짜가 바뀌었으면 일일 사용량 초기화 (저장은 호출자가) */
export function rollDay(user: SubUser): SubUser {
  const today = dayKey();
  if (user.usage.day !== today) user.usage = { day: today, decodes: 0, votes: 0 };
  return user;
}

export function computeQuota(user: SubUser): QuotaInfo {
  rollDay(user);
  const pro = isPro(user);
  const bonus = pro ? 0 : Math.min(QUOTA.MAX_BONUS, Math.floor(user.usage.votes / QUOTA.VOTES_PER_BONUS));
  const limit = (pro ? QUOTA.PRO_DAILY : QUOTA.FREE_DAILY) + bonus;
  const used = user.usage.decodes;
  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
    bonus,
    votesToday: user.usage.votes,
    votesNeededToPost: pro ? 0 : Math.max(0, QUOTA.VOTES_TO_POST - user.usage.votes),
  };
}

export function senseTier(score: number): SenseTier {
  return (SENSE_TIERS.find((t) => score >= t.min)?.tier ?? 'Bronze') as SenseTier;
}

export function vaultLimit(user: SubUser): number {
  return isPro(user) ? VAULT.PRO_SLOTS : VAULT.FREE_SLOTS;
}

export function toProfile(user: SubUser): UserProfile {
  const pro = isPro(user);
  const today = dayKey();
  const yesterday = dayKey(new Date(Date.now() - 86_400_000));
  const streakAlive = user.streak.day === today || user.streak.day === yesterday;
  return {
    uid: user.uid,
    username: user.username,
    isDemo: user.isDemo,
    persona: user.persona ?? null,
    isPro: pro,
    proExpiresAt: pro ? user.proExpiresAt! : null,
    sense: user.sense,
    senseTier: senseTier(user.sense),
    votesTotal: user.votesTotal,
    streak: streakAlive ? user.streak.count : 0,
    quota: computeQuota(user),
    vaultCount: user.vault.length,
  };
}

export async function getOrCreateUser(uid: string, username: string, isDemo: boolean): Promise<SubUser> {
  const repo = getRepository();
  const existing = await repo.getUser(uid);
  if (existing) {
    if (existing.username !== username) {
      existing.username = username;
      await repo.saveUser(existing);
    }
    return existing;
  }
  const user: SubUser = {
    uid,
    username,
    isDemo,
    createdAt: now(),
    usage: { day: dayKey(), decodes: 0, votes: 0 },
    sense: 0,
    votesTotal: 0,
    streak: { day: '', count: 0 },
    vault: [],
  };
  return repo.saveUser(user);
}
