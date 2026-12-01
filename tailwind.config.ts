import type { Config } from 'tailwindcss';

/**
 * SubTone 디자인 시스템 — A안 "웜 크림 에디토리얼"
 *  - paper: 따뜻한 미색 종이 배경 / ink: 진한 먹색 텍스트
 *  - venus(코랄 로즈) = 여성 시선, mars(일렉트릭 틸) = 남성 시선, pro(라임) = Pro 패스
 *  (VeriLens 의 라벤더·퍼플 톤과 겹치지 않도록 설계)
 */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: { DEFAULT: '#FBF9F5', deep: '#F3EFE7', line: '#E7E1D6' },
        ink: { DEFAULT: '#18181B', soft: '#3F3F46', mute: '#71717A' },
        venus: { DEFAULT: '#FF4D6D', soft: '#FFE4EA', deep: '#E11D48' },
        mars: { DEFAULT: '#00A9B2', bright: '#00C2CB', soft: '#D9F7F8', deep: '#0E7490' },
        pro: { DEFAULT: '#A3E635', soft: '#ECFCCB', deep: '#4D7C0F' },
        heat: { safe: '#22C55E', warn: '#F59E0B', danger: '#EF4444' },
      },
      fontFamily: {
        sans: ['Pretendard', '-apple-system', 'BlinkMacSystemFont', 'Apple SD Gothic Neo', 'Malgun Gothic', 'Segoe UI', 'sans-serif'],
        serif: ['"Noto Serif KR"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 0 rgba(24,24,27,0.04), 0 8px 24px -12px rgba(24,24,27,0.18)',
        dock: '0 12px 32px -8px rgba(24,24,27,0.35)',
      },
      keyframes: {
        rise: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        pulseSoft: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.55' } },
      },
      animation: {
        rise: 'rise .35s ease-out both',
        pulseSoft: 'pulseSoft 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
