import 'server-only';
import { randomUUID } from 'crypto';
import type { Category, DecodeResult, Lang, Poll, PollLocale, PollView, PollVote, SubUser, Tally } from '@/types';
import { SEED_POLLS } from '@/data/polls';
import { safetyCheck } from './decoder';
import { generateJson } from './gemini';
import { scrubPII } from './privacy';

const zero = (): [number, number, number] => [0, 0, 0];

export function tallyOf(votes: PollVote[]): Tally {
  const t: Tally = { M: zero(), F: zero(), total: 0 };
  for (const v of votes) {
    t[v.gender][v.choice] += 1;
    t.total += 1;
  }
  return t;
}

const pct = (arr: [number, number, number]) => {
  const sum = arr[0] + arr[1] + arr[2];
  return sum ? arr.map((n) => (n / sum) * 100) : [0, 0, 0];
};

/** 남녀 의견 차이: 선택지별 |남%-여%| 중 최대값 */
export function gapOf(m: [number, number, number], f: [number, number, number]): number {
  const pm = pct(m);
  const pf = pct(f);
  return Math.round(Math.max(...pm.map((v, i) => Math.abs(v - pf[i]))));
}

/** 가장 많이 선택된 보기 (실제 표가 적으면 AI 예측 + 시뮬레이션 반영) */
export function majorityOf(poll: Poll, tally: Tally): 0 | 1 | 2 {
  const sim = poll.simulated;
  const score = [0, 1, 2].map((i) => {
    const real = tally.M[i] + tally.F[i];
    const s = sim ? sim.M[i] + sim.F[i] : 0;
    const pred = (poll.prediction.M[i] + poll.prediction.F[i]) / 100; // 약 2표 가중
    return real * 3 + s + pred;
  });
  return score.indexOf(Math.max(...score)) as 0 | 1 | 2;
}

export function toView(poll: Poll, votes: PollVote[], viewer: SubUser | null, lang: Lang): PollView {
  const mine = votes.find((v) => v.uid === viewer?.uid) ?? null;
  const isAuthor = !!viewer && poll.authorUid === viewer.uid;
  const reveal = !!mine || isAuthor;
  const tally = tallyOf(votes);
  const sim = poll.simulated
    ? { M: poll.simulated.M, F: poll.simulated.F, total: [...poll.simulated.M, ...poll.simulated.F].reduce((a, b) => a + b, 0) }
    : null;

  let gap: number | null = null;
  if (tally.total >= 4) gap = gapOf(tally.M, tally.F);
  else if (sim && sim.total) gap = gapOf(sim.M, sim.F);
  else gap = gapOf(poll.prediction.M, poll.prediction.F);

  const seedFallback = poll.origin === 'seed' ? SEED_POLLS.find((s) => s.id === poll.id) : undefined;
  const locale = poll[lang] ?? seedFallback?.[lang] ?? poll.en;

  return {
    id: poll.id,
    origin: poll.origin,
    category: poll.category,
    locale,
    hot: !!poll.hot,
    createdAt: poll.createdAt,
    mine: isAuthor,
    myChoice: mine ? mine.choice : null,
    tally: reveal ? tally : null,
    simulated: reveal ? sim : null,
    prediction: reveal ? poll.prediction : null,
    gap,
    reactions: {
      hit: poll.reactions?.hit ?? 0,
      redflag: poll.reactions?.redflag ?? 0,
      oof: poll.reactions?.oof ?? 0,
      twist: poll.reactions?.twist ?? 0,
    },
    myReaction: viewer && poll.userReactions ? (poll.userReactions[viewer.uid] ?? null) : null,
  };
}

/* ------------------------------------------------------------------ */
/* 사용자 사연 → 익명 딜레마 카드 (문화 등가 재창작)                    */
/* ------------------------------------------------------------------ */

interface GeminiPoll {
  safety?: string;
  ko?: Partial<PollLocale>;
  en?: Partial<PollLocale>;
  prediction?: { M?: number[]; F?: number[] };
}

const SYSTEM = `You turn a private message dilemma into an anonymous public poll card for a "Mars vs Venus" jury.
Rules:
- Remove ALL real names, places, companies, numbers that identify people. Use generic roles (partner, boss, friend, mom).
- Keep only the essential 1-3 message lines.
- Create a Korean version and an English version by CULTURAL EQUIVALENCE (transcreation), not literal translation: adapt honorifics, messenger habits (ㅋ/ㅎㅎ vs haha, 카톡 vs text/DM, 정산 vs Venmo) so each feels native.
- Exactly 3 short, distinct, neutral answer options about the hidden meaning.
- prediction: your best guess of % of men (M) and women (F) choosing each option, each array sums to 100.
- safety: 'self_harm_or_violence' | 'nsfw' | 'hate_or_doxxing' | 'safe'.
Return ONLY JSON: {"safety":"safe","ko":{"title":"","context":"","lines":[{"speaker":"me|them","text":""}],"question":"","options":["","",""]},"en":{...same},"prediction":{"M":[0,0,0],"F":[0,0,0]}}`;

function normTriple(arr: unknown): [number, number, number] | null {
  if (!Array.isArray(arr) || arr.length !== 3 || !arr.every((n) => typeof n === 'number' && n >= 0)) return null;
  const sum = arr[0] + arr[1] + arr[2];
  if (!sum) return null;
  const a = arr.map((n: number) => Math.round((n / sum) * 100));
  a[2] = 100 - a[0] - a[1];
  return a as [number, number, number];
}

function normLocale(l: Partial<PollLocale> | undefined): PollLocale | null {
  if (!l || !Array.isArray(l.options) || l.options.length !== 3 || !Array.isArray(l.lines) || !l.lines.length) return null;
  const s = (v: unknown, max: number) => (typeof v === 'string' ? scrubPII(v.trim()).text.slice(0, max) : '');
  const lines = l.lines
    .filter((x) => x && typeof x.text === 'string' && x.text.trim())
    .slice(0, 4)
    .map((x) => ({ speaker: x.speaker === 'me' ? ('me' as const) : ('them' as const), text: s(x.text, 220) }));
  const options = l.options.map((o) => s(o, 80)) as [string, string, string];
  if (!lines.length || options.some((o) => !o)) return null;
  return { title: s(l.title, 60) || '?', context: s(l.context, 200), lines, question: s(l.question, 80) || '?', options };
}

const DEFAULT_OPTIONS: Record<'ko' | 'en', [string, string, string]> = {
  ko: ['별 뜻 없음 — 말 그대로', '서운함·불만 신호', '내 다음 행동을 보는 테스트'],
  en: ['Nothing hidden — take it literally', 'A sign of hurt or frustration', "A test of what you'll do next"],
};

/** Gemini 미사용/실패 시: 해독 결과로 같은 언어 카드를 만들고 반대 언어는 기본 문구로 채움 */
function engineCard(result: DecodeResult): { ko: PollLocale; en: PollLocale } {
  const lines = result.dialogue.slice(-3).map((l) => ({ speaker: l.speaker, text: scrubPII(l.text).text.slice(0, 220) }));
  const ko: PollLocale = {
    title: '이 메시지, 무슨 뜻일까?',
    context: '실제 사용자가 받은 메시지예요. (이름·연락처 자동 삭제)',
    lines,
    question: '상대의 진짜 속마음은?',
    options: DEFAULT_OPTIONS.ko,
  };
  const en: PollLocale = {
    title: 'What does this message mean?',
    context: 'A real message a user received, shown in its original language. (Names & contacts removed)',
    lines,
    question: "What's the real meaning?",
    options: DEFAULT_OPTIONS.en,
  };
  return { ko, en };
}

export async function buildUserPoll(
  result: DecodeResult,
  note: string,
  author: SubUser,
): Promise<{ poll: Poll | null; blocked: DecodeResult['safety'] | null }> {
  const raw = result.dialogue.map((l) => `${l.speaker === 'me' ? 'ME' : 'THEM'}: ${l.text}`).join('\n');
  const local = safetyCheck(`${raw}\n${note}`);
  if (local !== 'safe' || result.safety !== 'safe') return { poll: null, blocked: local !== 'safe' ? local : result.safety };

  const g = await generateJson<GeminiPoll>({
    system: SYSTEM,
    text: `CATEGORY=${result.category}\nEXTRA_CONTEXT=${scrubPII(note).text.slice(0, 300)}\nDIALOGUE:\n${scrubPII(raw).text}`,
    maxOutputTokens: 1100,
    temperature: 0.6,
  });

  if (g?.safety && g.safety !== 'safe') return { poll: null, blocked: g.safety as DecodeResult['safety'] };

  const ko = normLocale(g?.ko);
  const en = normLocale(g?.en);
  const card = ko && en ? { ko, en } : engineCard(result);
  const predM = normTriple(g?.prediction?.M) ?? [34, 33, 33];
  const predF = normTriple(g?.prediction?.F) ?? [33, 34, 33];

  const poll: Poll = {
    id: `u-${randomUUID().slice(0, 12)}`,
    origin: 'user',
    category: result.category as Category,
    ko: card.ko,
    en: card.en,
    prediction: { M: predM, F: predF },
    authorUid: author.uid,
    status: 'active',
    reports: [],
    createdAt: new Date().toISOString(),
  };
  return { poll, blocked: null };
}

/** 심사위원 데모: AI 예측 분포를 따라 시뮬레이션 표 n개 생성 (실제 표와 분리) */
export function simulateVotes(poll: Poll, n = 10): Poll {
  const sim = poll.simulated ?? { M: zero(), F: zero() };
  const pick = (dist: [number, number, number]) => {
    const r = Math.random() * 100;
    return r < dist[0] ? 0 : r < dist[0] + dist[1] ? 1 : 2;
  };
  for (let i = 0; i < n; i++) {
    const g = i % 2 === 0 ? 'M' : 'F';
    sim[g][pick(poll.prediction[g])] += 1;
  }
  return { ...poll, simulated: sim };
}
