-- 스냅패스 시드: 표준 원본 4장 (촬영 종류별 1장)
-- 실제 인물 사진은 넣지 않는다. 사진 파일은 Storage 'samples' 버킷에 올린 뒤 주소를 바꾼다 (칸반 "사진 넣기").
-- 지금 주소는 앱의 public/samples/ 자리 표시용이다.
-- 테스트 계정(작가·편집자)과 예시 프로젝트는 비밀번호가 필요해 SQL이 아니라 스크립트로 만든다 (개발 인계).

insert into public.sample_photos (shoot_type, title, preview_url, original_url, sort_order)
values
  ('ceremony', '본식 스냅 표준 원본', '/samples/ceremony-preview.jpg', '/samples/ceremony-original.jpg', 1),
  ('outdoor', '야외 스냅 표준 원본', '/samples/outdoor-preview.jpg', '/samples/outdoor-original.jpg', 2),
  ('iphone', '아이폰 스냅 표준 원본', '/samples/iphone-preview.jpg', '/samples/iphone-original.jpg', 3),
  ('studio', '스튜디오 촬영 표준 원본', '/samples/studio-preview.jpg', '/samples/studio-original.jpg', 4)
on conflict (shoot_type) do nothing;
