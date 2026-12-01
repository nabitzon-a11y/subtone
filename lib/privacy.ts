/**
 * 개인정보 자동 마스킹 (클라이언트·서버 공용)
 *  - 전화번호, 이메일, 계좌/카드 번호, URL, @아이디, 주민번호, 동·호수
 *  - 실명 치환은 AI 프롬프트에서 'A(나)/B(상대)' 로 2차 처리
 */

const RULES: Array<[RegExp, string]> = [
  [/\b\d{6}-?[1-4]\d{6}\b/g, '[주민번호]'],
  [/\b01[016-9][-.\s]?\d{3,4}[-.\s]?\d{4}\b/g, '[연락처]'],
  [/\+?\d{1,3}[-.\s]?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[연락처]'],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[이메일]'],
  [/https?:\/\/\S+|www\.\S+/gi, '[링크]'],
  [/\b\d{2,6}-\d{2,6}-\d{2,8}(-\d{1,4})?\b/g, '[계좌번호]'],
  [/\b(?:\d{4}[-\s]?){3}\d{4}\b/g, '[카드번호]'],
  [/(^|\s)@[A-Za-z0-9_.]{3,30}/g, '$1[계정]'],
  [/\d{1,4}동\s?\d{1,4}호/g, '[주소]'],
];

export function scrubPII(text: string): { text: string; masked: number } {
  let masked = 0;
  let out = text;
  for (const [re, rep] of RULES) {
    out = out.replace(re, (...args) => {
      masked += 1;
      return rep.includes('$1') ? `${args[1] ?? ''}${rep.replace('$1', '')}` : rep;
    });
  }
  return { text: out, masked };
}
