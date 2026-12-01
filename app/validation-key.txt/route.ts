/**
 * Pi Developer Portal 도메인 소유 확인 (SubTone 전용 키)
 *  PI_VALIDATION_KEY 환경변수 값을 그대로 응답합니다.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  const key = process.env.PI_VALIDATION_KEY?.trim();
  if (!key) return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(key, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
