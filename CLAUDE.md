@AGENTS.md

# SNAP PASS 스냅패스

이 파일은 이 저장소에서 일하는 사람과 AI가 먼저 읽는 안내서다.
같은 폴더를 옵시디언, VS Code(Claude Code), claude.ai 프로젝트, NotebookLM에서 함께 본다.

## 1. 프로젝트 개요

- **한 줄 정의:** 혼자 또는 소규모로 일하는 웨딩 작가가, 색감과 셀렉 같은 판단은 직접 하고 잡티·잔머리·드레스·소품처럼 손 많이 가는 디테일 보정을 편집자에게 안심하고 맡기는 플랫폼. (12/16에 "스타일 맞는 편집자 고르기"에서 바꿈, PRD v0.16)
- **사용자:** 작가(의뢰인)와 편집자(프리랜서). 한 계정에 역할 하나.
- **성격:** 코드잇 개인 과제. 과제 RFP(프리랜서 매칭 플랫폼)를 웨딩 보정 외주에 맞춰 바꿨다.
- **차별화 3가지:** 표준 원본 보정 비교, 보정 특화 AI 견적, 사진 특화 계약서.
- **대표 시나리오:** 작가가 프로젝트 등록과 AI 견적 → 편집자 지원 → 보정본 비교 후 수락 → 계약서 서명 → 테스트 결제 → 납품·완료 승인·정산 → 상호 리뷰.
- 자세한 내용은 `SNAP PASS 스냅패스/스냅패스 PRD.md`가 기준이다.

### 일정 (스프린트)

| 스프린트 | 기간 | 목표 |
|---|---|---|
| 1. 설계와 준비 | 12/7~12/12 | 설계, DB, 첫 배포, 로그인과 프로필 |
| 2. 기본 기능 | 12/13 | 프로젝트, 지원, 수락·거절, 알림 |
| 3. 거래와 차별화 | 12/14~12/15 | 계약, 결제, 납품, 정산, 리뷰 / 보정 비교, AI 견적 |
| 4. 마무리 | 12/16~12/21 | 점검·산출물(12/16), 여유(12/17~19), 제출(12/20), 발표(12/21) |

일정이 밀리면 디자인 다듬기, 미룬 예외 규칙 순으로 줄인다. 보정 비교 최소 버전, 결제 금액 검증, RLS는 줄이지 않는다. 기준은 `스냅패스 노션 워크스페이스.md` 스프린트 계획서.

### 기술 스택

- **설치됨:** Next.js 16.5 (App Router, Cache Components), React 19.3, TypeScript, Tailwind CSS 4.3 (Turbopack 로더), shadcn/ui (base-nova, Base UI), lucide-react, Pretendard (본문 글꼴)
- **연결됨:** Supabase (Auth 이메일·Google, DB 16개 테이블, RLS, Storage, pg_cron, `@supabase/ssr`), Vercel 배포 (`snappass-kr.vercel.app`), zod
- **연결됨 (테스트 환경):** 토스페이먼츠 SDK v2 (`@tosspayments/tosspayments-sdk`)
- **연결됨:** Vercel AI SDK 7 (`ai`) + AI Gateway (무료 크레딧, 견적 `google/gemini-2.5-flash`, 표준 원본 사진 `bfl/flux-2-pro`), sharp(시드 이미지)
- **현재 상태:** 홈, 로그인·가입, 역할 선택, 내 프로필, 프로젝트 등록·목록·상세, 지원, 수락·거절, 북마크, 알림, 거래 상세(서명·결제·납품·수정 요청·완료 승인·리뷰), 토스 테스트 결제, 결제·정산 내역, 개인정보처리방침, 디자인 미리보기(`/design`). 토스 테스트 결제는 로컬과 배포 주소에서 실제 결제창으로 확인했다. 보정 비교(`/editors`), 보정본·프로필 사진 올리기, 지원자 보정본 비교, 공개 프로필(`/users/[id]`), AI 견적, 표준 원본 4장(AI 가상 인물)과 시연용 보정본까지 만들었다. 기능은 모두 만들었고, 배포 주소 전체 점검과 README·ERD 그림·명세서 PDF도 끝냈다(12/12). 남은 것은 노션 워크스페이스, 회고, 저장소 공개 설정, 발표. 12/14: 로그인 전 첫 화면을 랜딩 페이지로 바꾸고(로고·사진은 `public/brand/`), 표준 원본을 얼굴이 없는 뒷모습으로 바꿔 비교를 "디테일 확대"로 바꿨다. 디자인 다듬기 진행 중. 12/15: 결제 뒤 원본 링크 전달(규칙 19-1·19-2, 마이그레이션 `20261215000100_originals.sql`)과 내 지원 현황의 거래 단계 표시를 만들었다. 이어서 할 일은 `agents/인계 기록.md` 맨 위. 

## 2. 폴더 구조

```
snappass/
├─ CLAUDE.md                  ← 이 파일
├─ AGENTS.md                  ← Next.js 규칙(자동 관리) + 에이전트 목록과 총괄 규칙
├─ agents/                    ← 역할별 지침: 코파운더(총괄), 기획, 디자인, 데이터, 개발, 검수, 발표 + 학습 노트, 인계 기록
├─ README.md                  ← create-next-app 기본 문서
├─ proxy.ts                   ← 요청마다 세션 갱신, 로그인·역할 선택으로 보내기
├─ app/                       ← Next.js 앱 (App Router)
│  ├─ globals.css               디자인 규칙: 강조색(--brand), 상태 배지, 보정 작업면 색
│  ├─ login/, auth/callback/    로그인·가입, Google 로그인 마무리
│  ├─ onboarding/, me/          역할 선택, 내 프로필, 내 프로젝트·지원자 관리, 내 지원 현황, 북마크, 결제·정산 내역
│  ├─ deals/[id]/               거래 상세(계약서·서명·납품·리뷰), pay/ 토스 결제와 성공·실패 Route Handler
│  ├─ projects/                 목록, 상세·지원, 등록·수정 (actions.ts에 Server Action)
│  ├─ editors/, users/[id]/     보정 비교와 편집자 목록, 공개 프로필
│  ├─ notifications/            알림
│  ├─ privacy/                  개인정보처리방침 (Google 앱 게시용)
│  └─ design/                   디자인 미리보기 (검색 제외, 발표 전에 지우거나 숨김)
├─ components/
│  ├─ ui/                       shadcn/ui 컴포넌트 (`npx shadcn@latest add 이름`으로 추가)
│  ├─ home/                     landing-view.tsx(로그인 전 랜딩), home-view.tsx(로그인 뒤 역할별 홈), parts.tsx(둘이 같이 쓰는 조각), sample.ts(/design 미리보기용 예시)
│  ├─ compare/                  보정 비교 작업면(전체 ⇄ 디테일 확대), detail-fix.tsx(랜딩의 원본 ↔ 보정본 + 고친 곳 표시)
│  ├─ avatar.tsx                프로필 사진
│  ├─ page-shell.tsx            헤더 + 본문 틀, 안내 줄, 빈 상태
│  ├─ project-bits.tsx          상태 배지, 프로젝트 목록 한 줄
│  └─ site-header.tsx           역할별 헤더 메뉴
├─ lib/                       ← 공통 함수: `supabase/`(서버·브라우저 클라이언트), `auth.ts`(지금 로그인한 사람), `paths.ts`, `labels.ts`(열거형 화면 이름), `projects.ts`(프로젝트 읽기), `money.ts`(표준 작업일·할증·수수료), `dates.ts`(한국 시간 날짜), `tax.ts`(원천징수 안내), `toss.ts`(토스 승인, 서버 전용), `errors.ts`(오류 문구 다듬기), `supabase/admin.ts`(비밀 키 클라이언트, 결제 승인과 AI 견적 하루 횟수 세기에만), `samples.ts`(표준 원본·보정본 읽기, 얼굴 확대 위치), `ai-estimate.ts`(AI 견적, 서버 전용), `home-tasks.ts`(로그인 뒤 홈의 할 일), `shrink-image.ts`(올리기 전 사진 줄이기)
├─ scripts/                   ← `seed-accounts.mjs`: 테스트 계정과 예시 프로젝트 (`npm run seed:accounts`), `seed-samples.mjs`: 표준 원본·시연용 보정본 (`npm run seed:samples`, AI 키 필요. 만든 사진은 `.seed-cache/`에 두고 다시 쓴다), `make-landing-detail.mjs`: 랜딩 디테일 보정 예시(신부 드레스 뒷모습, 손과 반지 장면도 있음, AI 키 필요), `seed-demo.mjs`: 시연 데이터 (`npm run seed:demo`), `reset-demo.mjs`: 시연 뒤 되돌리기 (`npm run reset:demo -- --yes`)
├─ supabase/                  ← DB: `migrations/`(SQL), `seed.sql`, `tests/`(`npm run test:db`)
├─ components.json            ← shadcn 설정
├─ public/                    ← 앱에서 쓰는 정적 파일. `samples/`: 표준 원본 미리보기 4장(AI 가상 인물, 50KB 안팎). 고화질 원본은 Storage에
├─ SNAP PASS 스냅패스/         ← 기획 문서 (옵시디언에서 옮겨 옴)
│  ├─ 스냅패스 PRD.md           무엇을 만들고 안 만들지, 결정 기록
│  ├─ 스냅패스 상태 규칙표.md    상태 전환과 규칙. ERD·RLS·테스트의 기준
│  ├─ 스냅패스 IA.md            화면 17개와 주소
│  ├─ 스냅패스 유저플로우.md     화면 사이의 흐름
│  ├─ 스냅패스 요구사항 명세서.md 기능·비기능 요구사항 번호
│  ├─ 스냅패스 ERD.md           테이블 16개 설명
│  ├─ 스냅패스 ERD.dbml         ERD 원본 (dbdiagram.io에 붙여 넣으면 그림)
│  ├─ 스냅패스 칸반.csv          작업 목록과 상태
│  ├─ 스냅패스 노션 워크스페이스.md 스프린트 계획, 회고 틀
│  ├─ 스냅패스 발표 구성.md      발표 8개 장, 시연 대본, 예상 질문
│  ├─ 스냅패스 제출 점검.md      과제 04 산출물과 제출 전 점검표
│  ├─ 스냅패스 아이디어.md       초기 아이디어 메모
│  ├─ 스냅패스 DB 메모.md, Killer Feature 1. …md  짧은 메모
│  ├─ assets/                  문서에 붙인 그림
│  ├─ Claude outputs/          Claude가 만든 결과물 (스크립트, 시연용 보정본)
│  └─ 과제기본내용/             🔒 코드잇 과제 원문 01~05 (git 제외, 로컬 전용)
└─ node_modules/, .next/      ← 자동 생성 (git 제외)
```

### 문서끼리의 관계

PRD → 상태 규칙표 → ERD / IA → 유저플로우 → 요구사항 명세서 순으로 앞 문서가 뒤 문서의 기준이다.
각 문서 머리에 버전과 "기준 문서"가 적혀 있다.

### git에 올리지 않는 것 (`.gitignore`)

- `과제기본내용/`: 과제 원문. 로컬과 AI는 읽어도 되지만 GitHub에는 올리지 않는다.
- `*_face.jpg`: 인물 얼굴 사진.
- `.obsidian/`: 옵시디언은 이 PC에서만 쓴다.
- `SNAP PASS 스냅패스/개인메모/`: 사용자의 개인 메모. AI는 읽지도 참고하지도 않는다.
- `.vscode/`, `.env*`, `node_modules/`, `.next/`

## 3. Claude 작업 규칙

역할별 지침은 `agents/`에 있다. `@agents/개발.md`처럼 호출하면 그 지침을 먼저 따른다 (`AGENTS.md` 총괄 규칙). 아래는 모든 역할에 공통이다.

### 시작할 때
- 기획 문서를 고치기 전에 해당 문서의 최신본을 먼저 읽는다.
- 과제 요구사항이 걸린 일은 `과제기본내용/`(특히 03. RFP)을 확인한다.
- Next.js 코드를 쓰기 전에 `AGENTS.md`대로 `node_modules/next/dist/docs/`의 해당 문서를 읽는다. 기억하는 API를 그대로 쓰지 않는다.

### 기획 문서를 고칠 때
- 문서 머리의 버전과 수정일을 올리고, 무엇이 바뀌었는지 한 줄 남긴다 (기존 문서 형식을 따른다).
- 확정되지 않은 내용은 **[가정]**(작가·편집자·세무사 확인 필요), **[제안]**(Claude 제안, 확정 전)으로 표시한다.
- 결정이 바뀌면 PRD의 "결정 기록"에 날짜와 이유를 남긴다.
- 한 문서를 고치면 그 문서를 기준으로 삼는 다른 문서와 어긋나는 곳이 있는지 확인하고, 어긋나면 알린다.
- 새 링크와 그림은 GitHub와 NotebookLM에서도 보이도록 표준 마크다운 상대 경로(`[이름](파일.md)`, `![](assets/그림.png)`)로 쓴다. `[[위키링크]]`는 옵시디언에서만 보인다.
- 문장은 짧고 쉬운 한국어로 쓴다.

### 하지 않는 것
- 커밋과 push는 요청할 때만 한다.
- `과제기본내용/`의 원문을 git에 올라가는 파일에 길게 옮겨 적지 않는다. 필요한 내용은 요약하고 "RFP 3.2"처럼 출처만 적는다.
- `.obsidian/` 폴더는 건드리지 않는다.
- 비밀 키(Supabase Service Role Key, LLM API Key, PG Secret Key)는 `.env.local`에만 둔다. 코드, 문서, 브라우저 코드에 넣지 않는다.
- 실제 인물 사진, 대용량 원본 사진은 저장소에 넣지 않는다. 앱 시연에 꼭 필요한 작은 이미지만 `public/`에 둔다.

### 끝낼 때
- 고친 문서가 있으면 답변 끝에 목록으로 적는다. claude.ai 프로젝트와 NotebookLM의 사본을 갱신할 때 쓴다.

## 4. 도구별로 보는 법

| 도구 | 보는 것 | 메모 |
|---|---|---|
| VS Code + Claude Code | 저장소 전체 | 원본을 고치는 곳 |
| 옵시디언 | `SNAP PASS 스냅패스/` | 저장소 루트를 볼트로 열면 `node_modules`까지 색인된다 |
| claude.ai 프로젝트 | 기획 문서 사본 | 문서가 바뀌면 다시 올린다 |
| NotebookLM | 기획 문서 사본 | 문서가 바뀌면 소스를 다시 올린다 |

**원본은 이 저장소 하나다.** 다른 곳의 문서는 모두 사본이다.
