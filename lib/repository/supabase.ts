import 'server-only';
import type { LedgerEntry, PaymentRecord, Poll, PollVote, Repository, SubUser } from '@/types';
import { HttpError } from '../http';
import { mergePolls } from './memory';
import { SEED_POLLS } from '@/data/polls';

/**
 * Supabase(Postgres) 저장소 — PostgREST 를 fetch 로 직접 호출 (추가 패키지 없음)
 *  - 테이블: st_documents(문서형) + st_votes(투표, unique(poll_id, uid))
 *  - VeriLens(vl_*) 와 같은 프로젝트를 써도 접두사가 달라 충돌하지 않습니다.
 *  - 유니크 위반(23505) → 409 DUPLICATE
 */

type Collection = 'users' | 'polls' | 'payments' | 'ledger' | 'counters';

interface DocRow<T> {
  data: T;
}

interface VoteRow {
  poll_id: string;
  uid: string;
  gender: PollVote['gender'];
  age_band: PollVote['ageBand'];
  choice: PollVote['choice'];
  created_at: string;
}

const TIMEOUT_MS = 10_000;

export class SupabaseRepository implements Repository {
  private readonly base: string;
  private readonly key: string;

  constructor(url: string, serviceRoleKey: string) {
    this.base = `${url.replace(/\/+$/, '')}/rest/v1`;
    this.key = serviceRoleKey;
  }

  private async request<T>(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}): Promise<T> {
    const headers: Record<string, string> = { apikey: this.key, 'Content-Type': 'application/json' };
    if (!this.key.startsWith('sb_')) headers.Authorization = `Bearer ${this.key}`;
    if (init.prefer) headers.Prefer = init.prefer;

    let res: Response;
    try {
      res = await fetch(`${this.base}${path}`, {
        method: init.method ?? 'GET',
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      throw new Error(`Supabase 연결 실패: ${(err as Error).message}`);
    }
    const text = await res.text();
    if (!res.ok) {
      if (res.status === 409 || text.includes('23505')) throw new HttpError(409, '이미 처리된 요청입니다.', 'DUPLICATE');
      throw new Error(`Supabase 오류 (${res.status} ${path}): ${text.slice(0, 300)}`);
    }
    return (text ? JSON.parse(text) : null) as T;
  }

  private q(v: string) {
    return encodeURIComponent(v);
  }

  private async getDoc<T>(collection: Collection, id: string): Promise<T | null> {
    const rows = await this.request<DocRow<T>[]>(
      `/st_documents?select=data&collection=eq.${collection}&id=eq.${this.q(id)}&limit=1`,
    );
    return rows[0]?.data ?? null;
  }

  private async listDocs<T>(collection: Collection, filters = ''): Promise<T[]> {
    const rows = await this.request<DocRow<T>[]>(`/st_documents?select=data&collection=eq.${collection}${filters}`);
    return rows.map((r) => r.data);
  }

  private async putDoc(collection: Collection, id: string, uid: string | undefined, data: unknown) {
    await this.request('/st_documents?on_conflict=collection,id', {
      method: 'POST',
      body: { collection, id, uid: uid ?? null, data },
      prefer: 'resolution=merge-duplicates,return=minimal',
    });
  }

  getUser(uid: string) {
    return this.getDoc<SubUser>('users', uid);
  }

  async saveUser(user: SubUser) {
    await this.putDoc('users', user.uid, user.uid, user);
    return user;
  }

  async listPolls() {
    return mergePolls(await this.listDocs<Poll>('polls'));
  }

  async getPoll(id: string) {
    const stored = await this.getDoc<Poll>('polls', id);
    if (stored) return stored;
    const seed = SEED_POLLS.find((p) => p.id === id);
    return seed ? structuredClone(seed) : null;
  }

  async savePoll(poll: Poll) {
    await this.putDoc('polls', poll.id, poll.authorUid, poll);
    return poll;
  }

  async addVote(vote: PollVote) {
    await this.request('/st_votes', {
      method: 'POST',
      body: {
        poll_id: vote.pollId,
        uid: vote.uid,
        gender: vote.gender,
        age_band: vote.ageBand,
        choice: vote.choice,
        created_at: vote.createdAt,
      },
      prefer: 'return=minimal',
    });
  }

  private toVote(r: VoteRow): PollVote {
    return { pollId: r.poll_id, uid: r.uid, gender: r.gender, ageBand: r.age_band, choice: r.choice, createdAt: r.created_at };
  }

  async listVotes(pollId: string) {
    const rows = await this.request<VoteRow[]>(`/st_votes?select=*&poll_id=eq.${this.q(pollId)}`);
    return rows.map((r) => this.toVote(r));
  }

  async listAllVotes() {
    const rows = await this.request<VoteRow[]>('/st_votes?select=*');
    return rows.map((r) => this.toVote(r));
  }

  async listVotesByUser(uid: string) {
    const rows = await this.request<VoteRow[]>(`/st_votes?select=*&uid=eq.${this.q(uid)}`);
    return rows.map((r) => this.toVote(r));
  }

  getPayment(paymentId: string) {
    return this.getDoc<PaymentRecord>('payments', paymentId);
  }

  async savePayment(record: PaymentRecord) {
    await this.putDoc('payments', record.paymentId, record.uid, record);
    return record;
  }

  async addLedgerEntry(entry: LedgerEntry) {
    await this.request('/st_documents', {
      method: 'POST',
      body: { collection: 'ledger', id: entry.id, uid: entry.uid, data: entry },
      prefer: 'return=minimal',
    });
    return entry;
  }

  async listLedger(uid: string) {
    const list = await this.listDocs<LedgerEntry>('ledger', `&uid=eq.${this.q(uid)}`);
    return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async incrementCounter(key: string) {
    // 경량 카운터: 읽고-쓰기 (전역 상한 용도라 근사치로 충분)
    const cur = (await this.getDoc<{ n: number }>('counters', key))?.n ?? 0;
    await this.putDoc('counters', key, undefined, { n: cur + 1 });
    return cur + 1;
  }
}
