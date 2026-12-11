'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Globe, MessageSquareText, Scale, Sparkles } from 'lucide-react';
import type { Lang } from '@/types';
import { LANG_OPTIONS } from '@/lib/i18n';
import { useApp } from './AppProvider';

export function Header() {
  const { lang, setLang, t, profile } = useApp();
  return (
    <header className="sticky top-0 z-40 border-b border-paper-line/80 bg-paper/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-ink">
            <span className="h-2 w-2 rounded-full bg-venus" />
            <span className="-ml-0.5 h-2 w-2 rounded-full bg-mars-bright" />
          </span>
          <span className="font-display text-[19px] font-extrabold tracking-[-0.03em]">
            SubTone
          </span>
          <span className="hidden whitespace-nowrap text-[11px] font-medium text-ink-mute min-[420px]:inline">{t.appTagline}</span>
        </Link>
        <div className="flex items-center gap-2">
          {profile?.isPro && (
            <span className="rounded-full bg-pro px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-ink">PRO</span>
          )}
          <div className="relative inline-flex items-center">
            <span className="pointer-events-none inline-flex items-center gap-1 rounded-full border border-paper-line bg-white px-2.5 py-1 text-[11px] font-bold text-ink">
              <Globe size={12} className="text-ink-mute" />
              <span>{LANG_OPTIONS.find((o) => o.code === lang)?.short ?? 'EN'}</span>
              <ChevronDown size={11} className="text-ink-mute" />
            </span>
            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            >
              {LANG_OPTIONS.map((o) => (
                <option key={o.code} value={o.code}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </header>
  );
}

export function DemoBanner() {
  const { mode, t } = useApp();
  if (mode !== 'demo') return null;
  return <div className="bg-ink px-4 py-1.5 text-center text-[11px] font-semibold tracking-tight text-paper">{t.demoBanner}</div>;
}

export function Dock() {
  const { t } = useApp();
  const path = usePathname();
  const items = [
    { href: '/', label: t.navDecode, icon: MessageSquareText, active: path === '/' },
    { href: '/jury', label: t.navJury, icon: Scale, active: path.startsWith('/jury') },
    { href: '/pass', label: t.navPass, icon: Sparkles, active: path.startsWith('/pass') },
  ];
  return (
    <nav className="fixed inset-x-0 z-40 flex justify-center px-4" style={{ bottom: 'calc(3.15rem + env(safe-area-inset-bottom))' }}>
      <div className="flex items-center gap-1 rounded-full bg-ink/95 p-1.5 shadow-dock backdrop-blur-md">
        {items.map(({ href, label, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[13px] font-bold tracking-tight transition ${
              active ? 'bg-paper text-ink' : 'text-paper/70 hover:text-paper'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={15} strokeWidth={2.3} />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
