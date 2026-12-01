/**
 * 캡처 이미지 클라이언트 압축 — 긴 변 1024px · WebP(0.75) · 목표 <180KB
 *  Vercel 4.5MB 요청 제한(413) 회피 + AI 이미지 토큰 최소화 + 저사양 웹뷰 속도 확보
 */
export async function compressImage(file: File): Promise<{ mime: 'image/webp' | 'image/jpeg'; base64: string; bytes: number }> {
  const bitmap = await loadBitmap(file);
  const maxSide = 1024;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('이미지를 처리할 수 없어요.');
  ctx.drawImage(bitmap, 0, 0, w, h);

  let quality = 0.75;
  let mime: 'image/webp' | 'image/jpeg' = 'image/webp';
  let dataUrl = canvas.toDataURL(mime, quality);
  if (!dataUrl.startsWith('data:image/webp')) {
    mime = 'image/jpeg'; // 일부 iOS 웹뷰는 WebP 인코딩 미지원
    dataUrl = canvas.toDataURL(mime, quality);
  }
  while (dataUrl.length * 0.75 > 180_000 && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL(mime, quality);
  }
  const base64 = dataUrl.split(',')[1] ?? '';
  return { mime, base64, bytes: Math.round(base64.length * 0.75) };
}

function loadBitmap(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이미지를 읽지 못했어요.'));
    };
    img.src = url;
  });
}
