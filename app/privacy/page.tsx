export const metadata = { title: 'Privacy — SubTone' };

export default function PrivacyPage() {
  return (
    <article className="card space-y-3 p-5 text-[13px] leading-relaxed text-ink-soft">
      <h1 className="font-serif text-xl font-black text-ink">개인정보처리방침 · Privacy Policy</h1>
      <p>
        <b>원본 무저장.</b> 해독을 위해 입력한 메시지와 캡처 이미지는 분석 즉시 메모리에서 폐기되며 서버·스토리지에 저장하지 않습니다.
        전화번호·이메일·계좌·주소는 전송 전후 자동으로 가려집니다.
      </p>
      <p>
        <b>저장하는 정보.</b> Pi 사용자 식별자(uid)와 사용자명, 사용자가 직접 서명한 성별·연령대, 투표 기록, 일일 사용량, 결제 기록,
        관계 기억 금고의 이름·메모·위험도 숫자(원문 없음).
      </p>
      <p>
        <b>공개 게시.</b> 민심 법정에는 AI가 실명·연락처·식별 정보를 지운 익명 카드만 게시됩니다. 신고 3회 누적 시 자동 비공개됩니다.
      </p>
      <p>
        <b>AI 처리.</b> 해독에는 Google Gemini API가 사용될 수 있으며, 입력은 해독 목적 외로 사용하지 않습니다.
      </p>
      <hr className="border-paper-line" />
      <p>
        <b>Nothing raw is stored.</b> Messages and screenshots are discarded right after analysis. We store your Pi uid/username, self-declared
        gender & age band, votes, usage counts, payment records and vault notes (no raw messages). Public jury cards are anonymized by AI and
        auto-hidden after 3 reports.
      </p>
    </article>
  );
}
