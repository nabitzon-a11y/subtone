'use client';

import { useEffect, useState } from 'react';
import type { Category, PollView, UserProfile } from '@/types';
import { useApp } from '@/components/AppProvider';
import { PollCard } from '@/components/PollCard';
import { api } from '@/lib/apiClient';
import { CATEGORY_LABEL } from '@/lib/i18n';

const FILTERS: Array<Category | 'all'> = ['all', 'couple', 'dating', 'work', 'family', 'friends', 'community'];

export default function JuryPage() {
  const { t, lang, ready, profile, setProfile } = useApp();
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const [polls, setPolls] = useState<PollView[] | null>(null);

  useEffect(() => {
    if (!ready) return;
    setPolls(null);
    api<{ polls: PollView[]; profile: UserProfile | null }>(`/api/polls?lang=${lang}&category=${filter}`)
      .then((r) => {
        setPolls(r.polls);
        if (r.profile) setProfile(r.profile);
      })
      .catch(() => setPolls([]));
  }, [ready, lang, filter, setProfile]);

  const q = profile?.quota;

  return (
    <div className="space-y-4">
      <section className="pt-2">
        <div className="mb-1.5 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-mars-soft px-2 py-0.5 text-[10px] font-extrabold text-mars-deep">
            <span className="h-1.5 w-1.5 rounded-full bg-mars" /> {t.men}
          </span>
          <span className="text-[10px] font-bold text-ink-mute">VS</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-venus-soft px-2 py-0.5 text-[10px] font-extrabold text-venus-deep">
            <span className="h-1.5 w-1.5 rounded-full bg-venus" /> {t.women}
          </span>
        </div>
        <h1 className="font-display text-[24px] font-extrabold leading-tight tracking-[-0.03em]">{t.juryTitle}</h1>
        <p className="mt-1 text-[13.5px] text-ink-mute">{t.jurySub}</p>
        {q && q.votesNeededToPost > 0 && (
          <div className="mt-3 rounded-2xl border border-paper-line bg-white px-3.5 py-2.5">
            <div className="flex items-center justify-between text-[12px] font-bold">
              <span>{t.votesProgress(q.votesToday, q.votesNeededToPost)}</span>
              <span className="tabular-nums text-ink-mute">{Math.min(q.votesToday, 3)}/3</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-deep">
              <div className="h-full rounded-full bg-gradient-to-r from-mars to-venus transition-all" style={{ width: `${(Math.min(q.votesToday, 3) / 3) * 100}%` }} />
            </div>
          </div>
        )}
      </section>

      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {FILTERS.map((c) => (
          <button key={c} onClick={() => setFilter(c)} className={`chip shrink-0 ${filter === c ? 'chip-on' : ''}`}>
            {CATEGORY_LABEL[lang][c]}
          </button>
        ))}
      </div>

      {!polls ? (
        <div className="space-y-3">
          {[0, 1].map((i) => (
            <div key={i} className="card h-64 animate-pulseSoft" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {polls.map((p) => (
            <PollCard key={`${p.id}-${lang}`} poll={p} compact={false} />
          ))}
        </div>
      )}
    </div>
  );
}
