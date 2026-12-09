'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Flag, Lock, Share2, Zap } from 'lucide-react';
import type { PollView, ReactionKey, Tally, VoteResponse } from '@/types';
import { ApiError, api } from '@/lib/apiClient';
import { MIN_REAL_VOTES_FOR_TRUST } from '@/lib/constants';
import { CATEGORY_LABEL, REACTION_LABEL } from '@/lib/i18n';
import { buildShareUrl, shareLink } from '@/lib/piSdk';
import { useApp } from './AppProvider';

type Dist = { M: [number, number, number]; F: [number, number, number] };
const REACTIONS: ReactionKey[] = ['hit', 'redflag', 'oof', 'twist'];

const pct = (arr: [number, number, number]) => {
  const s = arr[0] + arr[1] + arr[2];
  return s ? arr.map((n) => Math.round((n / s) * 100)) : [0, 0, 0];
};

function pickSource(p: PollView): { dist: Dist; kind: 'real' | 'sim' | 'ai'; real: number } | null {
  const real = p.tally?.total ?? 0;
  if (p.tally && real >= MIN_REAL_VOTES_FOR_TRUST) return { dist: p.tally, kind: 'real', real };
  if (p.simulated && p.simulated.total > 0) {
    const merged: Tally = {
      M: p.simulated.M.map((n, i) => n + (p.tally?.M[i] ?? 0)) as [number, number, number],
      F: p.simulated.F.map((n, i) => n + (p.tally?.F[i] ?? 0)) as [number, number, number],
      total: p.simulated.total + real,
    };
    return { dist: merged, kind: 'sim', real };
  }
  if (p.prediction) return { dist: p.prediction, kind: 'ai', real };
  return null;
}

export function PollCard({ poll: initial, compact = false }: { poll: PollView; compact?: boolean }) {
  const { t, lang, mode, requirePersona, setProfile, toast } = useApp();
  const [poll, setPoll] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);

  const voted = poll.myChoice !== null;
  const reveal = voted || poll.mine || (poll.simulated?.total ?? 0) > 0;
  const source = reveal ? pickSource(poll) : null;
  const mPct = source ? pct(source.dist.M) : [0, 0, 0];
  const fPct = source ? pct(source.dist.F) : [0, 0, 0];
  const myChoice = poll.myChoice;
  let myOverallPct: number | null = null;
  if (reveal && source && myChoice !== null) {
    const total =
      source.dist.M[0] + source.dist.M[1] + source.dist.M[2] + source.dist.F[0] + source.dist.F[1] + source.dist.F[2];
    const picked = source.dist.M[myChoice] + source.dist.F[myChoice];
    myOverallPct = total > 0 ? Math.round((picked / total) * 100) : null;
  }

  const vote = async (choice: 0 | 1 | 2) => {
    if (voted || poll.mine || busy) return;
    if (!(await requirePersona())) return;
    setBusy(true);
    try {
      const res = await api<VoteResponse>('/api/polls/vote', { body: { pollId: poll.id, choice, lang } });
      setPoll(res.poll);
      setProfile(res.profile);
      toast(t.senseGain(res.senseGain));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DUPLICATE') toast(err.message);
      else toast((err as Error).message || t.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  const react = async (reaction: ReactionKey) => {
    try {
      const res = await api<{ reactions: Record<ReactionKey, number>; myReaction: ReactionKey | null }>('/api/polls/react', {
        body: { pollId: poll.id, reaction },
      });
      setPoll((p) => ({ ...p, reactions: res.reactions, myReaction: res.myReaction }));
    } catch (err) {
      toast((err as Error).message);
    }
  };

  const simulate = async () => {
    setBusy(true);
    try {
      const res = await api<{ poll: PollView }>('/api/polls/simulate', { body: { pollId: poll.id, lang } });
      setPoll(res.poll);
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const r = await shareLink('SubTone', `${poll.locale.title} — ${t.shareText}`, buildShareUrl(`/jury/${poll.id}`));
    if (r === 'clipboard') toast(t.shared);
  };

  const report = async () => {
    try {
      await api('/api/polls/report', { body: { pollId: poll.id } });
      setReported(true);
      toast(t.reported);
    } catch (err) {
      toast((err as Error).message);
    }
  };

  return (
    <article className="card animate-rise overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-paper-deep px-2.5 py-0.5 text-[11px] font-bold text-ink-soft">{CATEGORY_LABEL[lang][poll.category]}</span>
          {poll.hot && <span className="rounded-full bg-venus px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white">{t.hot}</span>}
          {poll.mine && <span className="rounded-full bg-pro-soft px-2 py-0.5 text-[10px] font-extrabold text-pro-deep">{t.mine}</span>}
        </div>
        {poll.gap !== null && poll.gap >= 15 && (
          <span className="rounded-full bg-ink px-2.5 py-0.5 text-[10px] font-extrabold tracking-tight text-paper">
            {t.gapBadge(poll.gap)}
          </span>
        )}
      </div>

      <Link href={`/jury/${poll.id}`} className="block px-4 pt-2.5">
        <h3 className="font-display text-[17px] font-extrabold leading-snug tracking-[-0.02em]">{poll.locale.title}</h3>
        {!compact && poll.locale.context && <p className="mt-1 text-[13px] leading-relaxed text-ink-mute">{poll.locale.context}</p>}
      </Link>

      <div className="mx-4 mt-3 space-y-1.5 rounded-2xl bg-paper-deep p-3">
        {poll.locale.lines.map((l, i) => (
          <div key={i} className={l.speaker === 'me' ? 'bubble-me' : 'bubble-them'}>
            {l.text}
          </div>
        ))}
      </div>

      <div className="px-4 pb-4 pt-3">
        <p className="mb-2 text-[13.5px] font-extrabold tracking-tight">{poll.locale.question}</p>
        <div className="space-y-2">
          {poll.locale.options.map((opt, i) => {
            const mine = poll.myChoice === i;
            return (
              <button
                key={i}
                disabled={busy || voted || poll.mine}
                onClick={() => vote(i as 0 | 1 | 2)}
                className={`w-full rounded-2xl border px-3.5 py-2.5 text-left transition ${
                  mine ? 'border-ink bg-ink/[0.03]' : 'border-paper-line bg-white'
                } ${!reveal ? 'active:scale-[0.99] hover:border-ink-soft' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[13px] font-semibold leading-snug">
                    <span className="mr-1.5 font-extrabold text-ink-mute">{'ABC'[i]}</span>
                    {opt}
                  </span>
                  {mine && <Check size={14} strokeWidth={3} className="mt-0.5 shrink-0 text-ink" />}
                </div>

        {reveal && source && (
                  <div className="mt-2 space-y-1">
                    <Bar label={t.men} value={mPct[i]} tone="mars" />
                    <Bar label={t.women} value={fPct[i]} tone="venus" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {!reveal && (
          <p className="mt-2.5 flex items-center justify-center gap-1 text-[11px] font-semibold text-ink-mute">
            <Lock size={11} /> {t.voteToReveal}
          </p>
        )}

        {myOverallPct !== null && myChoice !== null && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-ink/15 bg-ink/[0.04] px-3 py-2 text-[11.5px] font-bold text-ink">
            <span>
              {myOverallPct >= 50
                ? t.myPickMajority(myOverallPct)
                : myOverallPct >= 25
                  ? t.myPickSplit(myOverallPct)
                  : t.myPickMinority(myOverallPct)}
            </span>
            <span className="shrink-0 tabular-nums text-ink-soft">
              {t.myPickGenderGap(mPct[myChoice], fPct[myChoice])}
            </span>
          </div>
        )}

        {reveal && source && (
          <div className="mt-3 rounded-xl bg-paper-deep px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
            <span className="font-bold">
              {source.kind === 'real' ? t.realVotes : source.kind === 'sim' ? t.simVotes : t.aiPrediction}
            </span>
            {source.kind !== 'real' && <> · {t.lowVotesNote(source.real)}</>}
            {source.kind === 'real' && <> · {t.votes(source.real)}</>}
          </div>
        )}

        {/* 공감 스탬프 4종 (무이모지) */}
        <div className="mt-3">
          <p className="label mb-1.5">{t.reactionTitle}</p>
          <div className="flex flex-wrap gap-1.5">
            {REACTIONS.map((key) => {
              const active = poll.myReaction === key;
              const count = poll.reactions?.[key] ?? 0;
              return (
                <button
                  key={key}
                  onClick={() => react(key)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition active:scale-95 ${
                    active ? 'border-ink bg-ink text-white' : 'border-paper-line bg-paper text-ink-soft'
                  }`}
                >
                  <span>{REACTION_LABEL[lang][key]}</span>
                  {count > 0 && <span className="tabular-nums opacity-75">{count}</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-paper-line/70 pt-3">
          <div className="flex gap-1.5">
            <button onClick={share} className="chip">
              <Share2 size={12} /> {t.share}
            </button>
            {!poll.mine && poll.origin === 'user' && (
              <button onClick={report} disabled={reported} className="chip">
                <Flag size={12} /> {t.report}
              </button>
            )}
          </div>
          {mode === 'demo' && (
            <button onClick={simulate} disabled={busy} className="inline-flex items-center gap-1 text-[11px] font-bold text-mars-deep underline-offset-2 hover:underline">
              <Zap size={12} /> {t.simulate}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function Bar({ label, value, tone }: { label: string; value: number; tone: 'mars' | 'venus' }) {
  return (
    <div className="flex items-center gap-2">
      <span className={`w-9 shrink-0 text-[10px] font-bold ${tone === 'mars' ? 'text-mars-deep' : 'text-venus-deep'}`}>{label}</span>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper-deep">
        <div
          className={`h-full rounded-full transition-[width] duration-700 ease-out ${tone === 'mars' ? 'bg-mars' : 'bg-venus'} ${value === 0 ? 'opacity-0' : ''}`}
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="w-8 shrink-0 text-right text-[11px] font-extrabold tabular-nums">{value}%</span>
    </div>
  );
}
