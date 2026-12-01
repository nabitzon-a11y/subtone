'use client';

import type { Temperature } from '@/types';

/** 행간 온도계 반원 게이지 — 눈금과 상태 글로우 포함 */
export function DangerGauge({ value, temperature, label, tempLabel }: { value: number; temperature: Temperature; label: string; tempLabel: string }) {
  const color = temperature === 'DANGER' ? '#DC2626' : temperature === 'CAUTION' ? '#D97706' : '#16A34A';
  const glow = temperature === 'DANGER' ? 'rgba(220,38,38,0.14)' : temperature === 'CAUTION' ? 'rgba(217,119,6,0.14)' : 'rgba(22,163,74,0.14)';
  const r = 54;
  const circ = Math.PI * r;
  const offset = circ * (1 - value / 100);

  return (
    <div className="relative mx-auto w-[204px] pt-1">
      <div className="pointer-events-none absolute inset-x-4 top-4 h-20 rounded-full blur-xl" style={{ background: glow }} />
      <svg viewBox="0 0 160 96" className="relative w-full">
        <text x="74" y="12" fontSize="8.5" fontWeight="700" fill="#A1A1AA">
          50
        </text>
        <path d="M 26 78 A 54 54 0 0 1 134 78" fill="none" stroke="#EFECE5" strokeWidth="11" strokeLinecap="round" />
        <path
          d="M 26 78 A 54 54 0 0 1 134 78"
          fill="none"
          stroke={color}
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)' }}
        />
        <text x="22" y="93" fontSize="8.5" fontWeight="700" fill="#A1A1AA">
          0
        </text>
        <text x="125" y="93" fontSize="8.5" fontWeight="700" fill="#A1A1AA">
          100
        </text>
      </svg>
      <div className="absolute inset-x-0 bottom-1 text-center">
        <div className="font-display text-[32px] font-extrabold leading-none tabular-nums tracking-tight" style={{ color }}>
          {value}
          <span className="text-lg font-bold">%</span>
        </div>
        <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-paper-deep px-2.5 py-0.5 text-[10.5px] font-bold text-ink-soft">
          <span>{label}</span>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
          <span style={{ color }}>{tempLabel}</span>
        </div>
      </div>
    </div>
  );
}
