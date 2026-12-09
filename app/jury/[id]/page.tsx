'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { PollView } from '@/types';
import { useApp } from '@/components/AppProvider';
import { PollCard } from '@/components/PollCard';
import { api } from '@/lib/apiClient';

export default function PollDetailPage({ params }: { params: { id: string } }) {
  const { t, lang, ready } = useApp();
  const [poll, setPoll] = useState<PollView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setPoll(null);
    api<{ poll: PollView }>(`/api/polls/one?id=${encodeURIComponent(params.id)}&lang=${lang}`)
      .then((r) => {
        if (!cancelled) setPoll(r.poll);
      })
      .catch((e) => {
        if (!cancelled) setError((e as Error).message);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, lang, params.id]);

  return (
    <div className="space-y-4 pt-2">
      <Link href="/jury" className="text-sm font-bold text-ink-mute">
        ← {t.juryTitle}
      </Link>
      {error && <div className="card p-6 text-center text-sm text-ink-soft">{error}</div>}
      {!poll && !error && <div className="card h-72 animate-pulseSoft" />}
      {poll && <PollCard key={`${poll.id}-${lang}`} poll={poll} />}
      <Link href="/" className="btn-line w-full">
        {t.heroTitle}
      </Link>
    </div>
  );
}
