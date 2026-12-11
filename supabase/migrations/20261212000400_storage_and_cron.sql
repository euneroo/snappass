-- 스냅패스 파일 저장소(Storage)와 예약 작업(pg_cron)
-- 근거: ERD.md "사진 파일은 Storage에, DB에는 주소만", 상태 규칙표 2장(마감일이 지나면 예약 작업이 남은 지원을 거절)
-- 원본 전달과 납품은 드라이브 링크로 하므로 여기서 받지 않는다 (디자인.md, PRD 9장).

-- ---------- 버킷 ----------
-- samples: 표준 원본 (관리자가 올린다), sample-edits: 편집자 보정본, avatars: 프로필 사진
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('samples', 'samples', true, 10485760, array['image/jpeg', 'image/png', 'image/webp']),
  ('sample-edits', 'sample-edits', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- 공개 버킷이라 보기는 공개 주소로 된다. 올리기·바꾸기·지우기는 본인 폴더({user_id}/파일)만
create policy "보정본·프로필 사진: 본인 폴더 목록" on storage.objects
  for select to authenticated
  using (bucket_id in ('sample-edits', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "보정본: 편집자 본인 폴더에만 올리기" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'sample-edits'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.my_role()) = 'editor'
  );

create policy "프로필 사진: 본인 폴더에만 올리기" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "보정본·프로필 사진: 본인 파일만 바꾸기" on storage.objects
  for update to authenticated
  using (bucket_id in ('sample-edits', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "보정본·프로필 사진: 본인 파일만 지우기" on storage.objects
  for delete to authenticated
  using (bucket_id in ('sample-edits', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- 예약 작업: 10분마다 마감일 지난 프로젝트 마감 ----------
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'close-expired-projects',
  '*/10 * * * *',
  $$select public.close_expired_projects()$$
);
