# 화면 점검 스크립트 (Playwright)

Claude가 배포 주소·로컬을 점검할 때 쓴 스크립트다. 앱 코드가 아니고 `npm run`에도 묶여 있지 않다.

- `e2e.mjs`: 모집·지원 흐름 (40개 안팎)
- `deal.mjs`: 서명·결제·납품·수정·승인·리뷰 (34개)
- `compare.mjs`: 보정 비교·보정본 올리기·AI 견적 (24개). editor1의 본식 시연용 보정본을 시험 사진으로 바꾸므로 끝나면 `npm run seed:samples`로 되돌린다
- `cleanup2.mjs`: 제목이 "점검용"으로 시작하는 점검 데이터만 정리한다. 시연 데이터(`npm run seed:demo`)는 건드리지 않는다. 예전 "점검용 실제 결제"·"점검용 배포 결제창"은 2026-12-15 시연 데이터로 이름을 바꿨다
- `audit2.mjs`: 주요 화면 20곳을 컴퓨터·휴대폰 크기로 캡처 (`audit2/` 폴더에 저장)

실행: `BASE=http://localhost:3000 node --env-file=.env.local scripts/check/e2e.mjs`
필요한 것: `playwright`와 Chromium(이 PC는 `chrome-headless-shell` 경로가 스크립트에 적혀 있다), `@supabase/supabase-js`.
주의:
- 2026-12-15 원본 링크 단계가 생겨 `deal.mjs`는 납품 전에 작가가 원본 링크를 보내는 단계를 넣어야 통과한다. `e2e.mjs`의 "계약서 보기" 버튼 이름은 "계약서 보고 서명하기"로 바뀌었다.
- 이 PC 시계가 DB보다 약 1.5초 늦어, 방금 만든 프로젝트가 로컬에서 잠깐 "모집 예정"으로 보인다 (e2e의 마감하기 실패 원인. 배포 주소에서는 없음).
