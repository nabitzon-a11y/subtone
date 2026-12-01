'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, ClipboardPaste, Copy, ImagePlus, Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import type { Category, DecodeResponse, DecodeResult, PassResponse, PollView, RelationSlot, UserProfile } from '@/types';
import { useApp } from '@/components/AppProvider';
import { DangerGauge } from '@/components/DangerGauge';
import { PollCard } from '@/components/PollCard';
import { ApiError, api } from '@/lib/apiClient';
import { CATEGORY_LABEL, RELATION_LABEL, SAMPLES } from '@/lib/i18n';
import { compressImage } from '@/lib/image';
import { scrubPII } from '@/lib/privacy';

const CATS: Category[] = ['couple', 'dating', 'work', 'family', 'friends', 'community'];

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
  const [quotaOut, setQuotaOut] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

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
      toast(lang === 'ko' ? '붙여넣기 권한이 없어요. 길게 눌러 붙여넣어 주세요.' : 'Clipboard blocked — long-press to paste.');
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

  const run = async (override?: { text: string; category: Category }) => {
    const body = {
      text: override ? override.text : text,
      image: override ? undefined : image ? { mime: image.mime, base64: image.base64 } : undefined,
      category: override ? override.category : category,
      mySide,
      lang,
      slotId: slotId || undefined,
    };
    if (!body.text.trim() && !body.image) return;
    setBusy(true);
    setQuotaOut(false);
    try {
      const res = await api<DecodeResponse>('/api/decode', { body });
      setResult(res.result);
      setProfile(res.profile);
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
      <section className="pt-2">
        <h1 className="font-serif text-[28px] font-black leading-tight">{t.heroTitle}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-mute">{t.heroSub}</p>
      </section>

      {/* 입력 카드 */}
      <section className="card p-4">
        <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {CATS.map((c) => (
            <button key={c} onClick={() => setCategory(c)} className={`chip shrink-0 ${category === c ? 'chip-on' : ''}`}>
              {CATEGORY_LABEL[lang][c]}
            </button>
          ))}
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 1500))}
          placeholder={t.inputPlaceholder}
          rows={5}
          className="mt-3 w-full resize-none rounded-2xl border border-paper-line bg-paper px-3 py-3 text-[15px] leading-relaxed outline-none placeholder:text-ink-mute/60 focus:border-ink-soft"
        />

        {image && (
          <div className="mt-2 flex items-center justify-between rounded-2xl border border-dashed border-paper-line bg-paper-deep px-3 py-2">
            <span className="text-xs font-semibold text-ink-soft">
              🖼️ {Math.round(image.bytes / 1024)}KB · {t.mySide}:
              <button onClick={() => setMySide('right')} className={`ml-1.5 rounded-full px-2 py-0.5 ${mySide === 'right' ? 'bg-ink text-white' : 'bg-white'}`}>
                {t.sideRight}
              </button>
              <button onClick={() => setMySide('left')} className={`ml-1 rounded-full px-2 py-0.5 ${mySide === 'left' ? 'bg-ink text-white' : 'bg-white'}`}>
                {t.sideLeft}
              </button>
            </span>
            <button onClick={() => setImage(null)} aria-label={t.removeImage} className="text-ink-mute">
              <X size={16} />
            </button>
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <button onClick={paste} className="chip">
            <ClipboardPaste size={13} /> {t.paste}
          </button>
          <button onClick={() => fileRef.current?.click()} className="chip">
            <ImagePlus size={13} /> {t.attach}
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

        <button className="btn-ink mt-3 w-full py-3.5 text-[15px]" disabled={busy || !ready || (!text.trim() && !image)} onClick={() => run()}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : null}
          {busy ? t.decoding : t.decode}
        </button>

        <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-ink-mute">
          <span className="inline-flex items-center gap-1">
            <ShieldCheck size={13} className="text-heat-safe" /> {t.privacyBadge}
          </span>
          {quota && <span>{t.quotaLeft(quota.remaining, quota.limit)}</span>}
        </div>
      </section>

      {/* 예시 */}
      {!result && (
        <section>
          <p className="label mb-2 px-1">{t.samples}</p>
          <div className="grid grid-cols-2 gap-2">
            {SAMPLES[lang].map((s) => (
              <button
                key={s.label}
                disabled={busy || !ready}
                onClick={() => trySample(s)}
                className="rounded-2xl border border-paper-line bg-white px-3 py-3 text-left text-[13px] font-semibold leading-snug shadow-card transition active:scale-[0.98]"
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
        {result && <ResultCard result={result} profile={profile} />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ResultCard({ result, profile }: { result: DecodeResult; profile: UserProfile | null }) {
  const { t } = useApp();
  const tempLabel = result.temperature === 'DANGER' ? t.tempDANGER : result.temperature === 'CAUTION' ? t.tempCAUTION : t.tempSAFE;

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

        <div className="mt-4 space-y-2">
          {result.surface && (
            <div className="rounded-2xl bg-paper-deep px-3 py-2.5">
              <p className="label">{t.surface}</p>
              <p className="mt-0.5 text-sm text-ink-soft">{result.surface}</p>
            </div>
          )}
          <div className="rounded-2xl border-2 border-ink px-3 py-2.5">
            <p className="label text-ink">{t.hidden}</p>
            <p className="mt-0.5 text-[15px] font-bold leading-relaxed">{result.hidden}</p>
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
          <div className="mt-3 rounded-2xl bg-pro-soft px-3 py-2.5">
            <p className="label text-pro-deep">{t.vaultInsight}</p>
            <p className="mt-0.5 text-sm font-semibold">{result.vaultInsight}</p>
          </div>
        )}
      </section>

      <section className="card animate-rise p-4">
        <p className="label mb-2">{t.replies}</p>
        <div className="space-y-2">
          {(['warm', 'witty', 'firm'] as const).map((k) => (
            <ReplyRow key={k} label={t[k]} text={result.replies[k]} tone={k} />
          ))}
        </div>
        {result.tip && (
          <p className="mt-3 rounded-xl bg-paper-deep px-3 py-2 text-[13px] text-ink-soft">
            💡 <span className="font-bold">{t.tip}</span> · {result.tip}
          </p>
        )}
        {result.source === 'engine' && <p className="mt-2 text-right text-[10px] text-ink-mute">{t.engineNote}</p>}
      </section>

      {result.safety === 'safe' && <AskJury result={result} profile={profile} />}
    </div>
  );
}

function ReplyRow({ label, text, tone }: { label: string; text: string; tone: 'warm' | 'witty' | 'firm' }) {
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
    <div className="rounded-2xl border border-paper-line bg-white p-3">
      <div className="flex items-center justify-between">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-black ${color}`}>{label}</span>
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
      <div className="flex h-1.5">
        <div className="flex-1 bg-mars" />
        <div className="flex-1 bg-venus" />
      </div>
      <div className="p-4">
        <p className="font-serif text-lg font-black">⚖️ {t.askJury}</p>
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
