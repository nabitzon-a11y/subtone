'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Flag, Share2 } from 'lucide-react';
import type { PollView, Tally, VoteResponse } from '@/types';
import { ApiError, api } from '@/lib/apiClient';
import { MIN_REAL_VOTES_FOR_TRUST } from '@/lib/constants';
import { CATEGORY_LABEL } from '@/lib/i18n';
import { buildShareUrl, shareLink } from '@/lib/piSdk';
import { useApp } from './AppProvider';

type Dist = { M: [number, number, number]; F: [number, number, number] };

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
          <span className="text-[11px] font-bold text-ink-mute">{CATEGORY_LABEL[lang][poll.category]}</span>
          {poll.hot && <span className="rounded-full bg-venus px-1.5 py-0.5 text-[9px] font-black text-white">{t.hot}</span>}
          {poll.mine && <span className="rounded-full bg-pro-soft px-1.5 py-0.5 text-[9px] font-black text-pro-deep">{t.mine}</span>}
        </div>
        {poll.gap !== null && poll.gap >= 15 && (
          <span className="rounded-full bg-gradient-to-r from-mars-soft to-venus-soft px-2 py-0.5 text-[10px] font-extrabold text-ink">
            🔥 {t.gapBadge(poll.gap)}
          </span>
        )}
      </div>

      <Link href={`/jury/${poll.id}`} className="block px-4 pt-2">
        <h3 className="font-serif text-[17px] font-black leading-snug">{poll.locale.title}</h3>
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
        <p className="mb-2 text-sm font-extrabold">{poll.locale.question}</p>
        <div className="space-y-2">
          {poll.locale.options.map((opt, i) => {
            const mine = poll.myChoice === i;
            return (
              <button
                key={i}
                disabled={busy || voted || poll.mine}
                onClick={() => vote(i as 0 | 1 | 2)}
                className={`w-full rounded-2xl border px-3 py-2.5 text-left transition ${
                  mine ? 'border-ink bg-ink/[0.03]' : 'border-paper-line bg-white'
                } ${!reveal ? 'active:scale-[0.99] hover:border-ink-soft' : ''}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[13px] font-semibold leading-snug">
                    <span className="mr-1.5 font-black text-ink-mute">{'ABC'[i]}</span>
                    {opt}
                  </span>
                  {mine && <span className="shrink-0 text-[11px] font-black">✓</span>}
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

        {!reveal && <p className="mt-2 text-center text-[11px] font-semibold text-ink-mute">🔒 {t.voteToReveal}</p>}

        {reveal && source && (
          <div className="mt-3 rounded-xl bg-paper-deep px-3 py-2 text-[11px] leading-relaxed text-ink-soft">
            <span className="font-bold">
              {source.kind === 'real' ? t.realVotes : source.kind === 'sim' ? t.simVotes : t.aiPrediction}
            </span>
            {source.kind !== 'real' && <> · {t.lowVotesNote(source.real)}</>}
            {source.kind === 'real' && <> · {t.votes(source.real)}</>}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between">
          <div className="flex gap-1">
            <button onClick={share} className="chip">
              <Share2 size={13} /> {t.share}
            </button>
            {!poll.mine && poll.origin === 'user' && (
              <button onClick={report} disabled={reported} className="chip">
                <Flag size={13} /> {t.report}
              </button>
            )}
          </div>
          {mode === 'demo' && (
            <button onClick={simulate} disabled={busy} className="text-[11px] font-bold text-mars-deep underline-offset-2 hover:underline">
              {t.simulate}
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
      <span className="w-8 shrink-0 text-right text-[11px] font-black tabular-nums">{value}%</span>
    </div>
  );
}

