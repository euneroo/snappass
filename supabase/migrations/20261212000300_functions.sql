-- 스냅패스 서버 함수: 상태 규칙표 5장 "한 번에 처리할 묶음"을 함수 하나씩으로 만든다
-- 근거: 상태 규칙표 v0.8 (2~6장), ERD.md v0.5, PRD 9장(원천징수 0원)
-- 모든 함수는 하나라도 실패하면 전부 되돌린다(함수 하나 = 트랜잭션 하나).
-- 브라우저가 보낸 금액·상태를 믿지 않고, 함수 안에서 다시 확인한다.
-- 오류 문구는 화면에 그대로 보여 줄 수 있게 짧은 한국어로 쓴다.

-- =====================================================================
-- 내부 도우미 (앱에서 직접 부르지 않는다)
-- =====================================================================

-- 로그인한 사용자 id. 없으면 거부
create function public._uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v uuid := auth.uid();
begin
  if v is null then
    raise exception '로그인이 필요해요';
  end if;
  return v;
end;
$$;

-- 알림 한 건 저장
create function public._notify(p_user_id uuid, p_type text, p_message text, p_link text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, message, link)
  values (p_user_id, p_type, p_message, p_link);
$$;

-- 표준 작업일: 작업마다 올림(수량 ÷ 하루 처리량)을 더하고 최소 1일 (규칙표 "등록·난이도·작업일", 숫자는 [가정])
create function public.calc_standard_days(p_works jsonb, p_difficulty public.difficulty)
returns int
language plpgsql
immutable
set search_path = ''
as $$
declare
  w jsonb;
  per_day numeric;
  total int := 0;
begin
  for w in select * from jsonb_array_elements(p_works) loop
    per_day := case w ->> 'work_type'
      when 'color' then case when p_difficulty = 'hard' then 150 else 300 end
      when 'retouch' then case when p_difficulty = 'hard' then 15 else 30 end
      when 'background' then case when p_difficulty = 'hard' then 20 else 40 end
      when 'reels' then case when p_difficulty = 'hard' then 0.5 else 1 end
    end;
    if per_day is null then
      raise exception '알 수 없는 작업이에요: %', w ->> 'work_type';
    end if;
    total := total + ceil((w ->> 'quantity')::numeric / per_day)::int;
  end loop;
  return greatest(total, 1);
end;
$$;

-- 맡길 작업 목록 확인: 1개 이상, 종류 중복 없음, 수량 1 이상
create function public._check_works(p_works jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_works is null or jsonb_typeof(p_works) <> 'array' or jsonb_array_length(p_works) = 0 then
    raise exception '맡길 작업을 하나 이상 골라 주세요';
  end if;
  if (select count(distinct w ->> 'work_type') from jsonb_array_elements(p_works) w) <> jsonb_array_length(p_works) then
    raise exception '같은 작업을 두 번 고를 수 없어요';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_works) w
    where coalesce((w ->> 'quantity')::int, 0) < 1
  ) then
    raise exception '수량은 1 이상이어야 해요';
  end if;
end;
$$;

-- 계약서 만들기: 당시 정보의 사본(snapshot)을 함께 저장한다 (규칙 14)
create function public._create_contract(p_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.applications;
  p public.projects;
  cp record;
  ep record;
  v_works jsonb;
  v_amount int;
  v_days int;
  v_id uuid;
begin
  select * into a from public.applications where id = p_application_id;
  select * into p from public.projects where id = a.project_id;
  select pr.id, pr.name, c.studio_name, c.business_type
    into cp from public.profiles pr left join public.client_profiles c on c.user_id = pr.id
    where pr.id = p.client_id;
  select pr.id, pr.name, e.business_type
    into ep from public.profiles pr left join public.editor_profiles e on e.user_id = pr.id
    where pr.id = a.editor_id;
  select coalesce(jsonb_agg(jsonb_build_object('work_type', work_type, 'quantity', quantity) order by work_type), '[]')
    into v_works from public.project_works where project_id = p.id;

  v_amount := coalesce(a.offered_amount, a.proposed_amount);
  v_days := coalesce(a.offered_days, a.proposed_days);

  insert into public.contracts (
    project_id, application_id, client_id, editor_id, amount, work_days, revision_limit, allow_portfolio, snapshot
  ) values (
    p.id, a.id, p.client_id, a.editor_id, v_amount, v_days, p.revision_limit, p.allow_portfolio,
    jsonb_build_object(
      'version', 1,
      'project', jsonb_build_object(
        'id', p.id, 'title', p.title, 'shoot_type', p.shoot_type, 'difficulty', p.difficulty, 'works', v_works
      ),
      'terms', jsonb_build_object(
        'amount', v_amount, 'work_days', v_days, 'revision_limit', p.revision_limit,
        'allow_portfolio', p.allow_portfolio, 'fee_rate', 0.10
      ),
      'client', jsonb_build_object(
        'id', cp.id, 'name', cp.name, 'studio_name', cp.studio_name, 'business_type', coalesce(cp.business_type, 'none')
      ),
      'editor', jsonb_build_object(
        'id', ep.id, 'name', ep.name, 'business_type', coalesce(ep.business_type, 'none')
      ),
      'clauses', jsonb_build_array(
        format('납기는 결제가 끝난 날부터 %s일입니다.', v_days),
        format('작가는 수정을 %s회까지 요청할 수 있습니다.', p.revision_limit),
        '보정 결과물의 저작권은 작가에게 있습니다.',
        case when p.allow_portfolio
          then '편집자는 결과물을 자기 포트폴리오에 쓸 수 있습니다.'
          else '편집자는 결과물을 포트폴리오를 포함해 어디에도 쓸 수 없습니다.' end,
        '사진 속 인물의 초상권은 본인에게 있습니다. 편집자는 받은 원본과 결과물을 이 작업 밖에서 쓰거나 남에게 넘기지 않습니다.',
        '편집자는 작업이 끝나면 받은 원본을 지웁니다.',
        '스냅패스 수수료 10%는 편집자 정산 금액에서 뺍니다.'
      )
    )
  )
  returning id into v_id;
  return v_id;
end;
$$;

-- 모집 마감: 프로젝트 마감 + 남은 지원 거절 + 알림 (직접 마감과 예약 작업이 같이 쓴다)
create function public._close_project(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_title text;
begin
  update public.projects set status = 'closed'
    where id = p_project_id and status = 'recruiting'
    returning title into v_title;
  if not found then
    return;
  end if;
  for r in
    update public.applications set status = 'rejected', reject_reason = 'closed', updated_at = now()
    where project_id = p_project_id and status = 'pending'
    returning editor_id
  loop
    perform public._notify(r.editor_id, 'project_closed',
      format('「%s」 모집이 마감됐어요', v_title), '/me/applications');
  end loop;
end;
$$;

-- 편집자 쪽에서 거래가 깨질 때: 바뀐 조건 거부, 서명 전 편집자 취소 (규칙 13, 13-1, 15-1)
-- 지원 거절(편집자 거부) + 계약 있으면 취소 + 프로젝트 모집 중 + 마감일 지났으면 오늘부터 3일 뒤로 연장
create function public._editor_withdraw(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.applications;
  p public.projects;
  r record;
begin
  select * into a from public.applications where id = p_application_id;
  update public.applications set status = 'rejected', reject_reason = 'editor_declined', updated_at = now()
    where id = a.id;
  update public.contracts set status = 'cancelled', cancelled_at = now(), cancelled_by = a.editor_id
    where application_id = a.id and status = 'signing';
  update public.projects set
      status = 'recruiting',
      recruit_end_at = case when recruit_end_at <= now() then now() + interval '3 days' else recruit_end_at end
    where id = a.project_id
    returning * into p;

  perform public._notify(p.client_id, 'deal_withdrawn',
    format('「%s」 편집자가 거래를 이어가지 않기로 했어요. 다시 모집 중이에요', p.title),
    format('/me/projects/%s/applications', p.id));
  -- 재모집 알림: 다른 지원자 수락으로 거절된 편집자는 다시 지원할 수 있다 (규칙 4)
  for r in
    select editor_id from public.applications
    where project_id = p.id and status = 'rejected' and reject_reason = 'other_accepted'
  loop
    perform public._notify(r.editor_id, 'project_reopened',
      format('「%s」를 다시 모집해요. 다시 지원할 수 있어요', p.title), format('/projects/%s', p.id));
  end loop;
end;
$$;

-- =====================================================================
-- 가입과 프로필
-- =====================================================================

-- 역할 선택: 한 번만. 역할별 프로필 행도 함께 만든다
create function public.set_my_role(p_role public.user_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  v_profile public.profiles;
begin
  select * into v_profile from public.profiles where id = v_uid for update;
  if not found then
    raise exception '프로필을 찾을 수 없어요';
  end if;
  if v_profile.role is not null then
    raise exception '역할은 한 번 정하면 바꿀 수 없어요';
  end if;

  update public.profiles set role = p_role where id = v_uid;
  if p_role = 'client' then
    insert into public.client_profiles (user_id, studio_name) values (v_uid, v_profile.name);
  else
    insert into public.editor_profiles (user_id) values (v_uid);
  end if;
end;
$$;

-- =====================================================================
-- 프로젝트
-- =====================================================================

-- 프로젝트 등록: 프로젝트 + 작업들 + 표준 작업일 + AI 견적 연결
-- p 예: {"title","description","shoot_type","difficulty","budget","work_days","revision_limit",
--        "allow_portfolio","recruit_start_at"(선택),"recruit_end_at","works":[{"work_type","quantity"}],"ai_estimate_id"(선택)}
create function public.create_project(p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  v_id uuid;
  v_difficulty public.difficulty := coalesce((p ->> 'difficulty')::public.difficulty, 'normal');
  v_start timestamptz := coalesce((p ->> 'recruit_start_at')::timestamptz, now());
begin
  if public.my_role() is distinct from 'client' then
    raise exception '작가만 프로젝트를 등록할 수 있어요';
  end if;
  perform public._check_works(p -> 'works');
  if (p ->> 'recruit_end_at')::timestamptz <= greatest(v_start, now()) then
    raise exception '모집 마감일은 시작일과 오늘보다 뒤여야 해요';
  end if;

  insert into public.projects (
    client_id, title, description, shoot_type, difficulty, budget, standard_days, work_days,
    revision_limit, allow_portfolio, recruit_start_at, recruit_end_at
  ) values (
    v_uid, trim(p ->> 'title'), trim(p ->> 'description'), (p ->> 'shoot_type')::public.shoot_type, v_difficulty,
    (p ->> 'budget')::int, public.calc_standard_days(p -> 'works', v_difficulty), (p ->> 'work_days')::int,
    coalesce((p ->> 'revision_limit')::int, 2), coalesce((p ->> 'allow_portfolio')::boolean, false),
    v_start, (p ->> 'recruit_end_at')::timestamptz
  )
  returning id into v_id;

  insert into public.project_works (project_id, work_type, quantity)
  select v_id, (w ->> 'work_type')::public.work_type, (w ->> 'quantity')::int
  from jsonb_array_elements(p -> 'works') w;

  if p ? 'ai_estimate_id' and nullif(p ->> 'ai_estimate_id', '') is not null then
    update public.ai_estimates set project_id = v_id
      where id = (p ->> 'ai_estimate_id')::uuid and client_id = v_uid and project_id is null;
  end if;

  return v_id;
end;
$$;

-- 프로젝트 수정 (규칙 7, 7-1)
-- 지원이 한 번도 없으면 모든 칸을 고칠 수 있다.
-- 지원이 한 번이라도 들어왔으면 제목·설명만(고치면 edited_at 기록), 마감일은 검토 중인 지원이 없을 때만.
create function public.update_project(p_project_id uuid, p jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  v_project public.projects;
  v_has_applications boolean;
  v_has_pending boolean;
  v_key text;
  v_difficulty public.difficulty;
begin
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.client_id <> v_uid or v_project.deleted_at is not null then
    raise exception '내 프로젝트만 고칠 수 있어요';
  end if;
  if v_project.status <> 'recruiting' then
    raise exception '모집 중인 프로젝트만 고칠 수 있어요';
  end if;

  v_has_applications := exists (select 1 from public.applications where project_id = p_project_id);
  v_has_pending := exists (select 1 from public.applications where project_id = p_project_id and status = 'pending');

  if p ? 'recruit_end_at' and (p ->> 'recruit_end_at')::timestamptz is distinct from v_project.recruit_end_at then
    if v_has_pending then
      raise exception '검토 중인 지원이 있으면 마감일을 바꿀 수 없어요';
    end if;
    if (p ->> 'recruit_end_at')::timestamptz <= greatest(v_project.recruit_start_at, now()) then
      raise exception '모집 마감일은 시작일과 오늘보다 뒤여야 해요';
    end if;
  end if;

  if v_has_applications then
    for v_key in select jsonb_object_keys(p) loop
      if v_key not in ('title', 'description', 'recruit_end_at') then
        raise exception '지원이 들어온 뒤에는 제목과 설명만 고칠 수 있어요. 조건을 바꾸려면 취소하고 새로 등록해 주세요';
      end if;
    end loop;
    update public.projects set
        title = coalesce(trim(p ->> 'title'), title),
        description = coalesce(trim(p ->> 'description'), description),
        recruit_end_at = coalesce((p ->> 'recruit_end_at')::timestamptz, recruit_end_at),
        edited_at = case
          when coalesce(trim(p ->> 'title'), title) <> title
            or coalesce(trim(p ->> 'description'), description) <> description
          then now() else edited_at end
      where id = p_project_id;
    return;
  end if;

  v_difficulty := coalesce((p ->> 'difficulty')::public.difficulty, v_project.difficulty);
  if p ? 'works' then
    perform public._check_works(p -> 'works');
    delete from public.project_works where project_id = p_project_id;
    insert into public.project_works (project_id, work_type, quantity)
    select p_project_id, (w ->> 'work_type')::public.work_type, (w ->> 'quantity')::int
    from jsonb_array_elements(p -> 'works') w;
  end if;

  update public.projects set
      title = coalesce(trim(p ->> 'title'), title),
      description = coalesce(trim(p ->> 'description'), description),
      shoot_type = coalesce((p ->> 'shoot_type')::public.shoot_type, shoot_type),
      difficulty = v_difficulty,
      budget = coalesce((p ->> 'budget')::int, budget),
      work_days = coalesce((p ->> 'work_days')::int, work_days),
      revision_limit = coalesce((p ->> 'revision_limit')::int, revision_limit),
      allow_portfolio = coalesce((p ->> 'allow_portfolio')::boolean, allow_portfolio),
      recruit_end_at = coalesce((p ->> 'recruit_end_at')::timestamptz, recruit_end_at),
      standard_days = public.calc_standard_days(
        (select jsonb_agg(jsonb_build_object('work_type', work_type, 'quantity', quantity))
           from public.project_works where project_id = p_project_id),
        v_difficulty)
    where id = p_project_id;
end;
$$;

-- 삭제(숨김): 지원이 한 건도 없었을 때만 (규칙 8)
create function public.delete_project(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  v_project public.projects;
begin
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.client_id <> v_uid or v_project.deleted_at is not null then
    raise exception '내 프로젝트만 지울 수 있어요';
  end if;
  if exists (select 1 from public.applications where project_id = p_project_id) then
    raise exception '지원이 들어온 프로젝트는 지울 수 없어요. 대신 취소해 주세요';
  end if;
  if v_project.status not in ('recruiting', 'closed') then
    raise exception '지금은 지울 수 없어요';
  end if;
  update public.projects set deleted_at = now() where id = p_project_id;
end;
$$;

-- 모집 중 취소: 지원이 있었던 프로젝트 (규칙 8). 남은 지원은 프로젝트 취소로 거절
create function public.cancel_project(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  v_project public.projects;
  r record;
begin
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.client_id <> v_uid or v_project.deleted_at is not null then
    raise exception '내 프로젝트만 취소할 수 있어요';
  end if;
  if v_project.status <> 'recruiting' then
    raise exception '모집 중인 프로젝트만 여기서 취소할 수 있어요';
  end if;

  update public.projects set status = 'cancelled' where id = p_project_id;
  for r in
    update public.applications set status = 'rejected', reject_reason = 'project_cancelled', updated_at = now()
    where project_id = p_project_id and status = 'pending'
    returning editor_id
  loop
    perform public._notify(r.editor_id, 'project_cancelled',
      format('「%s」 프로젝트가 취소됐어요', v_project.title), '/me/applications');
  end loop;
end;
$$;

-- 직접 모집 마감
create function public.close_project(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  v_project public.projects;
begin
  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.client_id <> v_uid or v_project.deleted_at is not null then
    raise exception '내 프로젝트만 마감할 수 있어요';
  end if;
  if v_project.status <> 'recruiting' then
    raise exception '모집 중인 프로젝트만 마감할 수 있어요';
  end if;
  perform public._close_project(p_project_id);
end;
$$;

-- 마감일이 지난 프로젝트를 마감한다 (예약 작업이 부른다)
create function public.close_expired_projects()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n int := 0;
begin
  for r in
    select id from public.projects
    where status = 'recruiting' and deleted_at is null and recruit_end_at <= now()
    for update skip locked
  loop
    perform public._close_project(r.id);
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- =====================================================================
-- 지원
-- =====================================================================

-- 지원자 수 (편집자는 남의 지원서를 못 보므로 숫자만 돌려준다)
create function public.application_count(p_project_id uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int from public.applications a
  join public.projects p on p.id = a.project_id
  where a.project_id = p_project_id and p.deleted_at is null;
$$;

-- 지원하기 / 재지원 (규칙 1, 1-1, 4, 5, 9)
create function public.apply_to_project(
  p_project_id uuid,
  p_message text,
  p_amount int,
  p_amount_reason text default null,
  p_days int default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  v_project public.projects;
  v_existing public.applications;
  v_id uuid;
begin
  if public.my_role() is distinct from 'editor' then
    raise exception '편집자만 지원할 수 있어요';
  end if;
  if not coalesce((select is_available from public.editor_profiles where user_id = v_uid), false) then
    raise exception '작업 가능을 켜야 지원할 수 있어요. 내 프로필에서 바꿔 주세요';
  end if;

  select * into v_project from public.projects where id = p_project_id for update;
  if not found or v_project.deleted_at is not null then
    raise exception '프로젝트를 찾을 수 없어요';
  end if;
  if v_project.status <> 'recruiting' or v_project.recruit_end_at <= now() then
    raise exception '모집이 끝난 프로젝트예요';
  end if;
  if v_project.recruit_start_at > now() then
    raise exception '모집 시작일에 열립니다';
  end if;
  if coalesce(trim(p_message), '') = '' then
    raise exception '지원 메시지를 적어 주세요';
  end if;
  if p_amount is null or p_amount < v_project.budget then
    raise exception '희망 금액은 공개 예산(% 원) 이상이어야 해요', v_project.budget;
  end if;
  if p_amount > v_project.budget and coalesce(trim(p_amount_reason), '') = '' then
    raise exception '예산보다 높게 적었다면 이유를 적어 주세요';
  end if;

  select * into v_existing from public.applications
    where project_id = p_project_id and editor_id = v_uid for update;

  if found then
    if v_existing.status = 'rejected' and v_existing.reject_reason = 'other_accepted' then
      -- 재지원: 같은 행을 고쳐 검토 중으로 되돌리고 제시 조건을 비운다
      update public.applications set
          message = trim(p_message), proposed_amount = p_amount, amount_reason = nullif(trim(p_amount_reason), ''),
          proposed_days = coalesce(p_days, v_project.work_days),
          status = 'pending', reject_reason = null, offered_amount = null, offered_days = null, updated_at = now()
        where id = v_existing.id;
      v_id := v_existing.id;
    else
      raise exception '이미 지원한 프로젝트예요';
    end if;
  else
    insert into public.applications (project_id, editor_id, message, proposed_amount, amount_reason, proposed_days)
    values (p_project_id, v_uid, trim(p_message), p_amount, nullif(trim(p_amount_reason), ''),
            coalesce(p_days, v_project.work_days))
    returning id into v_id;
  end if;

  perform public._notify(v_project.client_id, 'new_application',
    format('「%s」에 새 지원이 왔어요', v_project.title),
    format('/me/projects/%s/applications', p_project_id));
  return v_id;
end;
$$;

-- 직접 거절
create function public.reject_application(p_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  a public.applications;
  v_project public.projects;
begin
  select * into a from public.applications where id = p_application_id for update;
  select * into v_project from public.projects where id = a.project_id for update;
  if a.id is null or v_project.client_id <> v_uid then
    raise exception '내 프로젝트의 지원서만 거절할 수 있어요';
  end if;
  if a.status <> 'pending' then
    raise exception '검토 중인 지원서만 거절할 수 있어요';
  end if;

  update public.applications set status = 'rejected', reject_reason = 'direct', updated_at = now()
    where id = a.id;
  perform public._notify(a.editor_id, 'application_rejected',
    format('「%s」 지원이 거절됐어요', v_project.title), '/me/applications');
end;
$$;

-- 지원자 수락 (규칙 10~13)
-- 수락 + 나머지 거절 + 프로젝트 계약 대기 + (조건 그대로면) 계약서 생성 + 알림
-- 돌려주는 값: 만들어진 계약 id. 조건을 바꿔 수락했으면 null (편집자 동의를 기다린다)
create function public.accept_application(p_application_id uuid, p_amount int, p_days int)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  a public.applications;
  v_project public.projects;
  v_contract_id uuid;
  r record;
begin
  select * into a from public.applications where id = p_application_id;
  select * into v_project from public.projects where id = a.project_id for update;
  if a.id is null or v_project.client_id <> v_uid or v_project.deleted_at is not null then
    raise exception '내 프로젝트의 지원서만 수락할 수 있어요';
  end if;
  select * into a from public.applications where id = p_application_id for update;
  if v_project.status <> 'recruiting' then
    raise exception '모집 중인 프로젝트에서만 수락할 수 있어요';
  end if;
  if a.status <> 'pending' then
    raise exception '검토 중인 지원서만 수락할 수 있어요';
  end if;
  if p_amount is null or p_amount < v_project.budget then
    raise exception '합의 금액은 공개 예산(% 원)보다 낮출 수 없어요', v_project.budget;
  end if;
  if p_days is null or p_days < 1 then
    raise exception '작업일은 1일 이상이어야 해요';
  end if;

  update public.applications set status = 'accepted', offered_amount = p_amount, offered_days = p_days, updated_at = now()
    where id = a.id;

  for r in
    update public.applications set status = 'rejected', reject_reason = 'other_accepted', updated_at = now()
    where project_id = v_project.id and status = 'pending' and id <> a.id
    returning editor_id
  loop
    perform public._notify(r.editor_id, 'application_rejected',
      format('「%s」는 다른 지원자와 진행하게 됐어요', v_project.title), '/me/applications');
  end loop;

  update public.projects set status = 'contracting' where id = v_project.id;

  -- "그대로"인지는 서버가 판단한다: 제시 금액 = 희망 금액, 제시 작업일 = 제안 작업일
  if p_amount = a.proposed_amount and p_days = a.proposed_days then
    v_contract_id := public._create_contract(a.id);
    perform public._notify(a.editor_id, 'application_accepted',
      format('「%s」 지원이 수락됐어요. 계약서에 서명해 주세요', v_project.title),
      format('/deals/%s', v_contract_id));
  else
    perform public._notify(a.editor_id, 'offer_changed',
      format('「%s」 지원이 수락됐어요. 바뀐 조건을 확인해 주세요', v_project.title), '/me/applications');
  end if;
  return v_contract_id;
end;
$$;

-- 바뀐 조건에 편집자가 동의 / 거부 (규칙 13)
-- 동의하면 계약서 id, 거부하면 null을 돌려준다
create function public.respond_to_offer(p_application_id uuid, p_agree boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  a public.applications;
  v_project public.projects;
  v_contract_id uuid;
begin
  select * into a from public.applications where id = p_application_id;
  if a.id is null or a.editor_id <> v_uid then
    raise exception '내 지원서만 응답할 수 있어요';
  end if;
  select * into v_project from public.projects where id = a.project_id for update;
  select * into a from public.applications where id = p_application_id for update;
  if a.status <> 'accepted' or v_project.status <> 'contracting'
     or exists (select 1 from public.contracts where application_id = a.id and status <> 'cancelled') then
    raise exception '응답할 조건 변경이 없어요';
  end if;

  if p_agree then
    v_contract_id := public._create_contract(a.id);
    perform public._notify(v_project.client_id, 'offer_agreed',
      format('「%s」 편집자가 바뀐 조건에 동의했어요. 계약서에 서명해 주세요', v_project.title),
      format('/deals/%s', v_contract_id));
    return v_contract_id;
  end if;

  perform public._editor_withdraw(a.id);
  return null;
end;
$$;

-- =====================================================================
-- 계약
-- =====================================================================

-- 서명 (규칙 15: 순서 상관없음, 둘 다 서명하면 체결)
create function public.sign_contract(p_contract_id uuid)
returns public.contract_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  c public.contracts;
  v_title text;
begin
  select * into c from public.contracts where id = p_contract_id for update;
  if c.id is null or v_uid not in (c.client_id, c.editor_id) then
    raise exception '거래 당사자만 서명할 수 있어요';
  end if;
  if c.status <> 'signing' then
    raise exception '서명할 수 있는 계약이 아니에요';
  end if;

  update public.contracts set
      client_signed_at = case when v_uid = client_id then coalesce(client_signed_at, now()) else client_signed_at end,
      editor_signed_at = case when v_uid = editor_id then coalesce(editor_signed_at, now()) else editor_signed_at end
    where id = c.id
    returning * into c;

  if c.client_signed_at is not null and c.editor_signed_at is not null then
    update public.contracts set status = 'signed' where id = c.id returning * into c;
    select snapshot -> 'project' ->> 'title' into v_title from public.contracts where id = c.id;
    perform public._notify(c.client_id, 'contract_signed',
      format('「%s」 계약이 체결됐어요. 결제를 진행해 주세요', v_title), format('/deals/%s', c.id));
    perform public._notify(c.editor_id, 'contract_signed',
      format('「%s」 계약이 체결됐어요. 결제가 끝나면 작업을 시작해요', v_title), format('/deals/%s', c.id));
  end if;
  return c.status;
end;
$$;

-- 양측 서명 전 취소 (규칙 15-1, 15-2). 계약서가 아직 없는 단계(바뀐 조건 응답 전)도 같다
-- 편집자가 취소하면 재모집, 작가가 취소하면 프로젝트 취소
create function public.cancel_deal(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  v_project public.projects;
  a public.applications;
  c public.contracts;
begin
  select * into v_project from public.projects where id = p_project_id for update;
  select * into a from public.applications where project_id = p_project_id and status = 'accepted' for update;
  if v_project.id is null or v_project.status <> 'contracting' or a.id is null then
    raise exception '취소할 수 있는 거래가 없어요';
  end if;
  if v_uid not in (v_project.client_id, a.editor_id) then
    raise exception '거래 당사자만 취소할 수 있어요';
  end if;

  select * into c from public.contracts where application_id = a.id and status <> 'cancelled' for update;
  if c.id is not null and c.status <> 'signing' then
    raise exception '양측이 서명한 뒤에는 취소할 수 없어요';
  end if;

  if v_uid = a.editor_id then
    perform public._editor_withdraw(a.id);
    return;
  end if;

  update public.applications set status = 'rejected', reject_reason = 'project_cancelled', updated_at = now()
    where id = a.id;
  update public.contracts set status = 'cancelled', cancelled_at = now(), cancelled_by = v_uid
    where id = c.id;
  update public.projects set status = 'cancelled' where id = v_project.id;
  perform public._notify(a.editor_id, 'deal_cancelled',
    format('작가가 「%s」 거래를 취소했어요', v_project.title), '/me/applications');
end;
$$;

-- =====================================================================
-- 결제 (규칙 16~18)
-- =====================================================================

-- 결제 시작: 남은 대기 결제를 실패로 + 새 주문번호로 대기 결제 생성
-- 금액은 브라우저가 아니라 계약서에서 가져온다
create function public.start_payment(p_contract_id uuid)
returns table (order_id text, amount int, order_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  c public.contracts;
  v_order_id text;
begin
  select * into c from public.contracts where id = p_contract_id for update;
  if c.id is null or c.client_id <> v_uid then
    raise exception '내 계약만 결제할 수 있어요';
  end if;
  if c.status <> 'signed' then
    raise exception '양측 서명이 끝나야 결제할 수 있어요';
  end if;
  if exists (select 1 from public.payments p where p.contract_id = c.id and p.status = 'paid') then
    raise exception '이미 결제가 끝난 계약이에요';
  end if;

  update public.payments p set status = 'failed' where p.contract_id = c.id and p.status = 'ready';

  v_order_id := 'SP' || replace(gen_random_uuid()::text, '-', '');
  insert into public.payments (contract_id, order_id, amount) values (c.id, v_order_id, c.amount);

  return query select v_order_id, c.amount, left(c.snapshot -> 'project' ->> 'title', 100);
end;
$$;

-- 결제 승인 저장: 서버가 토스 승인을 받은 뒤 service_role로만 부른다
-- 결제 완료 저장 + 프로젝트 작업 중. 같은 결제 키로 다시 불리면 그대로 성공(재시도 안전)
create function public.confirm_payment(p_order_id text, p_payment_key text, p_amount int, p_method text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  pay public.payments;
  c public.contracts;
begin
  select * into pay from public.payments where order_id = p_order_id for update;
  if pay.id is null then
    raise exception '주문을 찾을 수 없어요';
  end if;
  if pay.status = 'paid' and pay.payment_key = p_payment_key then
    return pay.contract_id;
  end if;
  if pay.status <> 'ready' then
    raise exception '대기 중인 결제가 아니에요';
  end if;

  select * into c from public.contracts where id = pay.contract_id for update;
  if p_amount is distinct from pay.amount or p_amount is distinct from c.amount then
    raise exception '결제 금액이 계약 금액과 달라요';
  end if;
  if c.status <> 'signed' then
    raise exception '체결된 계약이 아니에요';
  end if;

  update public.payments set status = 'paid', payment_key = p_payment_key, method = p_method, paid_at = now()
    where id = pay.id;
  update public.projects set status = 'working' where id = c.project_id and status = 'contracting';

  perform public._notify(c.editor_id, 'payment_paid',
    format('「%s」 결제가 끝났어요. 작업을 시작해 주세요', c.snapshot -> 'project' ->> 'title'),
    format('/deals/%s', c.id));
  return c.id;
end;
$$;

-- 결제 실패 기록 (결제창 실패 화면에서 부른다)
create function public.fail_payment(p_order_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
begin
  update public.payments p set status = 'failed'
    from public.contracts c
    where p.order_id = p_order_id and p.status = 'ready' and c.id = p.contract_id and c.client_id = v_uid;
end;
$$;

-- =====================================================================
-- 납품과 완료 (규칙 19~23)
-- =====================================================================

-- 납품: 드라이브 링크 기록 + 프로젝트 검토 중
create function public.submit_delivery(p_contract_id uuid, p_file_url text, p_message text default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  c public.contracts;
  v_status public.project_status;
  v_round int;
begin
  select * into c from public.contracts where id = p_contract_id;
  if c.id is null or c.editor_id <> v_uid or c.status <> 'signed' then
    raise exception '내 계약에만 납품할 수 있어요';
  end if;
  select status into v_status from public.projects where id = c.project_id for update;
  if v_status <> 'working' then
    raise exception '작업 중일 때만 납품할 수 있어요';
  end if;
  if coalesce(p_file_url, '') !~* '^https?://' then
    raise exception '드라이브 링크를 https:// 로 시작하는 주소로 넣어 주세요';
  end if;

  select coalesce(max(round), 0) + 1 into v_round from public.deliveries where contract_id = c.id;
  insert into public.deliveries (contract_id, round, file_url, message)
    values (c.id, v_round, trim(p_file_url), nullif(trim(p_message), ''));
  update public.projects set status = 'reviewing' where id = c.project_id;

  perform public._notify(c.client_id, 'delivered',
    format('「%s」 %s차 결과물이 도착했어요', c.snapshot -> 'project' ->> 'title', v_round),
    format('/deals/%s', c.id));
  return v_round;
end;
$$;

-- 수정 요청: 횟수 안에서만 + 프로젝트 작업 중으로
create function public.request_revision(p_contract_id uuid, p_request text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  c public.contracts;
  v_status public.project_status;
  v_used int;
  v_delivery_id uuid;
begin
  select * into c from public.contracts where id = p_contract_id;
  if c.id is null or c.client_id <> v_uid then
    raise exception '내 계약에만 수정을 요청할 수 있어요';
  end if;
  select status into v_status from public.projects where id = c.project_id for update;
  if v_status <> 'reviewing' then
    raise exception '검토 중일 때만 수정을 요청할 수 있어요';
  end if;
  if coalesce(trim(p_request), '') = '' then
    raise exception '수정할 내용을 적어 주세요';
  end if;
  select count(*) into v_used from public.deliveries where contract_id = c.id and revision_requested_at is not null;
  if v_used >= c.revision_limit then
    raise exception '수정 요청 횟수(%회)를 다 썼어요', c.revision_limit;
  end if;

  select id into v_delivery_id from public.deliveries where contract_id = c.id order by round desc limit 1;
  update public.deliveries set revision_request = trim(p_request), revision_requested_at = now()
    where id = v_delivery_id;
  update public.projects set status = 'working' where id = c.project_id;

  perform public._notify(c.editor_id, 'revision_requested',
    format('「%s」 수정 요청이 왔어요 (%s/%s회)', c.snapshot -> 'project' ->> 'title', v_used + 1, c.revision_limit),
    format('/deals/%s', c.id));
end;
$$;

-- 완료 승인: 프로젝트 완료 + 정산 생성 (수수료 10% 원 미만 버림, 원천징수 0원, 과제에서는 바로 지급 완료)
create function public.approve_completion(p_contract_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  c public.contracts;
  v_status public.project_status;
  v_fee int;
begin
  select * into c from public.contracts where id = p_contract_id;
  if c.id is null or c.client_id <> v_uid then
    raise exception '작가만 완료를 승인할 수 있어요';
  end if;
  select status into v_status from public.projects where id = c.project_id for update;
  if v_status <> 'reviewing' then
    raise exception '검토 중일 때만 승인할 수 있어요';
  end if;

  v_fee := floor(c.amount * c.fee_rate)::int;
  update public.projects set status = 'completed' where id = c.project_id;
  insert into public.payouts (
    contract_id, editor_id, gross_amount, fee_amount, net_amount, editor_business_type, status, paid_at
  ) values (
    c.id, c.editor_id, c.amount, v_fee, c.amount - v_fee,
    coalesce((c.snapshot -> 'editor' ->> 'business_type')::public.business_type, 'none'), 'paid', now()
  );

  perform public._notify(c.editor_id, 'completed',
    format('「%s」 완료 승인됐어요. 정산 %s원이 지급됐어요', c.snapshot -> 'project' ->> 'title', c.amount - v_fee),
    format('/deals/%s', c.id));
end;
$$;

-- 리뷰: 완료된 거래만, 한 사람이 한 번, 수정 불가 (규칙 24)
create function public.write_review(p_contract_id uuid, p_rating int, p_content text, p_tags text[] default '{}')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  c public.contracts;
  v_id uuid;
begin
  select * into c from public.contracts where id = p_contract_id;
  if c.id is null or v_uid not in (c.client_id, c.editor_id) then
    raise exception '거래 당사자만 리뷰를 쓸 수 있어요';
  end if;
  if (select status from public.projects where id = c.project_id) <> 'completed' then
    raise exception '완료된 거래만 리뷰를 쓸 수 있어요';
  end if;
  if exists (select 1 from public.reviews where contract_id = c.id and reviewer_id = v_uid) then
    raise exception '이미 리뷰를 썼어요';
  end if;

  insert into public.reviews (contract_id, reviewer_id, reviewee_id, rating, content, tags)
  values (c.id, v_uid, case when v_uid = c.client_id then c.editor_id else c.client_id end,
          p_rating, trim(p_content), coalesce(p_tags, '{}'))
  returning id into v_id;
  return v_id;
end;
$$;

-- 알림 모두 읽음
create function public.mark_all_notifications_read()
returns void
language sql
set search_path = ''
as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null;
$$;

-- =====================================================================
-- 실행 권한
-- =====================================================================
-- 기본으로는 누구나 함수를 부를 수 있으므로 모두 거두고 필요한 것만 연다.
revoke execute on all functions in schema public from public, anon, authenticated;

-- 정책과 화면에서 쓰는 읽기 함수
grant execute on function public.my_role() to anon, authenticated;
grant execute on function public.is_project_visible(uuid) to anon, authenticated;
grant execute on function public.is_contract_party(uuid) to authenticated;
grant execute on function public.application_count(uuid) to anon, authenticated;
grant execute on function public.calc_standard_days(jsonb, public.difficulty) to anon, authenticated;

-- 로그인한 사용자가 부르는 함수 (함수 안에서 본인·역할·상태를 다시 확인한다)
grant execute on function public.set_my_role(public.user_role) to authenticated;
grant execute on function public.create_project(jsonb) to authenticated;
grant execute on function public.update_project(uuid, jsonb) to authenticated;
grant execute on function public.delete_project(uuid) to authenticated;
grant execute on function public.cancel_project(uuid) to authenticated;
grant execute on function public.close_project(uuid) to authenticated;
grant execute on function public.apply_to_project(uuid, text, int, text, int) to authenticated;
grant execute on function public.reject_application(uuid) to authenticated;
grant execute on function public.accept_application(uuid, int, int) to authenticated;
grant execute on function public.respond_to_offer(uuid, boolean) to authenticated;
grant execute on function public.sign_contract(uuid) to authenticated;
grant execute on function public.cancel_deal(uuid) to authenticated;
grant execute on function public.start_payment(uuid) to authenticated;
grant execute on function public.fail_payment(text) to authenticated;
grant execute on function public.submit_delivery(uuid, text, text) to authenticated;
grant execute on function public.request_revision(uuid, text) to authenticated;
grant execute on function public.approve_completion(uuid) to authenticated;
grant execute on function public.write_review(uuid, int, text, text[]) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- 서버(service_role)만 부르는 함수: 결제 승인 저장, 예약 마감
grant execute on function public.confirm_payment(text, text, int, text) to service_role;
grant execute on function public.close_expired_projects() to service_role;
