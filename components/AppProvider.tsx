'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { AgeBand, Gender, Lang, MeResponse, PaymentsMode, UserProfile } from '@/types';
import { UNAUTHORIZED_EVENT, api, getAuthToken } from '@/lib/apiClient';
import { isLang } from '@/lib/constants';
import { AGE_LABEL, DICT, type Dict } from '@/lib/i18n';
import { signIn } from '@/lib/piSdk';

const LANG_KEY = 'st_lang';

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
  ready: boolean;
  profile: UserProfile | null;
  setProfile: (p: UserProfile) => void;
  mode: 'pi' | 'demo' | null;
  paymentsMode: PaymentsMode;
  aiMode: 'gemini' | 'engine';
  authError: string | null;
  reconnect: () => void;
  /** 페르소나가 없으면 등록 시트를 띄우고, 완료 여부를 반환 */
  requirePersona: () => Promise<boolean>;
  toast: (msg: string) => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp must be inside AppProvider');
  return c;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('ko');
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [mode, setMode] = useState<'pi' | 'demo' | null>(null);
  const [paymentsMode, setPaymentsMode] = useState<PaymentsMode>('mock');
  const [aiMode, setAiMode] = useState<'gemini' | 'engine'>('engine');
  const [authError, setAuthError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [personaOpen, setPersonaOpen] = useState(false);
  const personaResolver = useRef<((ok: boolean) => void) | null>(null);
  const booted = useRef(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_KEY);
      if (isLang(saved)) setLangState(saved);
      else {
        const nav = (navigator.language || 'en').toLowerCase();
        if (nav.startsWith('ko')) setLangState('ko');
        else if (nav.startsWith('ja')) setLangState('ja');
        else if (nav.startsWith('zh')) setLangState('zh');
        else if (nav.startsWith('vi')) setLangState('vi');
        else if (nav.startsWith('es')) setLangState('es');
        else setLangState('en');
      }
    } catch {
      /* 무시 */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(LANG_KEY, l);
    } catch {
      /* 무시 */
    }
  }, []);

  const boot = useCallback(async () => {
    setAuthError(null);
    try {
      const me = await api<MeResponse>('/api/auth/me');
      setPaymentsMode(me.paymentsMode);
      setAiMode(me.aiMode);
      if (me.profile && getAuthToken()) {
        setProfile(me.profile);
        setMode(me.profile.isDemo ? 'demo' : 'pi');
      } else {
        const res = await signIn();
        setProfile(res.profile);
        setMode(res.mode);
        setPaymentsMode(res.paymentsMode);
      }
    } catch (err) {
      setAuthError((err as Error).message || 'error');
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    void boot();
    const onUnauthorized = () => {
      setProfile(null);
      void boot();
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [boot]);

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((m) => (m === msg ? null : m)), 2200);
  }, []);

  const requirePersona = useCallback(() => {
    if (profile?.persona) return Promise.resolve(true);
    setPersonaOpen(true);
    return new Promise<boolean>((resolve) => {
      personaResolver.current = resolve;
    });
  }, [profile]);

  const closePersona = (ok: boolean) => {
    setPersonaOpen(false);
    personaResolver.current?.(ok);
    personaResolver.current = null;
  };

  const value = useMemo<Ctx>(
    () => ({
      lang,
      setLang,
      t: DICT[lang],
      ready,
      profile,
      setProfile,
      mode,
      paymentsMode,
      aiMode,
      authError,
      reconnect: () => void boot(),
      requirePersona,
      toast,
    }),
    [lang, setLang, ready, profile, mode, paymentsMode, aiMode, authError, boot, requirePersona, toast],
  );

  return (
    <AppCtx.Provider value={value}>
      {children}
      {personaOpen && <PersonaSheet onDone={closePersona} />}
      {toastMsg && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4">
          <div className="animate-rise rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white shadow-dock">{toastMsg}</div>
        </div>
      )}
    </AppCtx.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* 배심원 페르소나 시트                                                */
/* ------------------------------------------------------------------ */

function PersonaSheet({ onDone }: { onDone: (ok: boolean) => void }) {
  const { t, lang, setProfile, toast } = useApp();
  const [gender, setGender] = useState<Gender | null>(null);
  const [age, setAge] = useState<AgeBand | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!gender || !age) return;
    setBusy(true);
    try {
      const res = await api<{ profile: UserProfile }>('/api/persona', { body: { gender, ageBand: age } });
      setProfile(res.profile);
      onDone(true);
    } catch (err) {
      toast((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-[2px]" onClick={() => onDone(false)}>
      <div className="w-full max-w-md animate-rise rounded-t-[28px] bg-paper p-5 pb-8" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-paper-line" />
        <h2 className="text-lg font-extrabold">{t.personaTitle}</h2>
        <p className="mt-1 text-sm text-ink-mute">{t.personaSub}</p>

        <p className="label mt-5">{t.gender}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(['M', 'F'] as Gender[]).map((g) => (
            <button
              key={g}
              onClick={() => setGender(g)}
              className={`rounded-2xl border-2 py-3 text-sm font-bold transition ${
                gender === g ? (g === 'M' ? 'border-mars bg-mars-soft text-mars-deep' : 'border-venus bg-venus-soft text-venus-deep') : 'border-paper-line bg-white'
              }`}
            >
              {g === 'M' ? t.male : t.female}
            </button>
          ))}
        </div>

        <p className="label mt-4">{t.age}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(Object.keys(AGE_LABEL[lang]) as AgeBand[]).map((a) => (
            <button key={a} onClick={() => setAge(a)} className={`chip ${age === a ? 'chip-on' : ''}`}>
              {AGE_LABEL[lang][a]}
            </button>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2">
          <button className="btn-line" onClick={() => onDone(false)}>
            {t.cancel}
          </button>
          <button className="btn-ink col-span-2" disabled={!gender || !age || busy} onClick={save}>
            {t.personaSave}
          </button>
        </div>
      </div>
    </div>
  );
}
