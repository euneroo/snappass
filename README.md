# SNAP PASS 스냅패스

혼자 또는 소규모로 일하는 웨딩 작가가, 색감과 셀렉은 직접 하고 손 많이 가는 디테일 보정을 편집자에게 맡기는 플랫폼입니다.
코드잇 개인 과제(프리랜서 매칭 플랫폼 RFP)를 웨딩 보정 외주에 맞춰 바꿨습니다.

- **배포 주소:** https://snappass-kr.vercel.app
- **기획 문서:** [`SNAP PASS 스냅패스/`](SNAP%20PASS%20스냅패스/) (PRD, 상태 규칙표, ERD, IA, 유저플로우, 요구사항 명세서, 서버 인터페이스 명세서, 화면 설계, 칸반)

## 무엇이 다른가

1. **표준 원본 보정 비교** (`/editors`): 모든 편집자가 같은 원본 4장(본식·야외·아이폰·스튜디오)을 보정해 올립니다. 작가는 같은 사진으로 편집자의 디테일 처리 실력을 나란히 확인하고, 디테일 확대로 피부결·머리카락·드레스 보정을 봅니다. 랜딩에서는 원본 ↔ 보정본 한 쌍에 고친 곳을 번호로 표시합니다.
2. **보정 특화 AI 견적:** 촬영 종류, 작업 종류와 수량, 요청 내용을 넣으면 항목별 단가와 근거를 보여 줍니다. 단가는 AI가 정하고, 합계는 서버가 계산합니다.
3. **사진 특화 계약서:** 원본 사용 범위, 수정 횟수, 납기, 저작권과 초상권 항목이 들어간 계약서에 양쪽이 서명합니다.

대표 흐름: 작가가 프로젝트 등록·AI 견적 → 편집자 지원 → 지원자 보정본 비교 후 수락 → 계약서 서명 → 토스 테스트 결제 → 원본 링크 전달 → 납품·수정 요청·완료 승인·정산 → 상호 리뷰.

## 기술 스택

| 구분 | 사용한 것 |
|---|---|
| 화면·서버 | Next.js 16.5 (App Router, Server Actions), React 19.3, TypeScript |
| 디자인 | Tailwind CSS 4.3, shadcn/ui (Base UI), lucide-react, Pretendard |
| DB·인증·파일 | Supabase (Postgres, RLS, Auth 이메일·Google, Storage, pg_cron) |
| 결제 | 토스페이먼츠 SDK v2 (테스트 환경) |
| AI | Vercel AI SDK 7 + AI Gateway (견적 `google/gemini-2.5-flash`, 표준 원본 사진 `bfl/flux-2-pro`) |
| 검증 | zod (입력), PGlite (DB 시나리오 테스트) |
| 배포 | Vercel |

## 로컬에서 실행하기

필요한 것: Node.js 22 이상, Supabase 프로젝트 1개, (선택) 토스페이먼츠 테스트 키, Vercel AI Gateway 키.

```bash
git clone https://github.com/euneroo/snappass.git
cd snappass
npm install
cp .env.example .env.local   # 값을 채운다 (아래 표)
npm run dev                  # http://localhost:3000
```

### 환경 변수 (`.env.local`)

값은 `.env.local`에만 넣고 git에 올리지 않습니다. `NEXT_PUBLIC_`이 붙은 값만 브라우저로 갑니다.

| 이름 | 어디서 | 공개 여부 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API Keys | 공개 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | 같은 곳, Publishable key | 공개 |
| `SUPABASE_SECRET_KEY` | 같은 곳, Secret key. 결제 승인과 AI 견적 하루 횟수 세기, 시드 스크립트에만 씀 | **서버 전용** |
| `SEED_PASSWORD` | 직접 정함. 테스트 계정 비밀번호 | 로컬 전용 |
| `NEXT_PUBLIC_TOSS_CLIENT_KEY` | 토스페이먼츠 개발자센터 > API 키 > API 개별 연동 키 (`test_ck_`) | 공개 |
| `TOSS_SECRET_KEY` | 같은 곳 (`test_sk_`) | **서버 전용** |
| `AI_GATEWAY_API_KEY` | Vercel > AI Gateway > API Keys. Vercel 배포에서는 OIDC로 자동 인증되어 필요 없음 | **서버 전용** |
| `AI_MODEL` | 선택. 비우면 `google/gemini-2.5-flash` | 서버 |

## Supabase 재현 방법

### 1. 테이블·RLS·함수 만들기

[`supabase/migrations/`](supabase/migrations/)의 SQL을 **파일 이름 순서대로** Supabase SQL Editor에 붙여 넣어 실행합니다. (Supabase CLI를 쓰면 `supabase link` 뒤 `supabase db push`)

| 파일 | 내용 |
|---|---|
| `20261212000100_schema.sql` | 테이블 16개, 열거형, 제약, 인덱스 |
| `20261212000200_rls.sql` | 모든 테이블 RLS 켜기와 정책 26개 |
| `20261212000300_functions.sql` | 여러 테이블을 한 번에 바꾸는 DB 함수 (프로젝트 등록, 수락, 서명, 결제 확정, 납품, 완료 승인·정산, 리뷰, 자동 마감 등) |
| `20261212000400_storage_and_cron.sql` | Storage 버킷 3개(`samples`, `sample-edits`, `avatars`)와 정책, pg_cron 10분마다 마감일 지난 프로젝트 자동 마감 |
| `20261215000100_originals.sql` | 결제 뒤 작가가 보내는 원본 드라이브 링크(`contracts.originals_url`), `share_originals` 함수, 원본 링크가 와야 납품 |

마지막 파일 전에 Supabase > Database > Extensions에서 **pg_cron**을 켭니다.

이어서 [`supabase/seed.sql`](supabase/seed.sql)로 표준 원본 4장 자리를 만듭니다.

### 2. 인증 설정

- Authentication > URL Configuration: Site URL과 Redirect URL에 `http://localhost:3000/auth/callback`(배포 주소도) 추가
- Google 로그인을 쓰려면 Authentication > Providers > Google에 Google Cloud OAuth 클라이언트 ID와 Secret 입력

### 3. 시드 데이터

```bash
npm run seed:accounts   # 테스트 계정 4개와 예시 프로젝트 (SUPABASE_SECRET_KEY, SEED_PASSWORD 필요)
npm run seed:samples    # 표준 원본 4장(AI 가상 인물, 뒷모습)과 편집자 3명의 시연용 보정본 (AI_GATEWAY_API_KEY 필요)
npm run seed:demo       # 시연 데이터: 작가 2번째 계정, 모집 프로젝트, 완료 거래 3건과 리뷰, 지원자 3명, 진행 중 거래 2건
npm run reset:demo      # 시연 뒤 되돌리기: 바꿀 것을 보여주기만. 실제로 하려면 npm run reset:demo -- --yes
```

- `seed:samples`는 만든 원본을 `.seed-cache/`에 두고 다시 씁니다. 두 번째부터는 AI를 부르지 않습니다.
- 표준 원본은 모두 AI로 만든 가상 인물이고, 얼굴이 드러나지 않는 뒷모습·전신 구도입니다. 실제 인물 사진은 쓰지 않습니다.
- 두 스크립트 모두 여러 번 돌려도 같은 결과가 됩니다.
- `reset:demo -- --yes`는 시연에서 바뀐 것을 시연 시작 상태로 되돌리고 `seed:demo`를 다시 돌립니다. 새로 가입한 `@snappass.test` 계정과 그 프로젝트를 지웁니다. `@snappass.test`가 아닌 계정의 데이터는 건드리지 않습니다.

### 4. DB 테스트

```bash
npm run test:db
```

Supabase 없이 PGlite(브라우저·Node용 Postgres)에서 마이그레이션을 실행하고, 대표 시나리오와 다른 계정의 RLS 차단을 확인합니다.

## 테스트 계정

`npm run seed:accounts`로 만들고, `client2`는 `npm run seed:demo`가 만듭니다. 비밀번호는 `SEED_PASSWORD`에 넣은 값입니다.

| 이메일 | 역할 | 이름 | 특징 |
|---|---|---|---|
| `client1@snappass.test` | 작가 | 김작가 | 예시 프로젝트 등록자. "본식 스냅 인물보정 120장"에 지원자 3명(시연: 비교 후 수락), 작업 중·검토 중 거래 1건씩 |
| `client2@snappass.test` | 작가 | 정작가 | 한결스튜디오. 모집 중·모집 예정 프로젝트, 완료 거래 2건 |
| `editor1@snappass.test` | 편집자 | 이편집 | 자연스러운 톤 |
| `editor2@snappass.test` | 편집자 | 박편집 | 화사한·따뜻한 톤 |
| `editor3@snappass.test` | 편집자 | 최편집 | 필름톤, 릴스 작업 |

토스 결제창에서는 테스트 키라 실제 돈이 나가지 않습니다. 카드사를 고르고 안내대로 진행하면 됩니다.

## 권한(RLS) 요약

- 모든 테이블에 RLS가 켜져 있습니다. 브라우저는 Publishable key로만 접근합니다.
- 프로젝트는 작성자만 고치고, 지원서는 지원자와 그 프로젝트 작가만 봅니다.
- 계약·결제·납품·정산은 거래 당사자 두 사람만 봅니다. 상태를 바꾸는 일은 DB 함수가 조건을 확인한 뒤 한 번에 처리합니다.
- 결제 금액은 서버가 계약 금액과 맞춰 본 뒤 토스 승인 API를 부릅니다. 브라우저가 보낸 금액은 믿지 않습니다.
- 공개 프로필, 리뷰, 보정본은 로그인 없이 볼 수 있습니다. 이메일은 공개하지 않습니다.
- Storage는 자기 `{사용자 id}/` 폴더에만 올릴 수 있고, 보정본은 편집자만 올립니다.

자세한 규칙: [`스냅패스 ERD.md`](SNAP%20PASS%20스냅패스/스냅패스%20ERD.md) "권한" 절, [`스냅패스 상태 규칙표.md`](SNAP%20PASS%20스냅패스/스냅패스%20상태%20규칙표.md)

## 폴더

```
app/          화면과 Server Action (projects, deals, editors, users, me, notifications …)
components/   공통 화면 조각 (compare/ 보정 비교 작업면, ui/ shadcn)
lib/          Supabase 클라이언트, 금액·날짜 계산, AI 견적, 토스 승인
supabase/     migrations, seed.sql, tests
scripts/      시드 스크립트
public/samples/  표준 원본 미리보기 4장 (AI 가상 인물 뒷모습, 장당 70KB 안팎)
public/brand/    로고(투명 PNG)와 랜딩 페이지 사진
```

## 문서

| 문서 | 내용 |
|---|---|
| [PRD](SNAP%20PASS%20스냅패스/스냅패스%20PRD.md) | 무엇을 만들고 안 만들지, 결정 기록 |
| [ERD](SNAP%20PASS%20스냅패스/스냅패스%20ERD.md) · [그림 PNG](SNAP%20PASS%20스냅패스/assets/스냅패스%20ERD.png) · [PDF](SNAP%20PASS%20스냅패스/assets/스냅패스%20ERD.pdf) · [dbml 원본](SNAP%20PASS%20스냅패스/스냅패스%20ERD.dbml) | 테이블 16개, 권한, 서버 함수. 원본 dbml을 dbdiagram.io에 붙여 넣으면 편집 가능 |
| [서버 인터페이스 명세서](SNAP%20PASS%20스냅패스/스냅패스%20서버%20인터페이스%20명세서.md) · [PDF](SNAP%20PASS%20스냅패스/assets/스냅패스%20서버%20인터페이스%20명세서.pdf) | Server Action, Route Handler, DB 함수 |
| [상태 규칙표](SNAP%20PASS%20스냅패스/스냅패스%20상태%20규칙표.md) | 상태 전환과 규칙 |
| [IA](SNAP%20PASS%20스냅패스/스냅패스%20IA.md) · [유저플로우](SNAP%20PASS%20스냅패스/스냅패스%20유저플로우.md) · [화면 설계](SNAP%20PASS%20스냅패스/스냅패스%20화면%20설계.md) | 화면과 흐름 |
| [요구사항 명세서](SNAP%20PASS%20스냅패스/스냅패스%20요구사항%20명세서.md) | 기능·비기능 요구사항 |
| [칸반](SNAP%20PASS%20스냅패스/스냅패스%20칸반.csv) | 작업 목록 |
