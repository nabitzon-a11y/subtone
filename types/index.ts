/**
 * SubTone 핵심 타입
 *  - 저장소는 Repository 인터페이스로 추상화 (json / memory / supabase)
 *  - Pi SDK 전역 타입(window.Pi) 포함
 */

export type ISODateString = string;
export type Lang = 'ko' | 'en' | 'ja' | 'zh' | 'vi' | 'es';

/* =====================================================================
 * 사용자 · 페르소나 · 구독
 * ===================================================================== */

export type Gender = 'M' | 'F';
export type AgeBand = '10s' | '20s' | '30s' | '40s' | '50s+';

/**
 * Pi Platform /v2/me 는 uid·username 만 제공합니다(성별 미제공).
 * → 사용자가 최초 1회 직접 서명하는 페르소나를 90일간 잠가 여론 조작을 막습니다.
 */
export interface Persona {
  gender: Gender;
  ageBand: AgeBand;
  lockedAt: ISODateString;
}

export type RelationKind = 'partner' | 'crush' | 'spouse' | 'boss' | 'family' | 'friend';

/** 관계 기억 금고 슬롯 — 원문은 저장하지 않고 신호 요약만 누적 */
export interface RelationSlot {
  id: string;
  name: string;
  kind: RelationKind;
  /** 사용자가 적는 평소 말투 메모 (예: 원래 단답형, 화나면 마침표) */
  baseline: string;
  history: Array<{ at: ISODateString; danger: number; cues: string[] }>;
  createdAt: ISODateString;
}

export interface SubUser {
  uid: string;
  username: string;
  isDemo: boolean;
  createdAt: ISODateString;
  persona?: Persona;
  /** Pro 패스 만료 시각 (없거나 지났으면 Free) */
  proExpiresAt?: ISODateString;
  usage: { day: string; decodes: number; votes: number };
  /** 눈치 지수 (다수 의견을 맞힐수록 상승) */
  sense: number;
  votesTotal: number;
  streak: { day: string; count: number };
  vault: RelationSlot[];
}

export interface UserProfile {
  uid: string;
  username: string;
  isDemo: boolean;
  persona: Persona | null;
  isPro: boolean;
  proExpiresAt: ISODateString | null;
  sense: number;
  senseTier: SenseTier;
  votesTotal: number;
  streak: number;
  quota: QuotaInfo;
  vaultCount: number;
}

export type SenseTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Master';

export interface QuotaInfo {
  /** 오늘 사용 가능한 총 해독 횟수 */
  limit: number;
  used: number;
  remaining: number;
  /** 오늘 투표로 얻은 보너스 */
  bonus: number;
  votesToday: number;
  /** 무료 사용자가 고민을 올리려면 필요한 오늘 투표 수 */
  votesNeededToPost: number;
}

export type AuthMode = 'pi' | 'demo';

export interface AuthSessionPayload {
  uid: string;
  username: string;
  mode: AuthMode;
  exp: number;
}

/* =====================================================================
 * 해독 (Decode)
 * ===================================================================== */

export type Category = 'couple' | 'dating' | 'work' | 'family' | 'friends' | 'community';
export type Temperature = 'SAFE' | 'CAUTION' | 'DANGER';
export type SafetyFlag = 'safe' | 'nsfw' | 'self_harm_or_violence' | 'hate_or_doxxing';

export interface DialogueLine {
  speaker: 'me' | 'them';
  text: string;
}

export interface DecodeResult {
  lang: Lang;
  category: Category;
  dialogue: DialogueLine[];
  microCues: string[];
  surface: string;
  hidden: string;
  danger: number;
  temperature: Temperature;
  replies: { warm: string; witty: string; firm: string };
  /** 절대 보내면 안 되는 답장 1줄 */
  avoid?: string;
  tip: string;
  vaultInsight?: string;
  safety: SafetyFlag;
  source: 'gemini' | 'engine';
}

export interface DecodeResponse {
  result: DecodeResult;
  profile: UserProfile;
}

/* =====================================================================
 * 민심 법정 (Jury Poll)
 * ===================================================================== */

export interface PollLocale {
  title: string;
  context: string;
  lines: DialogueLine[];
  question: string;
  options: [string, string, string];
}

export type PollStatus = 'active' | 'quarantined';

export type ReactionKey = 'hit' | 'redflag' | 'oof' | 'twist';

export interface Poll {
  id: string;
  origin: 'seed' | 'user';
  category: Category;
  ko: PollLocale;
  en: PollLocale;
  ja?: PollLocale;
  zh?: PollLocale;
  vi?: PollLocale;
  es?: PollLocale;
  /** AI 사전 예측 (선택지별 %, 남/녀) — 실제 투표가 적을 때 투명하게 별도 표시 */
  prediction: { M: [number, number, number]; F: [number, number, number] };
  authorUid?: string;
  status: PollStatus;
  reports: string[];
  reactions?: Partial<Record<ReactionKey, number>>;
  userReactions?: Record<string, ReactionKey>;
  /** 심사위원 데모 시뮬레이션 표 (실제 표와 분리 집계, 화면에 명시) */
  simulated?: { M: [number, number, number]; F: [number, number, number] };
  hot?: boolean;
  createdAt: ISODateString;
}

export interface PollVote {
  pollId: string;
  uid: string;
  gender: Gender;
  ageBand: AgeBand;
  choice: 0 | 1 | 2;
  createdAt: ISODateString;
}

export interface Tally {
  M: [number, number, number];
  F: [number, number, number];
  total: number;
}

export interface PollView {
  id: string;
  origin: 'seed' | 'user';
  category: Category;
  locale: PollLocale;
  hot: boolean;
  createdAt: ISODateString;
  mine: boolean;
  myChoice: 0 | 1 | 2 | null;
  /** 내가 투표했거나 작성자일 때만 공개 */
  tally: Tally | null;
  simulated: Tally | null;
  prediction: Poll['prediction'] | null;
  /** 남녀 의견 차이 (가장 큰 선택지 기준 %p) */
  gap: number | null;
  reactions: Record<ReactionKey, number>;
  myReaction: ReactionKey | null;
}

export interface VoteResponse {
  poll: PollView;
  senseGain: number;
  profile: UserProfile;
}

/* =====================================================================
 * 결제 · 구독
 * ===================================================================== */

export type PaymentRecordStatus = 'approved' | 'completed' | 'cancelled' | 'failed';

export interface ProPassMetadata {
  kind: 'pro_pass';
  planId: 'pro_30d';
  periodDays: 30;
}

export interface PaymentRecord {
  paymentId: string;
  uid: string;
  amount: number;
  memo: string;
  metadata: ProPassMetadata;
  status: PaymentRecordStatus;
  txid?: string;
  mock: boolean;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface LedgerEntry {
  id: string;
  uid: string;
  type: 'pro_pass_purchase';
  amount: number;
  memo: string;
  paymentId: string;
  txid: string;
  mock: boolean;
  periodEnd: ISODateString;
  createdAt: ISODateString;
}

export type PaymentsMode = 'live' | 'mock';

export interface PaymentCompleteResponse {
  paymentId: string;
  status: PaymentRecordStatus;
  proExpiresAt: ISODateString | null;
  mock: boolean;
}

export interface IncompletePaymentResponse {
  action: 'none' | 'already_completed' | 'completed' | 'cancelled';
}

export interface PassResponse {
  profile: UserProfile;
  ledger: LedgerEntry[];
  vault: RelationSlot[];
  price: number;
  periodDays: number;
  paymentsMode: PaymentsMode;
}

/* =====================================================================
 * 저장소
 * ===================================================================== */

export interface DataSnapshot {
  version: 1;
  users: Record<string, SubUser>;
  polls: Record<string, Poll>;
  votes: PollVote[];
  payments: Record<string, PaymentRecord>;
  ledger: LedgerEntry[];
  counters: Record<string, number>;
}

export interface Repository {
  getUser(uid: string): Promise<SubUser | null>;
  saveUser(user: SubUser): Promise<SubUser>;
  listPolls(): Promise<Poll[]>;
  getPoll(id: string): Promise<Poll | null>;
  savePoll(poll: Poll): Promise<Poll>;
  /** (pollId, uid) 중복 시 409 DUPLICATE */
  addVote(vote: PollVote): Promise<void>;
  listVotes(pollId: string): Promise<PollVote[]>;
  listAllVotes(): Promise<PollVote[]>;
  listVotesByUser(uid: string): Promise<PollVote[]>;
  getPayment(paymentId: string): Promise<PaymentRecord | null>;
  savePayment(record: PaymentRecord): Promise<PaymentRecord>;
  addLedgerEntry(entry: LedgerEntry): Promise<LedgerEntry>;
  listLedger(uid: string): Promise<LedgerEntry[]>;
  /** 일일 카운터 증가 후 현재 값 반환 (전역 AI 상한 서킷브레이커용) */
  incrementCounter(key: string): Promise<number>;
}

/* =====================================================================
 * API
 * ===================================================================== */

export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: string; code?: string };

export interface SignInResponse {
  token: string;
  profile: UserProfile;
  paymentsMode: PaymentsMode;
}

export interface MeResponse {
  profile: UserProfile | null;
  paymentsMode: PaymentsMode;
  aiMode: 'gemini' | 'engine';
  demoAllowed: boolean;
}

/* =====================================================================
 * Pi SDK (window.Pi)
 * ===================================================================== */

export type PiScope = 'username' | 'payments' | 'wallet_address';

export interface PiAuthResult {
  accessToken: string;
  user: { uid: string; username?: string };
}

export interface PiPaymentDTO {
  identifier: string;
  user_uid: string;
  amount: number;
  memo: string;
  metadata: Record<string, unknown>;
  from_address: string;
  to_address: string;
  direction: 'user_to_app' | 'app_to_user';
  created_at: string;
  network: string;
  status: {
    developer_approved: boolean;
    transaction_verified: boolean;
    developer_completed: boolean;
    cancelled: boolean;
    user_cancelled: boolean;
  };
  transaction: null | { txid: string; verified: boolean; _link: string };
}

export interface PiPaymentData {
  amount: number;
  memo: string;
  metadata: Record<string, unknown>;
}

export interface PiPaymentCallbacks {
  onReadyForServerApproval: (paymentId: string) => void;
  onReadyForServerCompletion: (paymentId: string, txid: string) => void;
  onCancel: (paymentId: string) => void;
  onError: (error: Error, payment?: PiPaymentDTO) => void;
}

export interface PiSdk {
  init: (config: { version: string; sandbox?: boolean }) => void | Promise<void>;
  authenticate: (scopes: PiScope[], onIncompletePaymentFound: (payment: PiPaymentDTO) => void) => Promise<PiAuthResult>;
  createPayment: (data: PiPaymentData, callbacks: PiPaymentCallbacks) => void;
  openShareDialog?: (title: string, message: string) => void;
}

declare global {
  interface Window {
    Pi?: PiSdk;
  }
}
