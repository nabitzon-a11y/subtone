'use client';

import { useApp } from './AppProvider';

export function PrivacyContent() {
  const { lang } = useApp();

  if (lang === 'en') {
    return (
      <article className="card space-y-3 p-5 text-[13px] leading-relaxed text-ink-soft">
        <h1 className="font-display text-xl font-extrabold text-ink">Privacy Policy</h1>
        <p>
          <b>Nothing raw is stored.</b> Messages and screenshots submitted for decoding are discarded from memory immediately after analysis and are
          never saved to servers or storage. Phone numbers, emails, bank accounts, and addresses are automatically masked before and after transfer.
        </p>
        <p>
          <b>What we store.</b> Your Pi user identifier (uid) and username, self-declared gender and age band, voting history, daily usage counts,
          payment records, and relationship vault labels/notes/danger scores (with no raw messages).
        </p>
        <p>
          <b>Public jury posts.</b> Only AI-anonymized cards with real names, contacts, and identifying details stripped are published to the Live
          Jury. Posts reaching 3 reports are automatically hidden.
        </p>
        <p>
          <b>AI processing.</b> Decoding may use the Google Gemini API; inputs are used solely to generate your decode result.
        </p>
      </article>
    );
  }

  return (
    <article className="card space-y-3 p-5 text-[13px] leading-relaxed text-ink-soft">
      <h1 className="font-display text-xl font-extrabold text-ink">개인정보처리방침</h1>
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
    </article>
  );
}

export function TermsContent() {
  const { lang } = useApp();

  if (lang === 'en') {
    return (
      <article className="card space-y-3 p-5 text-[13px] leading-relaxed text-ink-soft">
        <h1 className="font-display text-xl font-extrabold text-ink">Terms of Service</h1>
        <p>SubTone decode results and jury votes are reference opinions to aid communication, not professional psychological, legal, or medical advice.</p>
        <p>Sexual content, hate speech, doxxing, and self-harm or violence content are prohibited. Violations may result in hidden posts or restricted access.</p>
        <p>
          The Pro Pass is valid for 30 days per payment with no automatic renewal. Extending during an active period adds 30 days to your remaining time.
          Payments are authorized solely via Pi Network wallet signature.
        </p>
        <p>Juror gender and age band are self-declared once and locked for 90 days.</p>
      </article>
    );
  }

  return (
    <article className="card space-y-3 p-5 text-[13px] leading-relaxed text-ink-soft">
      <h1 className="font-display text-xl font-extrabold text-ink">이용약관</h1>
      <p>SubTone 의 해독 결과와 투표는 소통을 돕기 위한 참고 의견이며, 심리·법률·의료 상담을 대신하지 않습니다.</p>
      <p>성적 내용, 혐오 표현, 특정인의 신상 노출, 자해·폭력 관련 내용은 게시할 수 없습니다. 위반 시 게시물이 비공개되거나 이용이 제한될 수 있습니다.</p>
      <p>
        Pro 패스는 1회 결제 시 30일간 유효하며 자동으로 결제되지 않습니다. 기간 중 연장하면 남은 기간에 30일이 더해집니다. 결제는 Pi Network
        지갑 서명으로만 이루어집니다.
      </p>
      <p>배심원 성별·연령대는 사용자 본인이 직접 서명하며, 90일간 변경할 수 없습니다.</p>
    </article>
  );
}
