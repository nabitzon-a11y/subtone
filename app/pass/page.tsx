'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, ChevronRight, Clock, Flame, Loader2, Plus, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import type { Lang, LedgerEntry, PassResponse, RelationKind, RelationSlot, UserProfile } from '@/types';
import { useApp } from '@/components/AppProvider';
import { api } from '@/lib/apiClient';
import { PASS, PERSONA_LOCK_DAYS, VAULT } from '@/lib/constants';
import { AGE_LABEL, RELATION_LABEL } from '@/lib/i18n';
import { type PayStage, payProPass } from '@/lib/piSdk';

const DATE_LOCALE: Record<Lang, string> = {
  ko: 'ko-KR',
  en: 'en-US',
  ja: 'ja-JP',
  zh: 'zh-CN',
  vi: 'vi-VN',
  es: 'es-ES',
};

const fmtDate = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleDateString(DATE_LOCALE[lang], { year: 'numeric', month: 'short', day: 'numeric' });

const isProMemo = (m: string) => m.startsWith('SubTone Pro');

export default function PassPage() {
  const { t, lang, ready, profile, setProfile, mode, paymentsMode, requirePersona, toast } = useApp();
  const [data, setData] = useState<PassResponse | null>(null);
  const [stage, setStage] = useState<PayStage | null>(null);
  const [receipt, setReceipt] = useState<LedgerEntry | null>(null);

  const load = useCallback(() => {
    api<PassResponse>('/api/pass')
      .then((r) => {
        setData(r);
        setProfile(r.profile);
      })
      .catch(() => undefined);
  }, [setProfile]);

  useEffect(() => {
    if (ready && profile) load();
  }, [ready, profile?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const buy = async () => {
    try {
      await payProPass({ lang, paymentsMode, isDemoUser: mode === 'demo', onStage: setStage });
      toast(t.paid);
      load();
    } catch (err) {
      toast((err as Error).message || t.errorGeneric);
    } finally {
      setStage(null);
    }
  };

  if (!profile) return <div className="card h-64 animate-pulseSoft" />;

  const p = data?.profile ?? profile;
  const daysLeft = p.proExpiresAt ? Math.ceil((Date.parse(p.proExpiresAt) - Date.now()) / 86_400_000) : 0;
  const nudge = p.isPro && daysLeft <= PASS.RENEW_NUDGE_DAYS;
  const isMock = paymentsMode === 'mock' || mode === 'demo';

  return (
    <div className="space-y-4 pt-2">
      <section className="card p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="label">{t.senseTitle}</p>
            <p className="mt-1 font-display text-3xl font-extrabold tabular-nums tracking-tight">{p.sense}</p>
          </div>
          <div className="text-right">
            <span className="rounded-full bg-ink px-3 py-1 text-[11px] font-extrabold tracking-wide text-paper">{p.senseTier}</span>
            <p className="mt-2 inline-flex items-center justify-end gap-1 text-[12px] font-bold text-ink-mute">
              <Flame size={13} className="text-venus" /> {t.streak(p.streak)} · {t.votes(p.votesTotal)}
            </p>
          </div>
        </div>
        <div className="mt-3 rounded-xl bg-paper-deep px-3 py-2.5 text-[12px]">
          <div className="flex items-center justify-between gap-2">
            <span className="shrink-0 whitespace-nowrap font-bold text-ink-soft">{t.persona}</span>
            {p.persona ? (
              <span className="font-bold">
                {p.persona.gender === 'M' ? t.male : t.female} · {AGE_LABEL[lang][p.persona.ageBand]}
              </span>
            ) : (
              <button className="font-bold text-mars-deep" onClick={() => requirePersona()}>
                {t.personaTitle} →
              </button>
            )}
          </div>
          {p.persona && (
            <p className="mt-1 text-right text-[11px] text-ink-mute">
              {t.personaLocked(fmtDate(new Date(Date.parse(p.persona.lockedAt) + PERSONA_LOCK_DAYS * 86_400_000).toISOString(), lang))}
            </p>
          )}
        </div>
      </section>

      <section className="relative overflow-hidden rounded-[28px] bg-ink p-5 text-paper shadow-dock">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-venus/30 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-12 -left-8 h-40 w-40 rounded-full bg-mars/30 blur-2xl" />
        <div className="relative">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-display text-xl font-extrabold tracking-tight">
              <Sparkles size={17} className="text-pro" /> {t.passTitle}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${p.isPro ? 'bg-pro text-ink' : 'bg-paper/15 text-paper'}`}>
              {p.isPro ? t.proActive : t.free}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-paper/70">{t.passSub}</p>
          {p.isPro && p.proExpiresAt && <p className="mt-3 text-sm font-bold text-pro">{t.proUntil(fmtDate(p.proExpiresAt, lang))}</p>}

          <ul className="mt-4 space-y-1.5 text-[13px]">
            {[t.benefit1, t.benefit2, t.benefit3, t.benefit4].map((b) => (
              <li key={b} className="flex items-start gap-2">
                <Check size={14} strokeWidth={3} className="mt-0.5 shrink-0 text-pro" />
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 rounded-2xl bg-paper/10 px-3 py-2 text-[12px] tabular-nums">{t.quotaLeft(p.quota.remaining, p.quota.limit)}</div>

          {nudge && (
            <p className="mt-3 inline-flex items-center gap-1 text-[12px] font-bold text-venus">
              <Clock size={13} /> {t.renewNudge}
            </p>
          )}

          <button className="btn-pro mt-4 w-full py-3.5" disabled={!!stage} onClick={buy}>
            {stage ? <Loader2 size={16} className="animate-spin" /> : null}
            {stage ? t.payStage[stage] : p.isPro ? t.renew(PASS.PRICE_PI) : t.buy(PASS.PRICE_PI)}
          </button>
          <p className="mt-2 text-center text-[10px] text-paper/50">
            {isMock && <span className="mr-1 rounded bg-paper/15 px-1.5 py-0.5 font-bold">{t.mockPay}</span>}
            {t.pirc2Note}
          </p>
        </div>
      </section>

      <Vault
        slots={data?.vault ?? []}
        profile={p}
        onChange={(v, prof) => {
          setData((d) => (d ? { ...d, vault: v, profile: prof } : d));
          setProfile(prof);
        }}
      />

      <section className="card p-4">
        <p className="label mb-2">{t.ledger}</p>
        {!data?.ledger.length ? (
          <p className="text-sm text-ink-mute">{t.ledgerEmpty}</p>
        ) : (
          <ul className="divide-y divide-paper-line">
            {data.ledger.map((e) => {
              const memo = isProMemo(e.memo) ? t.proPassMemo : e.memo;
              return (
              <li key={e.id}>
                <button onClick={() => setReceipt(e)} className="flex w-full items-center justify-between py-2.5 text-left text-[13px]">
                  <div>
                    <p className="font-semibold">{memo}</p>
                    <p className="text-[11px] text-ink-mute">
                      {fmtDate(e.createdAt, lang)} → {fmtDate(e.periodEnd, lang)} {e.mock && `· ${t.mockPay}`}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 font-extrabold tabular-nums">
                    {e.amount} π <ChevronRight size={14} className="text-ink-mute" />
                  </span>
                </button>
              </li>
              );
            })}
          </ul>
        )}
      </section>

      {receipt && <ReceiptModal entry={receipt} lang={lang} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function ReceiptModal({ entry, lang, onClose }: { entry: LedgerEntry; lang: Lang; onClose: () => void }) {
  const { t } = useApp();
  const memo = isProMemo(entry.memo) ? t.proPassMemo : entry.memo;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-[2px]" onClick={onClose}>
      <div className="w-full max-w-md animate-rise rounded-t-[28px] bg-paper p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-paper-line" />
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-extrabold">{t.receiptTitle}</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-pro-soft px-2.5 py-0.5 text-[10px] font-extrabold text-pro-deep">
            <ShieldCheck size={12} /> {t.receiptStandard}
          </span>
        </div>
        <div className="mt-4 space-y-2.5 rounded-2xl border border-paper-line bg-white p-4 text-[12.5px]">
          <Row label={t.receiptPlan} value={memo} />
          <Row label={t.receiptAmount} value={`${entry.amount} π${entry.mock ? ` (${t.mockPay})` : ''}`} />
          <Row label={t.receiptPeriodEnd} value={fmtDate(entry.periodEnd, lang)} />
          <Row label={t.receiptPaymentId} value={entry.paymentId} mono />
          <Row label={t.receiptTxId} value={entry.txid} mono />
        </div>
        <button className="btn-ink mt-4 w-full" onClick={onClose}>
          {t.receiptClose}
        </button>
      </div>
    </div>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 font-bold text-ink-mute">{label}</span>
      <span className={`break-all text-right font-semibold ${mono ? 'font-mono text-[11px]' : ''}`}>{value}</span>
    </div>
  );
}

function Vault({ slots, profile, onChange }: { slots: RelationSlot[]; profile: UserProfile; onChange: (v: RelationSlot[], p: UserProfile) => void }) {
  const { t, lang, toast } = useApp();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<RelationKind>('partner');
  const [baseline, setBaseline] = useState('');
  const [busy, setBusy] = useState(false);
  const limit = profile.isPro ? VAULT.PRO_SLOTS : VAULT.FREE_SLOTS;

  const call = async (body: Record<string, unknown>) => {
    setBusy(true);
    try {
      const r = await api<{ vault: RelationSlot[]; profile: UserProfile }>('/api/vault', { body });
      onChange(r.vault, r.profile);
      return true;
    } catch (err) {
      toast((err as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!name.trim()) return;
    if (await call({ action: 'add', name, kind, baseline })) {
      setAdding(false);
      setName('');
      setBaseline('');
    }
  };

  return (
    <section className="card p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-display text-lg font-extrabold tracking-tight">{t.vaultTitle}</p>
          <p className="text-[12px] text-ink-mute">{t.vaultSub}</p>
        </div>
        <span className="text-[12px] font-extrabold tabular-nums text-ink-mute">
          {slots.length}/{limit}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {slots.map((s) => {
          const avg = s.history.length ? Math.round(s.history.reduce((a, h) => a + h.danger, 0) / s.history.length) : null;
          return (
            <div key={s.id} className="rounded-2xl border border-paper-line bg-paper p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-extrabold">
                  {s.name} <span className="ml-1 text-[11px] font-bold text-ink-mute">{RELATION_LABEL[lang][s.kind]}</span>
                </span>
                <button onClick={() => call({ action: 'remove', id: s.id })} disabled={busy} className="text-ink-mute" aria-label={t.vaultRemove}>
                  <Trash2 size={15} />
                </button>
              </div>
              {s.baseline && <p className="mt-1 text-[12px] text-ink-soft">“{s.baseline}”</p>}
              <p className="mt-1.5 text-[11px] font-semibold text-ink-mute">{avg === null ? t.vaultEmpty : t.vaultAvg(avg, s.history.length)}</p>
              {s.history.length > 0 && (
                <div className="mt-2 flex h-8 items-end gap-1">
                  {s.history.map((h, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t"
                      style={{ height: `${Math.max(8, h.danger)}%`, background: h.danger >= 70 ? '#DC2626' : h.danger >= 40 ? '#D97706' : '#16A34A' }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {adding ? (
        <div className="mt-3 space-y-2 rounded-2xl bg-paper-deep p-3">
          <input value={name} onChange={(e) => setName(e.target.value.slice(0, 20))} placeholder={t.vaultName} className="w-full rounded-xl border border-paper-line bg-white px-3 py-2 text-sm outline-none" />
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(RELATION_LABEL[lang]) as RelationKind[]).map((k) => (
              <button key={k} onClick={() => setKind(k)} className={`chip ${kind === k ? 'chip-on' : ''}`}>
                {RELATION_LABEL[lang][k]}
              </button>
            ))}
          </div>
          <input value={baseline} onChange={(e) => setBaseline(e.target.value.slice(0, 200))} placeholder={t.vaultBaselinePh} className="w-full rounded-xl border border-paper-line bg-white px-3 py-2 text-sm outline-none" />
          <div className="grid grid-cols-3 gap-2">
            <button className="btn-line" onClick={() => setAdding(false)}>
              {t.cancel}
            </button>
            <button className="btn-ink col-span-2" disabled={busy || !name.trim()} onClick={save}>
              {t.vaultSave}
            </button>
          </div>
        </div>
      ) : slots.length < limit ? (
        <button className="btn-line mt-3 w-full" onClick={() => setAdding(true)}>
          <Plus size={15} /> {t.vaultAdd}
        </button>
      ) : (
        !profile.isPro && <p className="mt-3 rounded-xl bg-pro-soft px-3 py-2 text-center text-[12px] font-bold text-pro-deep">{t.vaultFull}</p>
      )}
    </section>
  );
}
