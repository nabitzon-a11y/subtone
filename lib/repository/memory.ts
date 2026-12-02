import 'server-only';
import { SEED_POLLS } from '@/data/polls';
import type { DataSnapshot, LedgerEntry, PaymentRecord, Poll, PollVote, Repository, SubUser } from '@/types';
import { HttpError } from '../http';

export function emptySnapshot(): DataSnapshot {
  return { version: 1, users: {}, polls: {}, votes: [], payments: {}, ledger: [], counters: {} };
}

const clone = <T>(v: T): T => structuredClone(v);

/** 시드 문항 + 저장된 문항(시드 덮어쓰기 포함)을 합쳐 반환 */
export function mergePolls(stored: Poll[]): Poll[] {
  const byId = new Map<string, Poll>();
  for (const p of SEED_POLLS) byId.set(p.id, clone(p));
  for (const p of stored) byId.set(p.id, p);
  return [...byId.values()];
}

/** 메모리 저장소 (재시작 시 초기화) — JsonFileRepository 의 기반 */
export class MemoryRepository implements Repository {
  constructor(protected data: DataSnapshot = emptySnapshot()) {}

  /** 하위 클래스(JSON 파일)가 디스크에 반영 */
  protected async persist(): Promise<void> {}

  async getUser(uid: string) {
    const u = this.data.users[uid];
    return u ? clone(u) : null;
  }

  async saveUser(user: SubUser) {
    this.data.users[user.uid] = clone(user);
    await this.persist();
    return user;
  }

  async listPolls() {
    return mergePolls(Object.values(this.data.polls).map(clone));
  }

  async getPoll(id: string) {
    const stored = this.data.polls[id];
    if (stored) return clone(stored);
    const seed = SEED_POLLS.find((p) => p.id === id);
    return seed ? clone(seed) : null;
  }

  async savePoll(poll: Poll) {
    this.data.polls[poll.id] = clone(poll);
    await this.persist();
    return poll;
  }

  async addVote(vote: PollVote) {
    if (this.data.votes.some((v) => v.pollId === vote.pollId && v.uid === vote.uid)) {
      throw new HttpError(409, '이미 투표한 사연입니다.', 'DUPLICATE');
    }
    this.data.votes.push(clone(vote));
    await this.persist();
  }

  async listVotes(pollId: string) {
    return this.data.votes.filter((v) => v.pollId === pollId).map(clone);
  }

  async listAllVotes() {
    return this.data.votes.map(clone);
  }

  async listVotesByUser(uid: string) {
    return this.data.votes.filter((v) => v.uid === uid).map(clone);
  }

  async getPayment(paymentId: string) {
    const p = this.data.payments[paymentId];
    return p ? clone(p) : null;
  }

  async savePayment(record: PaymentRecord) {
    this.data.payments[record.paymentId] = clone(record);
    await this.persist();
    return record;
  }

  async addLedgerEntry(entry: LedgerEntry) {
    if (this.data.ledger.some((e) => e.paymentId === entry.paymentId)) {
      throw new HttpError(409, '이미 처리된 결제입니다.', 'DUPLICATE');
    }
    this.data.ledger.push(clone(entry));
    await this.persist();
    return entry;
  }

  async listLedger(uid: string) {
    return this.data.ledger
      .filter((e) => e.uid === uid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(clone);
  }

  async incrementCounter(key: string) {
    const next = (this.data.counters[key] ?? 0) + 1;
    this.data.counters[key] = next;
    await this.persist();
    return next;
  }
}
