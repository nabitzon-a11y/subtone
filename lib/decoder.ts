import 'server-only';
import type { Category, DecodeResult, DialogueLine, Lang, RelationSlot, SafetyFlag, Temperature } from '@/types';
import { generateJson } from './gemini';
import { scrubPII } from './privacy';

/**
 * SubTone 행간 해독 엔진
 *  1층: 입력 언어별 메신저 미세 신호(Micro-Cue) 규칙을 프롬프트에 주입해 Gemini 로 해독
 *  2층(폴백): GEMINI_API_KEY 미설정·장애·전역 상한 초과 시 내장 규칙 엔진이 즉시 응답
 *  - 원문·이미지는 저장하지 않습니다 (호출 후 메모리에서만 사용)
 */

export interface DecodeInput {
  text: string;
  image?: { mime: string; base64: string };
  category: Category;
  /** 스크린샷에서 내 말풍선 위치 */
  mySide: 'right' | 'left';
  lang: Lang;
  slot?: RelationSlot | null;
  forceEngine?: boolean;
}

const CATEGORY_HINT: Record<Category, string> = {
  couple: 'romantic partner / spouse',
  dating: 'crush, situationship, blind date, early dating',
  work: 'boss, coworker, client (professional subtext, soft rejections)',
  family: 'parents, in-laws, siblings, family group chat (care disguised as nagging, guilt, indirect requests)',
  friends: 'friends, money/settle-up, favors, group plans',
  community: 'online community post or comment thread (sarcasm, passive-aggressive politeness, tone policing)',
};

const SYSTEM = `You are SubTone, a warm but brutally honest subtext decoder for everyday messages.
Detect the INPUT language and apply its native messenger micro-cue rules:
[KO] 'ㅋ' single = cold/sarcastic (+danger), 'ㅋㅋ' habitual buffer, 'ㅋㅋㅋㅋ+' genuine fun; sudden honorific shift (반말→존댓말) or unusual period '.' = cooling alarm; '알아서 해', '나 안 화났어', '됐어', '신경 쓰지 마' = permission-in-words, upset-in-meaning; '다음에 밥 한번' without a date = social courtesy; work '검토해 볼게요', '최선일까요? ㅎㅎ' = soft rejection; family '밥은 먹고 다니니', '언제 한번 와라' = care + indirect request; community '~하시는 분 계신가요?', '잘 들었습니다^^', '네 다음 분' = passive-aggressive politeness.
[EN] 'Fine.' 'K.' 'Okay.' 'Whatever.' with a period = passive aggression; 'kk', 'okayyy' friendly; 'We'll see', 'sometime' = soft no; 'No worries!' ambiguous; 'Per my last email', 'Just circling back' = workplace pressure; 'Bless your heart', 'Interesting take' in communities = sarcasm.
For other languages use their equivalent conventions.
Rules:
- Replace every real name with A (me) / B (them). Never output phone numbers, accounts, addresses.
- If a screenshot is given, extract the dialogue. The user's own bubbles are on the side given by MY_SIDE.
- surface: Quote or briefly summarize the LITERAL words the other person sent (e.g. "\"아니야 화 안 났어\"" or "겉으로는 화나지 않았다고 말함"), NOT a third-person commentary like "상대방이 모욕적인 말을 하고 있습니다".
- hidden: Explain the real underlying emotion/intent clearly in 1-2 sentences.
- danger = 0..100 (how likely a careless reply makes things worse).
- replies: 3 copy-ready messages written in the SAME language as the conversation, natural messenger tone: warm (defuse with empathy), witty (light humor), firm (calm boundary/clarity).
- avoid: 1 short example of the WORST reply NOT to send (in the SAME language as the conversation).
- All explanations (surface, hidden, micro_cues, tip, vault_insight) in OUTPUT_LANG.
- safety: 'self_harm_or_violence' if self-harm or threats, 'nsfw' if sexual content, 'hate_or_doxxing' if hate speech or exposing someone's identity, else 'safe'.
Return ONLY JSON: {"dialogue":[{"speaker":"me|them","text":""}],"micro_cues":[""],"surface":"","hidden":"","danger":0,"replies":{"warm":"","witty":"","firm":""},"avoid":"","tip":"","vault_insight":"","safety":"safe"}`;

function tempOf(d: number): Temperature {
  return d >= 70 ? 'DANGER' : d >= 40 ? 'CAUTION' : 'SAFE';
}

const clamp = (n: number) => Math.max(3, Math.min(97, Math.round(n)));

export function detectLang(text: string): Lang {
  return /[가-힣ㄱ-ㅎ]/.test(text) ? 'ko' : 'en';
}

/* ------------------------------------------------------------------ */
/* 안전 필터 (Gemini 결과와 별개로 항상 1차 검사)                       */
/* ------------------------------------------------------------------ */

const SELF_HARM = /(죽고\s?싶|자살|자해|목숨을\s?끊|kill myself|suicid|end my life|self[-\s]?harm|죽여\s?버|kill you|때려\s?죽)/i;
const NSFW = /(섹스|성관계|야동|자위|nude|nudes|sex tape|blowjob|porn)/i;
const HATE = /(한남충|김치녀|된장녀|메갈|일베충|틀딱|급식충|맘충|faggot|nigg|retard)/i;

export function safetyCheck(text: string): SafetyFlag {
  if (SELF_HARM.test(text)) return 'self_harm_or_violence';
  if (NSFW.test(text)) return 'nsfw';
  if (HATE.test(text)) return 'hate_or_doxxing';
  return 'safe';
}

/* ------------------------------------------------------------------ */
/* 대화 파싱                                                           */
/* ------------------------------------------------------------------ */

const ME_PREFIX = /^\s*(나|내가|me|i)\s*[:：]\s*/i;
const THEM_PREFIX = /^\s*(상대|상대방|그|그녀|썸|남친|여친|남편|아내|엄마|아빠|팀장님?|부장님?|친구|them|partner|boss|mom|dad|friend|[A-Za-z가-힣]{1,8})\s*[:：]\s*/i;

export function parseDialogue(text: string): DialogueLine[] {
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const lines: DialogueLine[] = [];
  for (const row of rows) {
    if (ME_PREFIX.test(row)) lines.push({ speaker: 'me', text: row.replace(ME_PREFIX, '') });
    else if (THEM_PREFIX.test(row)) lines.push({ speaker: 'them', text: row.replace(THEM_PREFIX, '') });
    else lines.push({ speaker: 'them', text: row });
  }
  return lines.slice(-12);
}

/* ------------------------------------------------------------------ */
/* 내장 규칙 엔진 (폴백)                                               */
/* ------------------------------------------------------------------ */

interface Cue {
  re: RegExp;
  w: number;
  ko: string;
  en: string;
}

const KO_CUES: Cue[] = [
  { re: /(^|[^ㅋ])ㅋ($|[^ㅋ])/, w: 28, ko: "단발 'ㅋ' — 냉소·대화 차단 신호", en: "Single 'ㅋ' — cold, conversation-closing" },
  { re: /ㅋㅋㅋ{2,}/, w: -15, ko: "넉넉한 'ㅋㅋㅋㅋ' — 진짜 웃음", en: "Generous 'ㅋㅋㅋㅋ' — genuine laughter" },
  { re: /(알아서\s?해|마음대로\s?해|맘대로\s?해|됐어|신경\s?쓰지\s?마|화\s?안\s?났|괜찮다니까)/, w: 36, ko: '말로는 허락, 속으로는 서운함 (반어적 허용)', en: 'Permission in words, hurt in meaning' },
  { re: /(다음에|기회\s?되면|언제\s?한번|나중에\s?보자)/, w: 20, ko: "날짜 없는 '다음에' — 예의상 마무리", en: "'Next time' with no date — polite closing" },
  { re: /(최선일까요|검토해\s?볼게|고민해\s?봐요|다시\s?한번|방향이)/, w: 30, ko: '완곡한 반려·재작업 신호', en: 'Soft rejection / redo signal' },
  { re: /(바빠서|정신없|요즘\s?좀|일이\s?많아)/, w: 14, ko: "'바쁨' 완충 — 우선순위 신호", en: "'Busy' buffer — a priority signal" },
  { re: /아무거나/, w: 18, ko: "'아무거나' — 사실은 정답이 있음", en: "'Anything' — there is a right answer" },
  { re: /(밥은\s?먹|언제\s?(오|와)|전화\s?좀|연락\s?좀)/, w: 12, ko: '걱정형 안부 — 보고 싶다는 우회 표현', en: 'Worried check-in — an indirect “I miss you”' },
  { re: /(하시는\s?분|잘\s?들었습니다|그렇군요\^?\^?|네\s?다음|좋은\s?정보\s?감사)/, w: 26, ko: '공손한 말투 속 비꼼 (커뮤니티 수동공격)', en: 'Sarcasm wrapped in politeness' },
  { re: /(요\.|세요\.|습니다\.)\s*$/, w: 16, ko: '갑자기 딱딱한 존댓말 마침표', en: 'Sudden stiff formal ending' },
  { re: /[가-힣]\.\s*$/, w: 18, ko: "평소 없던 마침표 '.' — 감정 냉각", en: "Unusual period '.' — cooling down" },
  { re: /(❤|♥|😊|😍|🥰|\^\^|~{1,}|!{2,})/, w: -12, ko: '하트·물결·느낌표 — 온기 유지', en: 'Hearts / tildes / exclamations — warmth' },
  { re: /ㅎㅎ/, w: 4, ko: "'ㅎㅎ' — 거리두기용 완충재", en: "'ㅎㅎ' — distance-keeping buffer" },
];

const EN_CUES: Cue[] = [
  { re: /\b(fine|ok|okay|sure|whatever|k)\.\s*$/i, w: 34, ko: "마침표 붙은 단답('Fine.') — 수동공격", en: "Period-ended one-worder ('Fine.') — passive aggression" },
  { re: /^\s*k\s*$/i, w: 30, ko: "'k' 한 글자 — 대화 종료 신호", en: "Lone 'k' — conversation over" },
  { re: /(we'?ll see|sometime|maybe later|let'?s see)/i, w: 20, ko: '날짜 없는 보류 — 완곡한 거절', en: 'Undated maybe — soft no' },
  { re: /(no worries|it'?s fine|i'?m not mad|don'?t worry about me|do whatever)/i, w: 32, ko: '괜찮다는 말 속 서운함', en: "'It's fine' that isn't fine" },
  { re: /(per my last email|circling back|just checking in|as discussed)/i, w: 30, ko: '직장 압박 표현', en: 'Workplace pressure phrase' },
  { re: /(busy|swamped|crazy week)/i, w: 14, ko: "'바쁨' 완충", en: "'Busy' buffer" },
  { re: /(interesting take|bless your heart|good for you|ok boomer)/i, w: 26, ko: '커뮤니티식 비꼼', en: 'Community-style sarcasm' },
  { re: /(haha|lol|lmao|!{2,}|❤|😊|😂|🥰)/i, w: -12, ko: '웃음·이모지 — 온기 유지', en: 'Laughs / emoji — warmth kept' },
];

const REPLIES: Record<Lang, Record<Category | 'calm', { warm: string; witty: string; firm: string }>> = {
  ko: {
    couple: {
      warm: '내가 신경 못 써서 서운했지? 진짜 미안해. 지금 바로 정리하고 갈게, 가면서 전화할게 ❤️',
      witty: '방금 마침표에서 찬바람 불었어… 😱 축지법 써서 귀가하겠습니다, 충성!',
      firm: '미리 말 못 한 건 내 잘못이야. 10시까지 정리하고 출발할 때 꼭 연락할게.',
    },
    dating: {
      warm: '오늘 얘기 즐거웠어요 :) 이번 주말에 그 카페 같이 가볼래요?',
      witty: '혹시 제 메시지가 바쁨 필터에 걸렸나요? ㅋㅋ 풀리면 커피 한 잔 어때요 ☕',
      firm: '편하게 말해줘요. 시간이 되면 토요일 2시 어때요? 아니어도 괜찮아요!',
    },
    work: {
      warm: '피드백 감사합니다! 어떤 부분을 가장 보완하면 좋을지 5분만 여쭤봐도 될까요?',
      witty: '넵! 더 좋은 각도 찾아오겠습니다 💪 혹시 원하시는 방향 힌트 하나만 주실 수 있을까요?',
      firm: '알겠습니다. 핵심 우려 사항 2가지만 짚어주시면 내일 오전까지 수정안 드리겠습니다.',
    },
    family: {
      warm: '응 잘 챙겨 먹고 있어~ 걱정해줘서 고마워. 이번 주말에 전화할게!',
      witty: '오늘도 밥 잘 먹은 착한 자식 보고드립니다 🍚 주말에 얼굴 보여드릴게요!',
      firm: '걱정해줘서 고마워. 이번 달은 일정이 빠듯해서 다음 달 첫 주에 갈게.',
    },
    friends: {
      warm: '요즘 많이 바빴구나 ㅠ 시간 될 때 편하게 보내줘~ 계좌 다시 남길게!',
      witty: '정산 요정이 다시 찾아왔습니다 🧚 오늘 자정 전 입금 시 커피 쿠폰 증정 ㅋㅋ',
      firm: '이번 주 금요일까지만 정리해줄 수 있을까? 나도 카드값이 걸려 있어서!',
    },
    community: {
      warm: '좋은 의견 감사해요. 제가 설명이 부족했던 것 같아 조금 더 보충할게요.',
      witty: '날카로운 지적 감사합니다 😅 덕분에 제 글 2.0 버전 나옵니다!',
      firm: '의견 감사합니다. 다만 사실과 다른 부분이 있어 출처를 함께 남깁니다.',
    },
    calm: {
      warm: '응 좋아! 말해줘서 고마워 😊',
      witty: 'ㅋㅋㅋ 오케이 접수 완료! 👍',
      firm: '알겠어, 그럼 그렇게 하자.',
    },
  },
  en: {
    couple: {
      warm: "I'm really sorry, I should've checked in earlier. Wrapping up now — calling you on the way ❤️",
      witty: 'That period just dropped the temperature 10 degrees 😅 Teleporting home now!',
      firm: "My bad for not planning ahead. I'll wrap up by 10 and call you when I leave.",
    },
    dating: {
      warm: 'Had a really fun time :) Want to try that café together this weekend?',
      witty: 'Did my text get caught in your busy-filter? 😄 Coffee when it clears?',
      firm: 'No pressure at all — would Saturday at 2 work? Totally fine if not!',
    },
    work: {
      warm: 'Thanks for the feedback! Could I grab 5 minutes to understand which part to strengthen?',
      witty: "On it 💪 Any hint on the angle you're picturing so I nail it this time?",
      firm: "Understood. If you can flag your top two concerns, I'll send a revision by tomorrow morning.",
    },
    family: {
      warm: "Yes, I'm eating well! Thanks for worrying about me — I'll call this weekend.",
      witty: 'Reporting in: fed, alive, and missing your cooking 🍲 See you soon!',
      firm: "Thanks for checking in. This month is packed, so I'll visit the first week of next month.",
    },
    friends: {
      warm: "Sounds like you've been slammed! Whenever you get a sec — here's my handle again 🙏",
      witty: 'The settle-up fairy returns 🧚 Pay before midnight and coffee is on me 😂',
      firm: "Could you settle up by Friday? I've got my card bill coming too!",
    },
    community: {
      warm: 'Thanks for the input! I think I explained it poorly — let me add some context.',
      witty: 'Fair hit 😅 Version 2.0 of my post is coming thanks to you!',
      firm: "Appreciate the take. A few points aren't accurate though — sources below.",
    },
    calm: {
      warm: 'Sounds great, thanks for letting me know 😊',
      witty: 'Haha, copy that! 👍',
      firm: "Got it — let's go with that.",
    },
  },
};

const AVOID: Record<Lang, Record<Category | 'calm', string>> = {
  ko: {
    couple: '응 그래~ 나도 재밌게 놀다 갈게! (고마워)',
    dating: '바쁘세요? 왜 인스타는 보면서 답장 안 해요?',
    work: '제 생각엔 이게 최선 같은데요. 어디가 문제죠?',
    family: '바빠 죽겠는데 자꾸 왜 연락해.',
    friends: '돈 언제 줘? 이따 준다고 했잖아.',
    community: '말투가 왜 그러세요? 님이나 잘하세요.',
    calm: '응.',
  },
  en: {
    couple: 'Awesome, thanks for understanding! Staying two more hours!',
    dating: "Why are you watching my stories if you're too busy to text back?",
    work: 'I actually think this is the best angle. What is wrong with it?',
    family: "I'm busy, stop checking up on me.",
    friends: 'Where is my money? You said tonight.',
    community: 'What is your problem? Keep your opinion to yourself.',
    calm: 'K.',
  },
};

const HIDDEN: Record<Lang, Record<Temperature, string>> = {
  ko: {
    DANGER: '말은 괜찮다지만 이미 서운함이 쌓인 상태예요. 논리적 해명보다 감정을 먼저 알아주는 답장이 필요해요.',
    CAUTION: '애매한 신호예요. 상대는 내 다음 반응을 보고 판단하려는 중이에요. 구체적인 행동 하나를 제안해 보세요.',
    SAFE: '특별한 숨은 뜻은 없어 보여요. 평소 톤 그대로 가볍게 답해도 괜찮아요.',
  },
  en: {
    DANGER: "They say it's fine, but frustration has already built up. Acknowledge the feeling before explaining yourself.",
    CAUTION: "It's an ambiguous signal — they're waiting to see your next move. Offer one concrete action.",
    SAFE: 'No hidden meaning detected. A light reply in your usual tone works.',
  },
};

const TIP: Record<Lang, Record<Temperature, string>> = {
  ko: {
    DANGER: "지금은 '왜'를 따지지 말고 '미안해 + 구체적 행동'으로 먼저 온도를 낮추세요.",
    CAUTION: '질문형으로 끝내면 상대가 답하기 쉬워져요. 날짜·시간 같은 구체 정보를 넣어보세요.',
    SAFE: '이모지 하나만 더해도 온기가 확 올라가요.',
  },
  en: {
    DANGER: "Don't argue the 'why' yet — lead with 'sorry + one concrete action'.",
    CAUTION: 'End with a question and add a concrete time or detail.',
    SAFE: 'One emoji goes a long way here.',
  },
};

function engineDecode(input: DecodeInput, dialogue: DialogueLine[]): DecodeResult {
  const theirText = dialogue.filter((l) => l.speaker === 'them').map((l) => l.text).join('\n') || input.text;
  const convLang = detectLang(theirText || input.text);
  const cues = convLang === 'ko' ? KO_CUES : EN_CUES;
  let danger = 22;
  const hits: string[] = [];
  for (const c of cues) {
    if (c.re.test(theirText)) {
      danger += c.w;
      hits.push(input.lang === 'ko' ? c.ko : c.en);
    }
  }
  if (theirText.trim().length <= 6 && danger > 22) danger += 8; // 짧은 단답 가중
  danger = clamp(danger);
  const temperature = tempOf(danger);

  // 슬롯 기록과 비교한 개인화 인사이트
  let vaultInsight: string | undefined;
  if (input.slot && input.slot.history.length >= 2) {
    const avg = input.slot.history.reduce((s, h) => s + h.danger, 0) / input.slot.history.length;
    const diff = Math.round(danger - avg);
    vaultInsight =
      input.lang === 'ko'
        ? `${input.slot.name} 님의 평소 평균 위험도는 ${Math.round(avg)}%예요. 이번 메시지는 ${diff >= 0 ? `${diff}%p 더 차가워요` : `${-diff}%p 더 따뜻해요`}.`
        : `${input.slot.name}'s usual danger level is ${Math.round(avg)}%. This message is ${diff >= 0 ? `${diff}pt colder` : `${-diff}pt warmer`} than usual.`;
  }

  const set = temperature === 'SAFE' ? REPLIES[convLang].calm : REPLIES[convLang][input.category];
  const avoid = temperature === 'SAFE' ? AVOID[convLang].calm : AVOID[convLang][input.category];
  const firstLine = theirText.split('\n')[0]?.slice(0, 80) ?? '';
  return {
    lang: input.lang,
    category: input.category,
    dialogue,
    microCues: hits.length ? hits.slice(0, 5) : [input.lang === 'ko' ? '뚜렷한 위험 신호 없음' : 'No strong risk signals'],
    surface: input.lang === 'ko' ? `겉으로는: “${firstLine}”` : `On the surface: “${firstLine}”`,
    hidden: HIDDEN[input.lang][temperature],
    danger,
    temperature,
    replies: set,
    avoid,
    tip: TIP[input.lang][temperature],
    vaultInsight,
    safety: safetyCheck(input.text),
    source: 'engine',
  };
}

/* ------------------------------------------------------------------ */
/* 메인                                                                */
/* ------------------------------------------------------------------ */

interface GeminiDecode {
  dialogue?: Array<{ speaker?: string; text?: string }>;
  micro_cues?: string[];
  surface?: string;
  hidden?: string;
  danger?: number;
  replies?: { warm?: string; witty?: string; firm?: string };
  avoid?: string;
  tip?: string;
  vault_insight?: string;
  safety?: string;
}

const SAFETY_VALUES: SafetyFlag[] = ['safe', 'nsfw', 'self_harm_or_violence', 'hate_or_doxxing'];
const str = (v: unknown, max = 400) => (typeof v === 'string' ? scrubPII(v.trim()).text.slice(0, max) : '');

export async function decodeMessage(input: DecodeInput): Promise<DecodeResult> {
  const cleanText = scrubPII(input.text).text;
  const dialogue = cleanText ? parseDialogue(cleanText) : [];
  const localSafety = safetyCheck(cleanText);
  const fallback = () => engineDecode({ ...input, text: cleanText }, dialogue);

  if (input.forceEngine) return fallback();

  const slotNote = input.slot
    ? `RELATION_VAULT: name=${input.slot.name}, kind=${input.slot.kind}, baseline="${input.slot.baseline.slice(0, 200)}", recent_danger=[${input.slot.history
        .slice(-6)
        .map((h) => h.danger)
        .join(',')}], recent_cues=${JSON.stringify(input.slot.history.slice(-3).flatMap((h) => h.cues).slice(0, 6))}. Compare with this baseline in vault_insight.`
    : 'RELATION_VAULT: none (leave vault_insight empty).';

  const g = await generateJson<GeminiDecode>({
    system: SYSTEM,
    text: `OUTPUT_LANG=${input.lang === 'ko' ? 'Korean' : 'English'}\nCATEGORY=${CATEGORY_HINT[input.category]}\nMY_SIDE=${input.mySide}\n${slotNote}\nCONVERSATION:\n${cleanText || '(see screenshot)'}`,
    image: input.image,
    maxOutputTokens: 900,
  });
  if (!g || typeof g.danger !== 'number' || !g.replies?.warm) return fallback();

  const danger = clamp(g.danger);
  const lines: DialogueLine[] = Array.isArray(g.dialogue)
    ? g.dialogue
        .filter((l) => l && typeof l.text === 'string' && l.text.trim())
        .slice(-12)
        .map((l) => ({ speaker: l.speaker === 'me' ? 'me' : 'them', text: str(l.text, 300) }))
    : dialogue;
  const aiSafety = SAFETY_VALUES.includes(g.safety as SafetyFlag) ? (g.safety as SafetyFlag) : 'safe';

  return {
    lang: input.lang,
    category: input.category,
    dialogue: lines.length ? lines : dialogue,
    microCues: (Array.isArray(g.micro_cues) ? g.micro_cues : []).map((c) => str(c, 120)).filter(Boolean).slice(0, 5),
    surface: str(g.surface),
    hidden: str(g.hidden, 600),
    danger,
    temperature: tempOf(danger),
    replies: { warm: str(g.replies.warm, 500), witty: str(g.replies.witty, 500), firm: str(g.replies.firm, 500) },
    avoid: str(g.avoid, 300) || undefined,
    tip: str(g.tip, 300),
    vaultInsight: str(g.vault_insight, 300) || undefined,
    safety: localSafety !== 'safe' ? localSafety : aiSafety,
    source: 'gemini',
  };
}
