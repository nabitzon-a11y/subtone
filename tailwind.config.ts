import type { Config } from 'tailwindcss';

/**
 * SubTone 디자인 시스템 — 모던 에디토리얼 (MZ 감각 · 무이모지)
 *  - paper: 깨끗한 웜 오프화이트(#FAF8F4) / ink: 딥 차콜(#111113)
 *  - venus(코랄 로즈) = 여성 시선, mars(일렉트릭 틸) = 남성 시선, pro(라임) = Pro 패스
 */
const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: { DEFAULT: '#FAF8F4', deep: '#F2EFE9', line: '#E5E0D7' },
        ink: { DEFAULT: '#111113', soft: '#3A3A40', mute: '#71717A' },
        venus: { DEFAULT: '#FF4D6D', soft: '#FFE8ED', deep: '#D91B42' },
        mars: { DEFAULT: '#00A3AD', bright: '#00C2CB', soft: '#DCF6F7', deep: '#0E7490' },
        pro: { DEFAULT: '#A3E635', soft: '#ECFCCB', deep: '#3F6212' },
        heat: { safe: '#16A34A', warn: '#D97706', danger: '#DC2626' },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'Apple SD Gothic Neo', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Pretendard', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(17,17,19,0.03), 0 10px 28px -16px rgba(17,17,19,0.14)',
        dock: '0 14px 34px -8px rgba(17,17,19,0.38)',
      },
      keyframes: {
        rise: { '0%': { opacity: '0', transform: 'translateY(8px)' }, '100%': { opacity: '1', transform: 'translateY(0)' } },
        pulseSoft: { '0%,100%': { opacity: '1' }, '50%': { opacity: '0.5' } },
      },
      animation: {
        rise: 'rise .32s cubic-bezier(.2,.8,.2,1) both',
        pulseSoft: 'pulseSoft 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};

export default config;
