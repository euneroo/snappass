-- 원본이 늦게 오면 납기를 다시 센다 (규칙 19-3, 2026-12-15 사용자 결정)
-- 납기 = 결제일과 원본 링크를 처음 받은 날 중 늦은 날 + 작업일. 원본이 오기 전에는 세지 않는다.
-- 20261215000100_originals.sql 다음에 실행한다.

comment on column public.contracts.originals_shared_at is '작가가 원본 링크를 처음 보낸 시각. 링크를 바꿔도 그대로 둔다. 납기는 결제일과 이 시각 중 늦은 날부터 센다';

-- 원본 링크 보내기: 받은 시각은 처음 한 번만
create or replace function public.share_originals(p_contract_id uuid, p_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public._uid();
  c public.contracts;
  v_status public.project_status;
  v_first boolean;
begin
  select * into c from public.contracts where id = p_contract_id;
  if c.id is null or c.client_id <> v_uid or c.status <> 'signed' then
    raise exception '내 계약에만 원본 링크를 보낼 수 있어요';
  end if;
  select status into v_status from public.projects where id = c.project_id for update;
  if v_status not in ('working', 'reviewing') then
    raise exception '결제가 끝난 뒤에 원본 링크를 보낼 수 있어요';
  end if;
  if coalesce(p_url, '') !~* '^https?://\S+$' then
    raise exception '드라이브 링크를 https:// 로 시작하는 주소로 넣어 주세요';
  end if;

  v_first := c.originals_url is null;
  -- 받은 시각은 처음 보낼 때만 적는다. 납기를 이 날부터 다시 세므로 링크를 바꿔도 늘어나지 않는다 (규칙 19-3)
  update public.contracts
    set originals_url = trim(p_url), originals_shared_at = coalesce(originals_shared_at, now())
    where id = c.id;

  perform public._notify(c.editor_id, 'originals_shared',
    format(case when v_first then '「%s」 원본 사진 링크가 도착했어요. 납기는 오늘부터 %s일이에요' else '「%s」 원본 사진 링크가 바뀌었어요' end,
      c.snapshot -> 'project' ->> 'title', c.work_days),
    format('/deals/%s', c.id));
end;
$$;

-- 계약서 납기 조항 (새 계약부터. 이미 만든 계약서 사본은 바꾸지 않는다)
create or replace function public._create_contract(p_application_id uuid)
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
        format('납기는 결제가 끝난 날부터 %s일입니다. 원본 사진 링크가 그보다 늦게 오면 링크를 처음 받은 날부터 %s일로 다시 셉니다.', v_days, v_days),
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
