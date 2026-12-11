-- 스냅패스 기본 스키마: 열거형 11개와 테이블 16개, 제약, 인덱스
-- 근거: 스냅패스 ERD.dbml v0.5, 상태 규칙표 v0.8
-- 금액은 모두 원 단위 정수(int). 상태·계약·결제·정산은 서버 함수로만 바꾼다 (다음 파일들).

-- ---------- 열거형 ----------
create type public.user_role as enum ('client', 'editor');
create type public.business_type as enum ('none', 'simplified', 'general', 'exempt', 'corporation');
create type public.shoot_type as enum ('ceremony', 'outdoor', 'iphone', 'studio');
create type public.work_type as enum ('color', 'retouch', 'background', 'reels');
create type public.difficulty as enum ('normal', 'hard');
create type public.project_status as enum ('recruiting', 'closed', 'contracting', 'working', 'reviewing', 'completed', 'cancelled');
create type public.application_status as enum ('pending', 'accepted', 'rejected');
create type public.reject_reason as enum ('direct', 'other_accepted', 'closed', 'editor_declined', 'project_cancelled');
create type public.settlement_type as enum ('client_withholding');
create type public.contract_status as enum ('signing', 'signed', 'cancelled');
create type public.payment_status as enum ('ready', 'paid', 'failed', 'refunded');
create type public.payout_status as enum ('pending', 'paid');

-- ---------- 사람 ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role, -- 역할을 고르기 전에는 비어 있음. 한 번 정하면 바꿀 수 없다
  name text not null check (char_length(name) between 1 and 40),
  avatar_url text,
  bio text check (char_length(bio) <= 1000),
  created_at timestamptz not null default now()
);
comment on table public.profiles is '로그인 계정과 1:1. 이메일은 공개되지 않게 여기 두지 않는다';

create table public.client_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  studio_name text not null check (char_length(studio_name) between 1 and 40),
  main_shoot_type public.shoot_type,
  website text,
  business_type public.business_type not null default 'none'
);

create table public.editor_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  is_available boolean not null default true,
  main_shoot_type public.shoot_type,
  work_types public.work_type[] not null default '{}',
  style_tags text[] default '{}',
  career_years int not null default 0 check (career_years between 0 and 60),
  photo_price int check (photo_price >= 0),
  reel_price int check (reel_price >= 0),
  portfolio_url text,
  business_type public.business_type not null default 'none'
);

create table public.sample_photos (
  id uuid primary key default gen_random_uuid(),
  shoot_type public.shoot_type not null unique, -- 촬영 종류별로 1장
  title text not null,
  preview_url text not null,
  original_url text not null,
  sort_order int not null default 0
);

create table public.sample_edits (
  id uuid primary key default gen_random_uuid(),
  sample_photo_id uuid not null references public.sample_photos (id) on delete cascade,
  editor_id uuid not null references public.profiles (id) on delete cascade,
  image_url text not null,
  created_at timestamptz not null default now(),
  unique (sample_photo_id, editor_id)
);

-- ---------- 모집 ----------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id),
  title text not null check (char_length(title) between 2 and 80),
  description text not null check (char_length(description) between 10 and 5000),
  shoot_type public.shoot_type not null,
  difficulty public.difficulty not null default 'normal',
  budget int not null check (budget > 0),
  standard_days int not null check (standard_days >= 1),
  work_days int not null check (work_days >= 1),
  revision_limit int not null default 2 check (revision_limit between 0 and 10),
  allow_portfolio boolean not null default false,
  recruit_start_at timestamptz not null default now(),
  recruit_end_at timestamptz not null,
  status public.project_status not null default 'recruiting',
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  check (recruit_end_at > recruit_start_at)
);
create index projects_list_idx on public.projects (status, created_at desc) where deleted_at is null;
create index projects_client_idx on public.projects (client_id);

create table public.project_works (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  work_type public.work_type not null,
  quantity int not null check (quantity between 1 and 100000),
  unique (project_id, work_type)
);

create table public.ai_estimates (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  input jsonb not null,
  items jsonb not null,
  total_amount int not null check (total_amount >= 0),
  created_at timestamptz not null default now()
);
create index ai_estimates_client_idx on public.ai_estimates (client_id);

create table public.applications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  editor_id uuid not null references public.profiles (id) on delete cascade,
  message text not null check (char_length(message) between 1 and 3000),
  proposed_amount int not null check (proposed_amount > 0),
  amount_reason text,
  proposed_days int not null check (proposed_days >= 1),
  status public.application_status not null default 'pending',
  reject_reason public.reject_reason,
  offered_amount int check (offered_amount > 0),
  offered_days int check (offered_days >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, editor_id), -- 중복 지원 금지. 재지원도 같은 행을 다시 쓴다
  check ((status = 'rejected') = (reject_reason is not null))
);
create index applications_editor_idx on public.applications (editor_id);

create table public.bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);

-- ---------- 거래 ----------
create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id),
  application_id uuid references public.applications (id),
  client_id uuid not null references public.profiles (id),
  editor_id uuid not null references public.profiles (id),
  amount int not null check (amount > 0),
  fee_rate numeric(4, 3) not null default 0.10 check (fee_rate >= 0 and fee_rate < 1),
  settlement_type public.settlement_type not null default 'client_withholding',
  work_days int not null check (work_days >= 1),
  revision_limit int not null check (revision_limit >= 0),
  allow_portfolio boolean not null,
  snapshot jsonb not null,
  status public.contract_status not null default 'signing',
  client_signed_at timestamptz,
  editor_signed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id),
  created_at timestamptz not null default now()
);
-- 취소되지 않은 계약은 프로젝트당, 지원서당 하나만 (ERD "부분 유일 인덱스")
create unique index contracts_one_active_per_project on public.contracts (project_id) where status <> 'cancelled';
create unique index contracts_one_active_per_application on public.contracts (application_id) where status <> 'cancelled';
create index contracts_client_idx on public.contracts (client_id);
create index contracts_editor_idx on public.contracts (editor_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id),
  order_id text not null unique,
  payment_key text unique,
  amount int not null check (amount > 0),
  method text,
  status public.payment_status not null default 'ready',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
-- 완료(paid)는 계약당 하나만. 실패·대기 기록은 여러 건 남는다
create unique index payments_one_paid_per_contract on public.payments (contract_id) where status = 'paid';

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id),
  round int not null check (round >= 1),
  file_url text not null check (file_url ~* '^https?://'),
  message text,
  revision_request text,
  revision_requested_at timestamptz,
  created_at timestamptz not null default now(),
  unique (contract_id, round)
);

create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null unique references public.contracts (id),
  editor_id uuid not null references public.profiles (id),
  gross_amount int not null check (gross_amount >= 0),
  fee_amount int not null check (fee_amount >= 0),
  withholding_base int not null default 0,
  withholding_rate numeric(5, 4) not null default 0,
  withholding_amount int not null default 0, -- 과제에서는 0 (PRD 9장)
  net_amount int not null check (net_amount >= 0),
  editor_business_type public.business_type not null,
  status public.payout_status not null default 'pending',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  check (net_amount = gross_amount - fee_amount - withholding_amount)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts (id),
  reviewer_id uuid not null references public.profiles (id),
  reviewee_id uuid not null references public.profiles (id),
  rating int not null check (rating between 1 and 5),
  content text not null check (char_length(content) between 1 and 2000),
  tags text[] default '{}',
  created_at timestamptz not null default now(),
  unique (contract_id, reviewer_id),
  check (reviewer_id <> reviewee_id)
);
create index reviews_reviewee_idx on public.reviews (reviewee_id);

-- ---------- 공통 ----------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  message text not null,
  link text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
