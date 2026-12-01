import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { AppProvider } from '@/components/AppProvider';
import { DemoBanner, Dock, Header } from '@/components/Chrome';
import './globals.css';

export const metadata: Metadata = {
  title: 'SubTone — AI subtext decoder & Mars vs Venus jury',
  description: '받은 메시지의 진짜 속뜻을 3초 만에 해독하고, 1인 1표 남녀 배심원단의 실제 생각을 확인하세요.',
  applicationName: 'SubTone',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#FAF8F4',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link
          rel="stylesheet"
          as="style"
          crossOrigin="anonymous"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body className="font-sans antialiased">
        <AppProvider>
          <DemoBanner />
          <Header />
          <main className="mx-auto max-w-md px-4 pb-32 pt-4">{children}</main>
          <footer className="mx-auto max-w-md px-4 pb-28 text-center text-[11px] font-medium text-ink-mute">
            <Link href="/privacy" className="underline-offset-2 hover:underline">
              Privacy
            </Link>
            <span className="mx-2">·</span>
            <Link href="/terms" className="underline-offset-2 hover:underline">
              Terms
            </Link>
            <span className="mx-2">·</span>© SubTone
          </footer>
          <Dock />
        </AppProvider>
      </body>
    </html>
  );
}
