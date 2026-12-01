export const metadata = { title: 'Terms — SubTone' };

export default function TermsPage() {
  return (
    <article className="card space-y-3 p-5 text-[13px] leading-relaxed text-ink-soft">
      <h1 className="font-serif text-xl font-black text-ink">이용약관 · Terms</h1>
      <p>SubTone 의 해독 결과와 투표는 소통을 돕기 위한 참고 의견이며, 심리·법률·의료 상담을 대신하지 않습니다.</p>
      <p>성적 내용, 혐오 표현, 특정인의 신상 노출, 자해·폭력 관련 내용은 게시할 수 없습니다. 위반 시 게시물이 비공개되거나 이용이 제한될 수 있습니다.</p>
      <p>
        Pro 패스는 1회 결제 시 30일간 유효하며 자동으로 결제되지 않습니다. 기간 중 연장하면 남은 기간에 30일이 더해집니다. 결제는 Pi Network
        지갑 서명으로만 이루어집니다.
      </p>
      <p>배심원 성별·연령대는 사용자 본인이 직접 서명하며, 90일간 변경할 수 없습니다.</p>
      <hr className="border-paper-line" />
      <p>
        Results and votes are opinions to help communication, not professional advice. Sexual content, hate speech, doxxing and self-harm
        content are prohibited. The Pro Pass lasts 30 days per payment with no auto-renewal; extending adds 30 days to the remaining time.
      </p>
    </article>
  );
}
