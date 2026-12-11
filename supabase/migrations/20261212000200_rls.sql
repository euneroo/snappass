-- 스냅패스 권한: 가입 시 프로필 자동 생성, 모든 테이블 RLS, 칸 단위 수정 권한
-- 근거: ERD.md "테이블을 만들 때 챙길 것", 상태 규칙표 v0.8 규칙 1·6·24, RFP 3.1(버튼 숨김은 권한이 아니다)
-- 원칙: 읽기는 정책으로 연다. 쓰기는 본인 정보만 직접 허용하고, 상태가 바뀌는 일은 다음 파일의 서버 함수로만 한다.

-- ---------- 가입하면 profiles 행을 만든다 ----------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    left(coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
      split_part(new.email, '@', 1),
      '사용자'
    ), 40),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 정책에서 쓰는 작은 함수 ----------
-- 내 역할. RLS 안에서 profiles를 다시 읽지 않도록 security definer로 둔다
create function public.my_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- 프로젝트가 공개 상태인지 (숨김이 아니면 공개. 계약 대기부터는 화면에서 "모집 마감"으로 보인다)
create function public.is_project_visible(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id
      and (p.deleted_at is null or p.client_id = auth.uid())
  );
$$;

-- 계약 당사자인지
create function public.is_contract_party(p_contract_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.contracts c
    where c.id = p_contract_id
      and auth.uid() in (c.client_id, c.editor_id)
  );
$$;

-- ---------- RLS 켜기 (16개 전부) ----------
alter table public.profiles enable row level security;
alter table public.client_profiles enable row level security;
alter table public.editor_profiles enable row level security;
alter table public.sample_photos enable row level security;
alter table public.sample_edits enable row level security;
alter table public.projects enable row level security;
alter table public.project_works enable row level security;
alter table public.ai_estimates enable row level security;
alter table public.applications enable row level security;
alter table public.bookmarks enable row level security;
alter table public.contracts enable row level security;
alter table public.payments enable row level security;
alter table public.deliveries enable row level security;
alter table public.payouts enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;

-- ---------- 직접 쓰기 권한은 필요한 칸만 ----------
-- 새 테이블에 API 권한이 자동으로 붙으므로, 쓰기 권한을 먼저 모두 거두고 필요한 것만 다시 준다.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated; -- 무엇을 볼 수 있는지는 아래 정책이 정한다
revoke insert, update, delete on all tables in schema public from anon, authenticated;

grant update (name, avatar_url, bio) on public.profiles to authenticated; -- role은 직접 못 바꾼다
grant update (studio_name, main_shoot_type, website, business_type) on public.client_profiles to authenticated;
grant update (is_available, main_shoot_type, work_types, style_tags, career_years, photo_price, reel_price, portfolio_url, business_type)
  on public.editor_profiles to authenticated;
grant insert, update (image_url), delete on public.sample_edits to authenticated;
grant insert on public.ai_estimates to authenticated;
grant insert, delete on public.bookmarks to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------- 사람 ----------
-- profiles: 이름·사진·소개는 공개 프로필에 보인다
create policy "profiles: 누구나 읽기" on public.profiles
  for select to anon, authenticated using (true);
create policy "profiles: 본인만 수정" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "client_profiles: 누구나 읽기" on public.client_profiles
  for select to anon, authenticated using (true);
create policy "client_profiles: 본인만 수정" on public.client_profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "editor_profiles: 누구나 읽기" on public.editor_profiles
  for select to anon, authenticated using (true);
create policy "editor_profiles: 본인만 수정" on public.editor_profiles
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 표준 원본은 읽기만. 넣고 고치는 건 관리자(시드)만
create policy "sample_photos: 누구나 읽기" on public.sample_photos
  for select to anon, authenticated using (true);

-- 보정본: 누구나 비교해 보고, 편집자 본인만 올리고 고치고 지운다
create policy "sample_edits: 누구나 읽기" on public.sample_edits
  for select to anon, authenticated using (true);
create policy "sample_edits: 편집자 본인만 등록" on public.sample_edits
  for insert to authenticated
  with check (editor_id = (select auth.uid()) and (select public.my_role()) = 'editor');
create policy "sample_edits: 본인만 수정" on public.sample_edits
  for update to authenticated
  using (editor_id = (select auth.uid())) with check (editor_id = (select auth.uid()));
create policy "sample_edits: 본인만 삭제" on public.sample_edits
  for delete to authenticated
  using (editor_id = (select auth.uid()));

-- ---------- 모집 ----------
-- 프로젝트: 숨김이 아니면 누구나 본다. 작가 본인은 숨긴 것도 본다. 등록·수정·마감·취소는 함수로만
create policy "projects: 공개된 것과 내 것 읽기" on public.projects
  for select to anon, authenticated
  using (deleted_at is null or client_id = (select auth.uid()));

create policy "project_works: 프로젝트를 볼 수 있으면 읽기" on public.project_works
  for select to anon, authenticated
  using (public.is_project_visible(project_id));

-- AI 견적: 작가 본인만. 서버가 구조 검증을 통과한 응답만 넣는다
create policy "ai_estimates: 본인만 읽기" on public.ai_estimates
  for select to authenticated using (client_id = (select auth.uid()));
create policy "ai_estimates: 작가 본인만 저장" on public.ai_estimates
  for insert to authenticated
  with check (client_id = (select auth.uid()) and (select public.my_role()) = 'client' and project_id is null);

-- 지원서: 쓴 편집자와 그 프로젝트의 작가만 본다. 다른 편집자는 못 본다 (규칙 6)
create policy "applications: 본인 지원서 또는 내 프로젝트 지원서 읽기" on public.applications
  for select to authenticated
  using (
    editor_id = (select auth.uid())
    or exists (select 1 from public.projects p where p.id = project_id and p.client_id = (select auth.uid()))
  );

create policy "bookmarks: 본인 것만 읽기" on public.bookmarks
  for select to authenticated using (user_id = (select auth.uid()));
create policy "bookmarks: 본인 것만 추가" on public.bookmarks
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "bookmarks: 본인 것만 삭제" on public.bookmarks
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- 거래: 당사자만 읽고, 쓰기는 함수로만 ----------
create policy "contracts: 당사자만 읽기" on public.contracts
  for select to authenticated
  using ((select auth.uid()) in (client_id, editor_id));

create policy "payments: 계약 당사자만 읽기" on public.payments
  for select to authenticated using (public.is_contract_party(contract_id));

create policy "deliveries: 계약 당사자만 읽기" on public.deliveries
  for select to authenticated using (public.is_contract_party(contract_id));

create policy "payouts: 받는 편집자만 읽기" on public.payouts
  for select to authenticated using (editor_id = (select auth.uid()));

-- 리뷰는 공개 프로필에 보인다. 작성은 함수로만 (완료된 거래, 한 번, 수정 불가)
create policy "reviews: 누구나 읽기" on public.reviews
  for select to anon, authenticated using (true);

-- ---------- 공통 ----------
create policy "notifications: 본인 것만 읽기" on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications: 본인 것만 읽음 처리" on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- 함수 실행 권한 ----------
-- 정책 도우미는 로그인 여부와 상관없이 쓰이고, 트리거 함수는 직접 부를 일이 없다
revoke execute on function public.handle_new_user() from public, anon, authenticated;
