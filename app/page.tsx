'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeftRight, ArrowRight, Ban, Check, ClipboardPaste, Copy, Download, History, Image as ImageIcon, ImagePlus, Lightbulb, Loader2, Lock, RotateCcw, Scale, ShieldCheck, X } from 'lucide-react';
import type { Category, DecodeResponse, DecodeResult, Lang, PassResponse, PollView, RelationSlot, UserProfile } from '@/types';
import { useApp } from '@/components/AppProvider';
import { DangerGauge } from '@/components/DangerGauge';
import { PollCard } from '@/components/PollCard';
import { ApiError, api } from '@/lib/apiClient';
import { LANGS } from '@/lib/constants';
import { CATEGORY_LABEL, RELATION_LABEL, SAMPLES } from '@/lib/i18n';
import { compressImage } from '@/lib/image';
import { scrubPII } from '@/lib/privacy';
import { shareDecodeCard } from '@/lib/shareCard';

const CATS: Category[] = ['couple', 'dating', 'work', 'family', 'friends', 'community'];
const RECENT_KEY = 'st_recent_decodes';

interface RecentItem {
  id: string;
  lang?: Lang;
  label: string;
  result: DecodeResult;
}

export default function DecodePage() {
  const { t, lang, ready, profile, setProfile, authError, reconnect, toast } = useApp();
  const [text, setText] = useState('');
  const [image, setImage] = useState<{ mime: 'image/webp' | 'image/jpeg'; base64: string; bytes: number } | null>(null);
  const [category, setCategory] = useState<Category>('couple');
  const [mySide, setMySide] = useState<'right' | 'left'>('right');
  const [slots, setSlots] = useState<RelationSlot[]>([]);
  const [slotId, setSlotId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DecodeResult | null>(null);
  const [resultLang, setResultLang] = useState<Lang | null>(null);
  const [recent, setRecent] = useState<RecentItem[]>([]);
  const [quotaOut, setQuotaOut] = useState(false);
  const [featuredPoll, setFeaturedPoll] = useState<PollView | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setFeaturedPoll(null);
    api<{ polls: PollView[] }>(`/api/polls?lang=${lang}&category=all`)
      .then((r) => {
        if (cancelled) return;
        const next = r.polls.find((p) => p.myChoice === null && !p.mine && p.hot) ?? r.polls.find((p) => p.myChoice === null && !p.mine) ?? r.polls[0] ?? null;
        setFeaturedPoll(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [ready, lang]);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(RECENT_KEY);
      if (saved) setRecent(JSON.parse(saved) as RecentItem[]);
    } catch {
      /* 무시 */
    }
  }, []);

  useEffect(() => {
    setText((prev) => {
      for (const l of LANGS) {
        if (l === lang) continue;
        const idx = SAMPLES[l].findIndex((s) => s.text === prev);
        if (idx >= 0) return SAMPLES[lang][idx].text;
      }
      return prev;
    });
    if (resultLang && resultLang !== lang) {
      setResult(null);
      setResultLang(null);
    }
  }, [lang, resultLang]);

  useEffect(() => {
    if (!profile || profile.vaultCount === 0) return;
    api<PassResponse>('/api/pass')
      .then((r) => setSlots(r.vault))
      .catch(() => undefined);
  }, [profile?.uid, profile?.vaultCount]); // eslint-disable-line react-hooks/exhaustive-deps

  const quota = profile?.quota;

  const paste = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip) setText(clip.slice(0, 1500));
    } catch {
      toast(t.clipboardBlocked);
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      setImage(await compressImage(f));
    } catch (err) {
      toast((err as Error).message);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const run = async (opts?: { text?: string; category?: Category; side?: 'right' | 'left'; swapRetry?: boolean }) => {
    const nextSide = opts?.side ?? mySide;
    const body = {
      text: opts?.text !== undefined ? opts.text : text,
      image: opts?.text !== undefined ? undefined : image ? { mime: image.mime, base64: image.base64 } : undefined,
      category: opts?.category ?? category,
      mySide: nextSide,
      lang,
      slotId: slotId || undefined,
      swapRetry: opts?.swapRetry,
    };
    if (!body.text.trim() && !body.image) return;
    setBusy(true);
    setQuotaOut(false);
    try {
      const res = await api<DecodeResponse>('/api/decode', { body });
      setResult(res.result);
      setResultLang(lang);
      setProfile(res.profile);
      const snippet = (res.result.dialogue.find((l) => l.speaker === 'them')?.text ?? res.result.hidden).slice(0, 22);
      setRecent((prev) => {
        const next = [{ id: String(Date.now()), lang, label: `${res.result.danger}% · ${snippet}`, result: res.result }, ...prev.filter((x) => x.result.hidden !== res.result.hidden)].slice(0, 5);
        try {
          window.sessionStorage.setItem(RECENT_KEY, JSON.stringify(next));
        } catch {
          /* 무시 */
        }
        return next;
      });
      requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'QUOTA_EXCEEDED') setQuotaOut(true);
      else toast((err as Error).message || t.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  const trySample = (s: { category: Category; text: string }) => {
    setText(s.text);
    setCategory(s.category);
    setImage(null);
    void run({ text: s.text, category: s.category });
  };

  const swapAndRetry = () => {
    if (!image) return;
    const flipped = mySide === 'right' ? 'left' : 'right';
    setMySide(flipped);
    void run({ side: flipped, swapRetry: true });
  };

  const resetAll = () => {
    setText('');
    setImage(null);
    setResult(null);
    setResultLang(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const visibleRecent = recent.filter((item) => (item.lang ?? 'ko') === lang);

  if (ready && authError && !profile) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-ink-soft">{authError}</p>
        <button className="btn-ink mt-4" onClick={reconnect}>
          {t.signInRetry}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {!result && featuredPoll && (
        <section className="space-y-2 pt-1">
          <div className="flex items-center justify-between px-0.5">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-mars-soft px-2 py-0.5 text-[10px] font-extrabold text-mars-deep">
                {t.homeJuryBadge}
              </span>
              <h2 className="mt-1 font-display text-[19px] font-extrabold leading-tight tracking-[-0.02em]">
                {t.homeJuryTitle}
              </h2>
            </div>
            <Link href="/jury" className="inline-flex items-center gap-1 text-[12px] font-bold text-ink-soft hover:text-ink">
              {t.homeJuryMore} <ArrowRight size={13} />
            </Link>
          </div>
          <PollCard key={`featured-${featuredPoll.id}-${lang}`} poll={featuredPoll} compact />
        </section>
      )}

      <section className="pt-2">
        {!result && featuredPoll && <p className="label mb-1">{t.homeDecodeLabel}</p>}
        <h1 className="font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em]">{t.heroTitle}</h1>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-mute">{t.heroSub}</p>
      </section>

      <section className="card overflow-hidden">
        <div className="flex h-1">
          <div className="flex-1 bg-mars" />
          <div className="flex-1 bg-venus" />
        </div>
        <div className="p-4">
          <div className="fade-x no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 pr-6">
          {CATS.map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={`chip shrink-0 ${category === c ? 'chip-on' : ''}`}>
              {CATEGORY_LABEL[lang][c]}
            </button>
          ))}
        </div>

        <div className="relative mt-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 1500))}
            placeholder={t.inputPlaceholder}
            rows={5}
            className="w-full resize-none rounded-2xl border border-paper-line bg-paper px-3.5 py-3 pr-10 text-[14.5px] leading-relaxed outline-none placeholder:text-ink-mute/60 focus:border-ink-soft"
          />
          {text && (
            <button
              onClick={() => setText('')}
              aria-label={t.clear}
              className="absolute right-2.5 top-2.5 rounded-full bg-paper-deep p-1 text-ink-mute transition hover:text-ink"
            >
              <X size={14} />
            </button>
          )}
        </div>

        {image && (
          <div className="mt-2 flex items-center justify-between rounded-2xl border border-dashed border-paper-line bg-paper-deep px-3 py-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft">
              <ImageIcon size={13} /> {Math.round(image.bytes / 1024)}KB · {t.mySide}:
              <button onClick={() => setMySide('right')} className={`ml-1 rounded-full px-2 py-0.5 ${mySide === 'right' ? 'bg-ink text-white' : 'bg-white'}`}>
                {t.sideRight}
              </button>
              <button onClick={() => setMySide('left')} className={`rounded-full px-2 py-0.5 ${mySide === 'left' ? 'bg-ink text-white' : 'bg-white'}`}>
                {t.sideLeft}
              </button>
            </span>
            <button onClick={() => setImage(null)} aria-label={t.removeImage} className="text-ink-mute">
              <X size={16} />
            </button>
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <button onClick={paste} className="chip">
            <ClipboardPaste size={12} /> {t.paste}
          </button>
          <button onClick={() => fileRef.current?.click()} className="chip">
            <ImagePlus size={12} /> {t.attach}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          {slots.length > 0 && (
            <select value={slotId} onChange={(e) => setSlotId(e.target.value)} className="chip appearance-none pr-3">
              <option value="">{t.slotNone}</option>
              {slots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {RELATION_LABEL[lang][s.kind]}
                </option>
              ))}
            </select>
          )}
        </div>

        <button className="btn-ink mt-3 w-full py-3.5 text-[14.5px]" disabled={busy || !ready || (!text.trim() && !image)} onClick={() => run()}>
          {busy ? <Loader2 size={17} className="animate-spin" /> : null}
          {busy ? t.decoding : t.decode}
        </button>

        <div className="mt-2.5 flex items-center justify-between text-[11px] font-semibold text-ink-mute">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck size={13} className="text-heat-safe" /> {t.privacyBadge}
          </span>
          {quota && <span className="tabular-nums">{t.quotaLeft(quota.remaining, quota.limit)}</span>}
        </div>
        </div>
      </section>

      {visibleRecent.length > 0 && (
        <section>
          <p className="label mb-1.5 flex items-center gap-1 px-1">
            <History size={11} /> {t.recentTitle}
          </p>
          <div className="fade-x no-scrollbar flex gap-1.5 overflow-x-auto pr-6">
            {visibleRecent.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setResult(item.result);
                  setResultLang(item.lang ?? 'ko');
                  requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
                }}
                className="chip shrink-0 bg-paper-deep"
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {!result && (
        <section>
          <p className="label mb-2 px-1">{t.samples}</p>
          <div className="grid grid-cols-2 gap-2">
            {SAMPLES[lang].map((s) => (
              <button
                key={s.label}
                disabled={busy || !ready}
                onClick={() => trySample(s)}
                className="rounded-2xl border border-paper-line bg-white px-3.5 py-3 text-left text-[12.5px] font-semibold leading-snug shadow-card transition active:scale-[0.98]"
              >
                {s.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {quotaOut && (
        <section className="card animate-rise border-venus/30 bg-venus-soft/40 p-4">
          <p className="font-extrabold">{t.quotaOut}</p>
          <p className="mt-1 text-sm text-ink-soft">{t.quotaOutSub}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link href="/jury" className="btn-line">
              {t.goVote}
            </Link>
            <Link href="/pass" className="btn-pro">
              {t.goPro}
            </Link>
          </div>
        </section>
      )}

      <div ref={resultRef} className="scroll-mt-20">
        {result && <ResultCard result={result} profile={profile} canSwap={!!image && !busy} onSwap={swapAndRetry} onReset={resetAll} />}
      </div>
    </div>
  );
}

function ResultCard({
  result,
  profile,
  canSwap,
  onSwap,
  onReset,
}: {
  result: DecodeResult;
  profile: UserProfile | null;
  canSwap: boolean;
  onSwap: () => void;
  onReset: () => void;
}) {
  const { t, lang, toast } = useApp();
  const tempLabel = result.temperature === 'DANGER' ? t.tempDANGER : result.temperature === 'CAUTION' ? t.tempCAUTION : t.tempSAFE;
  const accent = result.temperature === 'DANGER' ? 'bg-venus' : result.temperature === 'CAUTION' ? 'bg-heat-warn' : 'bg-heat-safe';

  const savePng = async () => {
    const res = await shareDecodeCard({
      danger: result.danger,
      tempLabel,
      surface: result.surface,
      hidden: result.hidden,
      lang,
    });
    if (res === 'downloaded') toast(t.cardSaved);
  };

  return (
    <div className="space-y-3">
      {result.safety === 'self_harm_or_violence' && (
        <section className="card animate-rise border-heat-danger/40 bg-red-50 p-4">
          <p className="font-extrabold text-heat-danger">{t.crisisTitle}</p>
          <p className="mt-1 text-sm text-ink-soft">{t.crisisBody}</p>
        </section>
      )}

      <section className="card animate-rise p-4">
        <DangerGauge value={result.danger} temperature={result.temperature} label={t.danger} tempLabel={tempLabel} />

        {/* 시그니처 행간 X-Ray 리빌: 흐릿한 겉말 → 절취선 → 고대비 속뜻 카드 */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-paper-line">
          {result.surface && (
            <div className="bg-paper-deep/80 px-3.5 py-2.5">
              <p className="label">{t.surface}</p>
              <p className="mt-0.5 text-[13px] text-ink-mute">{result.surface}</p>
            </div>
          )}
          <div className="flex items-center gap-2 border-y border-dashed border-paper-line bg-paper px-3 py-1">
            <span className="h-px flex-1 bg-paper-line" />
            <span className="text-[9px] font-extrabold tracking-[0.2em] text-ink-mute">{t.betweenLines}</span>
            <span className="h-px flex-1 bg-paper-line" />
          </div>
          <div className="relative bg-ink px-4 py-3.5 text-paper">
            <span className={`absolute inset-y-0 left-0 w-1.5 ${accent}`} />
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-pro">{t.hidden}</p>
            <p className="mt-1 text-[15px] font-bold leading-relaxed">{result.hidden}</p>
          </div>
        </div>

        {result.microCues.length > 0 && (
          <div className="mt-3">
            <p className="label mb-1.5">{t.cues}</p>
            <div className="flex flex-wrap gap-1.5">
              {result.microCues.map((c) => (
                <span key={c} className="rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}

        {result.vaultInsight && (
          <div className="mt-3 rounded-2xl bg-pro-soft px-3.5 py-2.5">
            <p className="label text-pro-deep">{t.vaultInsight}</p>
            <p className="mt-0.5 text-[13.5px] font-semibold">{result.vaultInsight}</p>
          </div>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button onClick={savePng} className="chip">
            <Download size={12} /> {t.saveCard}
          </button>
          {canSwap && (
            <button onClick={onSwap} className="chip">
              <ArrowLeftRight size={12} /> {t.swapSide}
            </button>
          )}
          <button onClick={onReset} className="chip ml-auto">
            <RotateCcw size={12} /> {t.newDecode}
          </button>
        </div>
      </section>

      <section className="card animate-rise p-4">
        <p className="label mb-2">{t.replies}</p>
        <div className="space-y-2">
          {(['warm', 'witty', 'firm'] as const).map((k) => {
            const best =
              result.category === 'work' || result.category === 'community'
                ? k === 'firm'
                : result.temperature === 'DANGER'
                  ? k === 'warm'
                  : result.temperature === 'CAUTION'
                    ? k === 'witty'
                    : k === 'warm';
            return <ReplyRow key={k} label={t[k]} text={result.replies[k]} tone={k} recommended={best} />;
          })}
        </div>

        {result.avoid && (
          <div className="mt-2.5 rounded-2xl border border-heat-danger/25 bg-red-50/60 px-3.5 py-2.5">
            <p className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-heat-danger">
              <Ban size={11} /> {t.avoid}
            </p>
            <p className="mt-1 text-[13.5px] font-medium text-ink-soft line-through decoration-heat-danger/40">{result.avoid}</p>
          </div>
        )}

        {result.tip && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-paper-deep px-3 py-2.5 text-[13px] text-ink-soft">
            <Lightbulb size={15} className="mt-0.5 shrink-0 text-ink" />
            <span>
              <span className="font-bold">{t.tip}</span> · {result.tip}
            </span>
          </p>
        )}
        {result.source === 'engine' && <p className="mt-2 text-right text-[10px] text-ink-mute">{t.engineNote}</p>}
      </section>

      {result.safety === 'safe' && <AskJury result={result} profile={profile} />}
    </div>
  );
}

function ReplyRow({ label, text, tone, recommended }: { label: string; text: string; tone: 'warm' | 'witty' | 'firm'; recommended?: boolean }) {
  const { t } = useApp();
  const [copied, setCopied] = useState(false);
  const color = tone === 'warm' ? 'bg-venus-soft text-venus-deep' : tone === 'witty' ? 'bg-pro-soft text-pro-deep' : 'bg-mars-soft text-mars-deep';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 무시 */
    }
  };
  return (
    <div className={`rounded-2xl border bg-white p-3 ${recommended ? 'border-ink/40 ring-1 ring-ink/10' : 'border-paper-line'}`}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${color}`}>{label}</span>
          {recommended && <span className="rounded-full bg-ink px-2 py-0.5 text-[10px] font-extrabold text-paper">{t.recommended}</span>}
        </div>
        <button onClick={copy} className="inline-flex items-center gap-1 text-[11px] font-bold text-ink-soft">
          {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? t.copied : t.copy}
        </button>
      </div>
      <p className="mt-1.5 text-[14px] leading-relaxed">{text}</p>
    </div>
  );
}

function AskJury({ result, profile }: { result: DecodeResult; profile: UserProfile | null }) {
  const { t, lang, setProfile, toast } = useApp();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [posted, setPosted] = useState<PollView | null>(null);
  const need = profile?.quota.votesNeededToPost ?? 0;

  const post = async () => {
    setBusy(true);
    try {
      const dialogue = result.dialogue.map((l) => ({ speaker: l.speaker, text: scrubPII(l.text).text.slice(0, 400) })).filter((l) => l.text.trim());
      const res = await api<{ poll: PollView; profile: UserProfile }>('/api/polls/create', {
        body: { category: result.category, lang, dialogue, note },
      });
      setPosted(res.poll);
      setProfile(res.profile);
      toast(t.posted);
    } catch (err) {
      toast((err as Error).message || t.errorGeneric);
    } finally {
      setBusy(false);
    }
  };

  if (posted) return <PollCard poll={posted} />;
  if (!result.dialogue.length) return null;

  return (
    <section className="card animate-rise overflow-hidden">
      <div className="flex h-1">
        <div className="flex-1 bg-mars" />
        <div className="flex-1 bg-venus" />
      </div>
      <div className="p-4">
        <p className="flex items-center gap-1.5 font-display text-[17px] font-extrabold tracking-tight">
          <Scale size={17} /> {t.askJury}
        </p>
        <p className="mt-0.5 text-[12px] text-ink-mute">{t.askJurySub}</p>
        <label className="label mt-3 block">{t.noteLabel}</label>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, 300))}
          placeholder={t.notePlaceholder}
          className="mt-1 w-full rounded-xl border border-paper-line bg-paper px-3 py-2.5 text-sm outline-none focus:border-ink-soft"
        />
        {need > 0 ? (
          <Link href="/jury" className="btn-line mt-3 w-full">
            <Lock size={14} /> {t.votesToPost(need)}
          </Link>
        ) : (
          <button className="btn-ink mt-3 w-full" disabled={busy} onClick={post}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : null}
            {busy ? t.posting : t.post}
          </button>
        )}
      </div>
    </section>
  );
}
