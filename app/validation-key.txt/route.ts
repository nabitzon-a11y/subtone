/**
 * Pi Developer Portal 도메인 소유 확인 (Testnet / Mainnet 도메인별 키 분기)
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAINNET_VALIDATION_KEY =
  '1fecff7574955062ccd5917a8148d6dad04706444d91c9d2f5fc1f41e00765af4a277b7d80858b3c4f2ade32c71f30fd0e9e66cd6e1987ed4899801bf9807241';

export function GET(req: Request) {
  const host = (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '').toLowerCase();
  const key = host.includes('subtone-live')
    ? (process.env.PI_MAINNET_VALIDATION_KEY?.trim() || MAINNET_VALIDATION_KEY)
    : process.env.PI_VALIDATION_KEY?.trim();
  if (!key) return new Response('Not Found', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(key, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
