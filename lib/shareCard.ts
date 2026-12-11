import type { Lang } from '@/types';

const REPORT_LABEL: Record<Lang, string> = {
  ko: '행간 해독 리포트',
  en: 'SUBTEXT REPORT',
  ja: '行間デコードレポート',
  zh: '潜台词解读报告',
  vi: 'BÁO CÁO GIẢI MÃ',
  es: 'INFORME DE SUBTEXTO',
};

/**
 * 결과 영수증 카드(PNG) 생성기 — 순수 Canvas 2D (외부 패키지 없음)
 *  인스타 스토리 · 카톡 공유에 바로 쓸 수 있는 모던 에디토리얼 카드
 */
export async function shareDecodeCard(opts: {
  danger: number;
  tempLabel: string;
  surface: string;
  hidden: string;
  lang: Lang;
}): Promise<'shared' | 'downloaded' | 'failed'> {
  try {
    const W = 900;
    const H = 1125;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'failed';

    // 배경
    ctx.fillStyle = '#FAF8F4';
    ctx.fillRect(0, 0, W, H);

    // 상단 스펙트럼 바
    const grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, '#00A3AD');
    grad.addColorStop(1, '#FF4D6D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 14);

    // 브랜드
    ctx.fillStyle = '#111113';
    ctx.font = '800 42px "Plus Jakarta Sans", Pretendard, sans-serif';
    ctx.fillText('SubTone', 72, 108);
    ctx.fillStyle = '#71717A';
    ctx.font = '600 22px "Plus Jakarta Sans", Pretendard, sans-serif';
    ctx.fillText(REPORT_LABEL[opts.lang] ?? REPORT_LABEL.en, 72, 146);

    // 위험도 빅 넘버
    const color = opts.danger >= 70 ? '#DC2626' : opts.danger >= 40 ? '#D97706' : '#16A34A';
    ctx.fillStyle = color;
    ctx.font = '800 132px "Plus Jakarta Sans", Pretendard, sans-serif';
    ctx.fillText(`${opts.danger}%`, 72, 330);

    ctx.font = '700 28px "Plus Jakarta Sans", Pretendard, sans-serif';
    ctx.fillText(opts.tempLabel.toUpperCase(), 72, 376);

    // 겉말 카드
    ctx.fillStyle = '#F2EFE9';
    roundRect(ctx, 72, 430, W - 144, 150, 28);
    ctx.fill();
    ctx.fillStyle = '#71717A';
    ctx.font = '700 18px "Plus Jakarta Sans", Pretendard, sans-serif';
    ctx.fillText(opts.lang === 'ko' ? 'SURFACE' : 'SURFACE', 104, 474);
    ctx.fillStyle = '#3A3A40';
    ctx.font = '600 26px "Plus Jakarta Sans", Pretendard, sans-serif';
    wrapText(ctx, opts.surface, 104, 518, W - 208, 36, 2);

    // 속뜻 카드
    ctx.fillStyle = '#111113';
    roundRect(ctx, 72, 610, W - 144, 340, 32);
    ctx.fill();
    ctx.fillStyle = '#A3E635';
    ctx.font = '700 18px "Plus Jakarta Sans", Pretendard, sans-serif';
    ctx.fillText(opts.lang === 'ko' ? 'REAL SUBTEXT' : 'REAL SUBTEXT', 104, 658);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px "Plus Jakarta Sans", Pretendard, sans-serif';
    wrapText(ctx, opts.hidden, 104, 716, W - 208, 46, 5);

    // 푸터
    ctx.fillStyle = '#71717A';
    ctx.font = '600 20px "Plus Jakarta Sans", Pretendard, sans-serif';
    ctx.fillText('subtone-nine.vercel.app · Read between the lines', 72, H - 64);

    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) return 'failed';

    const file = new File([blob], 'subtone-report.png', { type: 'image/png' });
    if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'SubTone' });
      return 'shared';
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'subtone-report.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number, maxLines: number) {
  let line = '';
  let row = 0;
  for (const ch of text) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + row * lineH);
      line = ch;
      row += 1;
      if (row >= maxLines) return;
    } else {
      line = test;
    }
  }
  if (line && row < maxLines) ctx.fillText(line, x, y + row * lineH);
}
