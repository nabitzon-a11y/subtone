-- =====================================================================
-- SubTone Supabase 스키마
--  - VeriLens(vl_*) 와 같은 프로젝트에 실행해도 충돌하지 않도록 st_ 접두사 사용
--  - 서버는 service_role 키로만 접근 (RLS on, 공개 정책 없음)
-- =====================================================================

create table if not exists public.st_documents (
  collection text not null,
  id         text not null,
  uid        text,
  data       jsonb not null,
  created_at timestamptz not null default now(),
  primary key (collection, id)
);

create index if not exists st_documents_uid_idx on public.st_documents (collection, uid);

-- 결제 1건당 원장 1줄 (Pro 패스 중복 연장 방지)
create unique index if not exists st_ledger_payment_uniq
  on public.st_documents ((data->>'paymentId'))
  where collection = 'ledger';

create table if not exists public.st_votes (
  id         bigserial primary key,
  poll_id    text not null,
  uid        text not null,
  gender     text not null check (gender in ('M', 'F')),
  age_band   text not null,
  choice     smallint not null check (choice between 0 and 2),
  created_at timestamptz not null default now(),
  -- 1 Pioneer UID = 1 사연당 1표 (부계정·중복 투표 차단)
  unique (poll_id, uid)
);

create index if not exists st_votes_poll_idx on public.st_votes (poll_id);
create index if not exists st_votes_uid_idx on public.st_votes (uid);

alter table public.st_documents enable row level security;
alter table public.st_votes enable row level security;

grant all on table public.st_documents to service_role;
grant all on table public.st_votes to service_role;
grant usage, select on sequence public.st_votes_id_seq to service_role;
