'use client';

import type { Lang } from '@/types';
import { useApp } from './AppProvider';

const PRIVACY: Record<Lang, { title: string; items: Array<{ head: string; body: string }> }> = {
  ko: {
    title: '개인정보처리방침',
    items: [
      { head: '원본 무저장.', body: '해독을 위해 입력한 메시지와 캡처 이미지는 분석 즉시 메모리에서 폐기되며 서버·스토리지에 저장하지 않습니다. 전화번호·이메일·계좌·주소는 전송 전후 자동으로 가려집니다.' },
      { head: '저장하는 정보.', body: 'Pi 사용자 식별자(uid)와 사용자명, 사용자가 직접 서명한 성별·연령대, 투표 기록, 일일 사용량, 결제 기록, 관계 기억 금고의 이름·메모·위험도 숫자(원문 없음).' },
      { head: '공개 게시.', body: '민심 법정에는 AI가 실명·연락처·식별 정보를 지운 익명 카드만 게시됩니다. 신고 3회 누적 시 자동 비공개됩니다.' },
      { head: 'AI 처리.', body: '해독에는 Google Gemini API가 사용될 수 있으며, 입력은 해독 목적 외로 사용하지 않습니다.' },
    ],
  },
  en: {
    title: 'Privacy Policy',
    items: [
      { head: 'Nothing raw is stored.', body: 'Messages and screenshots submitted for decoding are discarded from memory immediately after analysis and are never saved to servers or storage. Phone numbers, emails, bank accounts, and addresses are automatically masked.' },
      { head: 'What we store.', body: 'Your Pi user identifier (uid) and username, self-declared gender and age band, voting history, daily usage counts, payment records, and relationship vault labels/notes/danger scores (with no raw messages).' },
      { head: 'Public jury posts.', body: 'Only AI-anonymized cards with real names, contacts, and identifying details stripped are published to the Live Jury. Posts reaching 3 reports are automatically hidden.' },
      { head: 'AI processing.', body: 'Decoding may use the Google Gemini API; inputs are used solely to generate your decode result.' },
    ],
  },
  ja: {
    title: 'プライバシーポリシー',
    items: [
      { head: '原文の保存なし。', body: '解読のために入力されたメッセージやスクリーンショットは解析直後にメモリから破棄され、サーバーやストレージに保存されません。電話番号・メール・口座・住所は自動的にマスクされます。' },
      { head: '保存する情報。', body: 'Piユーザー識別子(uid)とユーザー名、自己申告の性別・年代、投票履歴、1日の利用回数、決済履歴、関係記憶メモの名前・メモ・危険度数値（原文なし）。' },
      { head: '公開投稿。', body: '世論法廷にはAIが実名や連絡先を削除した匿名カードのみが掲載されます。通報が3件に達すると自動的に非公開になります。' },
      { head: 'AI処理。', body: '解読にはGoogle Gemini APIを使用する場合があり、入力は解読目的以外には使用しません。' },
    ],
  },
  zh: {
    title: '隐私政策',
    items: [
      { head: '不保存原文。', body: '用于解读的消息和截图在分析完成后立即从内存中销毁，不会保存至服务器或存储空间。电话号码、邮箱、银行账号和地址会自动脱敏隐藏。' },
      { head: '存储的信息。', body: '您的 Pi 用户标识 (uid) 和用户名、自主声明的性别与年龄段、投票记录、每日使用次数、支付记录以及关系记忆库中的称呼/备注/风险分值（无聊天原文）。' },
      { head: '公开帖子。', body: '民意法庭仅发布经 AI 去除真实姓名与联系方式的匿名卡片。累计收到 3 次举报将自动隐藏。' },
      { head: 'AI 处理。', body: '解读功能可能使用 Google Gemini API，输入内容仅用于生成您的解读结果。' },
    ],
  },
  vi: {
    title: 'Chính sách Quyền riêng tư',
    items: [
      { head: 'Không lưu tin nhắn gốc.', body: 'Tin nhắn và ảnh chụp gửi để giải mã được xóa khỏi bộ nhớ ngay sau khi phân tích và không bao giờ lưu trên máy chủ. Số điện thoại, email, tài khoản ngân hàng và địa chỉ được tự động che ẩn.' },
      { head: 'Thông tin được lưu.', body: 'Mã định danh Pi (uid) và tên người dùng, giới tính & độ tuổi tự khai báo, lịch sử bình chọn, lượt dùng hằng ngày, lịch sử thanh toán và ghi chú Kho Quan Hệ (không có tin nhắn gốc).' },
      { head: 'Bài đăng công khai.', body: 'Hội đồng chỉ hiển thị thẻ ẩn danh đã được AI xóa tên thật và thông tin liên hệ. Bài viết có 3 báo cáo sẽ tự động ẩn.' },
      { head: 'Xử lý AI.', body: 'Quá trình giải mã có thể sử dụng Google Gemini API; dữ liệu chỉ dùng để tạo kết quả giải mã cho bạn.' },
    ],
  },
  es: {
    title: 'Política de Privacidad',
    items: [
      { head: 'No se guarda nada sin procesar.', body: 'Los mensajes y capturas enviados para descifrar se descartan de la memoria tras el análisis y nunca se guardan en servidores. Teléfonos, correos, cuentas y direcciones se ocultan automáticamente.' },
      { head: 'Qué almacenamos.', body: 'Tu identificador de usuario Pi (uid) y nombre de usuario, género y edad declarados, historial de votos, uso diario, registros de pago y notas del Baúl de Relaciones (sin mensajes originales).' },
      { head: 'Publicaciones del jurado.', body: 'Solo se publican tarjetas anonimizadas por IA sin nombres reales ni contactos. Las publicaciones con 3 reportes se ocultan automáticamente.' },
      { head: 'Procesamiento con IA.', body: 'El análisis puede usar Google Gemini API; los datos se utilizan únicamente para generar tu resultado.' },
    ],
  },
};

const TERMS: Record<Lang, { title: string; items: string[] }> = {
  ko: {
    title: '이용약관',
    items: [
      'SubTone 의 해독 결과와 투표는 소통을 돕기 위한 참고 의견이며, 심리·법률·의료 상담을 대신하지 않습니다.',
      '성적 내용, 혐오 표현, 특정인의 신상 노출, 자해·폭력 관련 내용은 게시할 수 없습니다. 위반 시 게시물이 비공개되거나 이용이 제한될 수 있습니다.',
      'Pro 패스는 1회 결제 시 30일간 유효하며 자동으로 결제되지 않습니다. 기간 중 연장하면 남은 기간에 30일이 더해집니다. 결제는 Pi Network 지갑 서명으로만 이루어집니다.',
      '배심원 성별·연령대는 사용자 본인이 직접 서명하며, 90일간 변경할 수 없습니다.',
    ],
  },
  en: {
    title: 'Terms of Service',
    items: [
      'SubTone decode results and jury votes are reference opinions to aid communication, not professional psychological, legal, or medical advice.',
      'Sexual content, hate speech, doxxing, and self-harm or violence content are prohibited. Violations may result in hidden posts or restricted access.',
      'The Pro Pass is valid for 30 days per payment with no automatic renewal. Extending during an active period adds 30 days to your remaining time. Payments are authorized solely via Pi Network wallet signature.',
      'Juror gender and age band are self-declared once and locked for 90 days.',
    ],
  },
  ja: {
    title: '利用規約',
    items: [
      'SubToneの解読結果および投票はコミュニケーションを助ける参考意見であり、専門的な心理・法律・医療相談の代替ではありません。',
      '性的な内容、ヘイトスピーチ、個人情報の晒し、自傷・暴力に関する投稿は禁止されています。違反時は非公開または利用制限となる場合があります。',
      'Proパスは1回の決済につき30日間有効で、自動更新は行われません。期間中の延長は残り日数に30日が加算されます。決済はPi Networkウォレットの署名によってのみ行われます。',
      '陪審員の性別・年代はユーザー本人が自己申告し、90日間変更できません。',
    ],
  },
  zh: {
    title: '服务条款',
    items: [
      'SubTone 的解读结果与投票仅作为沟通参考意见，不能替代专业心理、法律或医疗建议。',
      '禁止发布色情、仇恨言论、人肉隐私或自残暴力内容。违规可能导致帖子被隐藏或账号受限。',
      'Pro 通行证每次支付有效期为 30 天，绝不自动续费。在有效期内续期会在剩余天数基础上叠加 30 天。所有支付仅通过 Pi Network 钱包签名完成。',
      '陪审员性别与年龄段由用户本人确认一次，锁定 90 天不可更改。',
    ],
  },
  vi: {
    title: 'Điều khoản Dịch vụ',
    items: [
      'Kết quả giải mã và bình chọn trên SubTone chỉ mang tính tham khảo hỗ trợ giao tiếp, không thay thế tư vấn tâm lý, pháp lý hay y tế chuyên môn.',
      'Nghiêm cấm nội dung khiêu dâm, thù ghét, lộ thông tin cá nhân, tự hại hoặc bạo lực. Vi phạm có thể dẫn đến ẩn bài hoặc hạn chế truy cập.',
      'Gói Pro có hiệu lực 30 ngày cho mỗi lần thanh toán và không tự động gia hạn. Gia hạn khi còn hạn sẽ cộng thêm 30 ngày. Thanh toán chỉ thực hiện qua chữ ký ví Pi Network.',
      'Giới tính và độ tuổi của thành viên Hội đồng được tự khai báo một lần và khóa trong 90 ngày.',
    ],
  },
  es: {
    title: 'Términos de Servicio',
    items: [
      'Los resultados y votos de SubTone son opiniones de referencia para ayudar en la comunicación, no asesoramiento psicológico, legal o médico profesional.',
      'Se prohíbe contenido sexual, discurso de odio, doxxing, autolesiones o violencia. Las infracciones pueden ocultar publicaciones o restringir el acceso.',
      'El Pase Pro dura 30 días por pago sin renovación automática. Extenderlo suma 30 días al tiempo restante. Los pagos se autorizan únicamente mediante firma de billetera Pi Network.',
      'El género y rango de edad del jurado se declaran una vez y quedan bloqueados por 90 días.',
    ],
  },
};

export function PrivacyContent() {
  const { lang } = useApp();
  const doc = PRIVACY[lang];
  return (
    <article className="card space-y-3 p-5 text-[13px] leading-relaxed text-ink-soft">
      <h1 className="font-display text-xl font-extrabold text-ink">{doc.title}</h1>
      {doc.items.map((item) => (
        <p key={item.head}>
          <b>{item.head}</b> {item.body}
        </p>
      ))}
    </article>
  );
}

export function TermsContent() {
  const { lang } = useApp();
  const doc = TERMS[lang];
  return (
    <article className="card space-y-3 p-5 text-[13px] leading-relaxed text-ink-soft">
      <h1 className="font-display text-xl font-extrabold text-ink">{doc.title}</h1>
      {doc.items.map((text, i) => (
        <p key={i}>{text}</p>
      ))}
    </article>
  );
}
