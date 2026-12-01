'use client';

import type { Temperature } from '@/types';

/** 반원형 지뢰 위험도 게이지 */
export function DangerGauge({ value, temperature, label, tempLabel }: { value: number; temperature: Temperature; label: string; tempLabel: string }) {
  const color = temperature === 'DANGER' ? '#EF4444' : temperature === 'CAUTION' ? '#F59E0B' : '#22C55E';
  const r = 54;
  const circ = Math.PI * r;
  const offset = circ * (1 - value / 100);
  return (
    <div className="relative mx-auto w-[168px]">
      <svg viewBox="0 0 140 80" className="w-full">
        <path d="M 16 72 A 54 54 0 0 1 124 72" fill="none" stroke="#F3EFE7" strokeWidth="14" strokeLinecap="round" />
        <path
          d="M 16 72 A 54 54 0 0 1 124 72"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-x-0 bottom-0 text-center">
        <div className="text-3xl font-black tabular-nums" style={{ color }}>
          {value}%
        </div>
        <div className="text-[11px] font-bold text-ink-mute">
          {label} · <span style={{ color }}>{tempLabel}</span>
        </div>
      </div>
    </div>
  );
}
