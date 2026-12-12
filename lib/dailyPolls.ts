import 'server-only';
import type { Category, Poll, PollLocale } from '@/types';
import { dayKey } from './constants';
import { generateJson } from './gemini';
import { withLock } from './lock';
import { scrubPII } from './privacy';
import { getRepository } from './repository';

const CATS: Category[] = ['couple', 'dating', 'work', 'family', 'friends', 'community'];

interface DailyItem {
  category?: string;
  ko?: Partial<PollLocale>;
  en?: Partial<PollLocale>;
  ja?: Partial<PollLocale>;
  zh?: Partial<PollLocale>;
  vi?: Partial<PollLocale>;
  es?: Partial<PollLocale>;
  prediction?: { M?: number[]; F?: number[] };
}

function normLoc(l: Partial<PollLocale> | undefined): PollLocale | null {
  if (!l || !Array.isArray(l.options) || l.options.length !== 3 || !Array.isArray(l.lines) || !l.lines.length) return null;
  const s = (v: unknown, max: number) => (typeof v === 'string' ? scrubPII(v.trim()).text.slice(0, max) : '');
  const lines = l.lines
    .filter((x) => x && typeof x.text === 'string' && x.text.trim())
    .slice(0, 3)
    .map((x) => ({ speaker: x.speaker === 'me' ? ('me' as const) : ('them' as const), text: s(x.text, 220) }));
  const options = l.options.map((o) => s(o, 80)) as [string, string, string];
  if (!lines.length || options.some((o) => !o)) return null;
  return { title: s(l.title, 70) || '?', context: s(l.context, 200), lines, question: s(l.question, 90) || '?', options };
}

function normTriple(arr: unknown): [number, number, number] {
  if (!Array.isArray(arr) || arr.length !== 3 || !arr.every((n) => typeof n === 'number' && n >= 0)) return [34, 33, 33];
  const sum = arr[0] + arr[1] + arr[2];
  if (!sum) return [34, 33, 33];
  const a = arr.map((n: number) => Math.round((n / sum) * 100));
  a[2] = 100 - a[0] - a[1];
  return a as [number, number, number];
}

const SYSTEM = `You are the Chief Question Curator for SubTone's "Mars vs Venus" live jury.
Generate 3 brand-new, highly relatable everyday text-message subtext dilemmas that spark debate between men and women.
Rules:
- Each item must belong to the requested category.
- Include 1-3 short realistic chat lines (speaker: "me" or "them") and 3 distinct, non-obvious answer options.
- Transcreate each dilemma into ALL 6 languages (ko, en, ja, zh, vi, es) using cultural equivalence (natural messenger slang/tone per country, never robotic literal translation).
- Include prediction: {"M":[a,b,c],"F":[d,e,f]} summing to 100.
Return ONLY JSON: {"items":[{"category":"couple","ko":{"title":"","context":"","lines":[{"speaker":"them","text":""}],"question":"","options":["","",""]},"en":{...},"ja":{...},"zh":{...},"vi":{...},"es":{...},"prediction":{"M":[0,0,0],"F":[0,0,0]}}]}`;

type G = typeof globalThis & { __subtoneDailyDay?: string };

/**
 * 매일 3개의 신규 6개국어 딜레마를 1회 생성해 저장 (Cron 또는 첫 조회 시 1회 실행)
 */
export async function ensureDailyPolls(): Promise<number> {
  const today = dayKey();
  const g = globalThis as G;
  if (g.__subtoneDailyDay === today) return 0;

  return withLock(`daily:${today}`, async () => {
    if (g.__subtoneDailyDay === today) return 0;
    const repo = getRepository();
    const existing = await repo.listPolls();
    const prefix = `daily-${today}-`;
    if (existing.some((p) => p.id.startsWith(prefix))) {
      g.__subtoneDailyDay = today;
      return 0;
    }

    const seq = await repo.incrementCounter(`daily_gen:${today}`);
    if (seq > 1) {
      g.__subtoneDailyDay = today;
      return 0;
    }

    const daySeed = Number(today.replace(/-/g, '')) || 1;
    const picked = [0, 1, 2].map((i) => CATS[(daySeed + i) % CATS.length]);
    const res = await generateJson<{ items?: DailyItem[] }>({
      system: SYSTEM,
      text: `DATE=${today}\nCATEGORIES=${picked.join(', ')}\nCreate 3 fresh, vivid, modern dilemmas (one per category above).`,
      maxOutputTokens: 3200,
      temperature: 0.75,
    });

    const items = Array.isArray(res?.items) ? res.items.slice(0, 3) : [];
    let created = 0;
    const now = new Date().toISOString();

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const ko = normLoc(it.ko);
      const en = normLoc(it.en);
      if (!ko || !en) continue;
      const cat = CATS.includes(it.category as Category) ? (it.category as Category) : picked[i];
      const poll: Poll = {
        id: `${prefix}${i + 1}`,
        origin: 'seed',
        category: cat,
        ko,
        en,
        ja: normLoc(it.ja) ?? undefined,
        zh: normLoc(it.zh) ?? undefined,
        vi: normLoc(it.vi) ?? undefined,
        es: normLoc(it.es) ?? undefined,
        prediction: { M: normTriple(it.prediction?.M), F: normTriple(it.prediction?.F) },
        status: 'active',
        reports: [],
        hot: i === 0,
        createdAt: now,
      };
      await repo.savePoll(poll);
      created += 1;
    }

    g.__subtoneDailyDay = today;
    return created;
  });
}
