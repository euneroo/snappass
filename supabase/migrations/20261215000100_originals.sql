-- 원본 사진 전달 (규칙 19-1, 19-2, 요구사항 DLV-00, 2026-12-15)
-- 결제가 끝나면 작가가 원본 드라이브 링크를 보낸다. 거래 당사자만 본다 (contracts RLS 그대로).
-- 편집자는 원본 링크가 온 뒤에 납품할 수 있다.

alter table public.contracts
  add column originals_url text,
  add column originals_shared_at timestamptz;

comment on column public.contracts.originals_url is '작가가 보낸 원본 드라이브 링크. 결제 뒤에만 넣을 수 있고, 작업 중·검토 중에 바꿀 수 있다';

-- 원본 링크 보내기·바꾸기: 작가 본인, 서명 끝난 계약, 결제 완료(작업 중 또는 검토 중)
create function public.share_originals(p_contract_id uuid, p_url text)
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
  update public.contracts set originals_url = trim(p_url), originals_shared_at = now() where id = c.id;

  perform public._notify(c.editor_id, 'originals_shared',
    format(case when v_first then '「%s」 원본 사진 링크가 도착했어요. 작업을 시작해 주세요' else '「%s」 원본 사진 링크가 바뀌었어요' end,
      c.snapshot -> 'project' ->> 'title'),
    format('/deals/%s', c.id));
end;
$$;

grant execute on function public.share_originals(uuid, text) to authenticated;

-- 납품: 원본 링크가 온 뒤에만 (나머지는 그대로)
create or replace function public.submit_delivery(p_contract_id uuid, p_file_url text, p_message text default null)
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
  if c.originals_url is null then
    raise exception '작가가 원본 링크를 보낸 뒤에 납품할 수 있어요';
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
