'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageCircleHeart, Scale, Sparkles } from 'lucide-react';
import { useApp } from './AppProvider';

export function Header() {
  const { lang, setLang, t, profile } = useApp();
  return (
    <header className="sticky top-0 z-40 border-b border-paper-line/70 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex max-w-md items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-serif text-xl font-black tracking-tight">
            Sub<span className="text-venus">T</span>one
          </span>
          <span className="hidden whitespace-nowrap text-[11px] font-semibold text-ink-mute min-[420px]:inline">{t.appTagline}</span>
        </Link>
        <div className="flex items-center gap-2">
          {profile?.isPro && <span className="rounded-full bg-pro px-2 py-0.5 text-[10px] font-black text-ink">PRO</span>}
          <div className="flex rounded-full border border-paper-line bg-white p-0.5 text-[11px] font-bold">
            {(['ko', 'en'] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`rounded-full px-2.5 py-1 transition ${lang === l ? 'bg-ink text-white' : 'text-ink-mute'}`}
                aria-pressed={lang === l}
              >
                {l === 'ko' ? '한' : 'EN'}
              </button>
            ))}
          </div>
        </div>
      </div>
    </header>
  );
}

export function DemoBanner() {
  const { mode, t } = useApp();
  if (mode !== 'demo') return null;
  return <div className="bg-ink px-4 py-1.5 text-center text-[11px] font-semibold text-paper">{t.demoBanner}</div>;
}

export function Dock() {
  const { t } = useApp();
  const path = usePathname();
  const items = [
    { href: '/', label: t.navDecode, icon: MessageCircleHeart, active: path === '/' },
    { href: '/jury', label: t.navJury, icon: Scale, active: path.startsWith('/jury') },
    { href: '/pass', label: t.navPass, icon: Sparkles, active: path.startsWith('/pass') },
  ];
  return (
    <nav className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="flex items-center gap-1 rounded-full bg-ink p-1.5 shadow-dock">
        {items.map(({ href, label, icon: Icon, active }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-1.5 rounded-full px-4 py-2.5 text-[13px] font-bold transition ${
              active ? 'bg-paper text-ink' : 'text-paper/70 hover:text-paper'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={16} strokeWidth={2.4} />
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
