import 'server-only';
import path from 'path';
import type { Repository } from '@/types';
import { JsonFileRepository } from './jsonFile';
import { MemoryRepository } from './memory';
import { SupabaseRepository } from './supabase';

/**
 * 저장소 팩토리
 *  DATA_STORE=json(기본) / memory / supabase
 */
type G = typeof globalThis & { __subtoneRepo?: Repository };

function createRepository(): Repository {
  const kind = (process.env.DATA_STORE ?? 'json').trim().toLowerCase();
  if (kind === 'memory') return new MemoryRepository();
  if (kind === 'supabase') {
    const url = process.env.SUPABASE_URL?.trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!url || !key) throw new Error('DATA_STORE=supabase 에는 SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 가 필요합니다.');
    return new SupabaseRepository(url, key);
  }
  if (kind === 'json') {
    if (process.env.VERCEL) {
      console.warn('[repo] Vercel 환경은 파일 쓰기가 불가하여 memory 저장소로 전환합니다.');
      return new MemoryRepository();
    }
    return new JsonFileRepository(path.resolve(process.cwd(), process.env.DATA_FILE_PATH || '.data/subtone.json'));
  }
  throw new Error(`지원하지 않는 DATA_STORE 값입니다: ${kind}`);
}

export function getRepository(): Repository {
  const g = globalThis as G;
  if (!g.__subtoneRepo) g.__subtoneRepo = createRepository();
  return g.__subtoneRepo;
}
