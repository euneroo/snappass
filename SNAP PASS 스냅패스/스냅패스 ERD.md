# 스냅패스 ERD (v0.8)

작성일: 2026-12-07 / 수정일: 2026-12-15
테이블 16개. 모든 칸이 적힌 원본은 `스냅패스 ERD.dbml`이고, dbdiagram.io에 붙여넣으면 그림으로 보인다. 그림 사본은 `assets/스냅패스 ERD.png`·`.pdf` (v0.8, 12/15 `Claude outputs/erd-image.mjs`로 dbml에서 다시 그림).

v0.3 변경 (상태 규칙표 v0.5 반영):
- 계약: 프로젝트·지원서당 "취소되지 않은 계약은 하나만"으로 바꿈. 재모집 후 새 계약을 만들 수 있다. 취소 시각과 취소한 사람을 저장한다
- 결제: "완료는 계약당 하나만"으로 바꿈. 실패·대기 기록은 여러 건 남고, 다시 결제할 때 남은 대기 건은 실패로 바꾼다
- 거절 이유: `price_declined` → `editor_declined` (편집자 거부)
- 지원서: 재지원할 때 비울 칸을 정하고 `updated_at` 추가

v0.4 변경 (상태 규칙표 v0.6 반영):
- `projects.difficulty` (보통 / 까다로움) 추가
- `projects.standard_days` 추가: 코드가 계산한 표준 작업일을 등록 당시 값으로 남긴다

v0.7 변경 (상태 규칙표 v0.9 반영):
- `contracts.originals_url`, `contracts.originals_shared_at` 추가: 작가가 결제 뒤 보내는 원본 드라이브 링크 (규칙 19-1).
- 서버 함수 `share_originals(contract_id, url)` 추가, `submit_delivery`는 원본 링크가 있어야 납품 (규칙 19-2). 마이그레이션 `20261215000100_originals.sql`

v0.8 변경 (상태 규칙표 v1.0 반영):
- `contracts.originals_shared_at`은 원본 링크를 처음 받은 시각만 둔다(바꿔도 그대로). 납기 = 결제일과 이 시각 중 늦은 날 + `work_days` (규칙 19-3)
- `share_originals`가 받은 시각을 처음 한 번만 적고, `_create_contract`의 납기 조항에 "원본이 늦으면 다시 센다"를 넣음. 마이그레이션 `20261215000200_originals_due.sql`

v0.6 변경 (마이그레이션 작성):
- 실제 SQL을 `supabase/migrations/`에 만들었다. 테이블 구조는 v0.5 그대로이고, 아래 "권한(RLS)", "서버 함수", "파일 저장소" 절을 새로 적었다
- `sample_photos.shoot_type`에 유일 제약을 붙였다 (촬영 종류별로 1장)
- 검증: `npm run test:db`가 가입부터 리뷰까지 87개 경우를 확인한다

v0.5 변경 (상태 규칙표 v0.7 반영):
- `projects.edited_at` 추가: 지원이 들어온 뒤 제목·설명을 고친 시각
- 지원이 들어오면 프로젝트의 조건 칸과 `project_works`를 잠근다 (서버 함수가 확인)
- 예상 원천징수액은 저장하지 않는다

## 핵심 관계

```mermaid
erDiagram
  profiles ||--o{ projects : "작가가 등록"
  profiles ||--o{ applications : "편집자가 지원"
  projects ||--|{ project_works : "맡길 작업"
  projects ||--o{ applications : "지원받음"
  projects ||--o{ contracts : "계약 (취소 안 된 것은 하나)"
  applications ||--o{ contracts : "수락된 지원"
  contracts ||--o{ payments : "작가가 낸 돈 (완료는 하나)"
  contracts ||--o{ deliveries : "납품"
  contracts ||--o| payouts : "편집자가 받을 돈"
  contracts ||--o{ reviews : "서로 평가"
```

## 테이블이 필요한 이유

### 사람
| 테이블 | 저장하는 것 | 왜 필요한가 |
|---|---|---|
| `profiles` | 이름, 역할, 사진, 소개 | 로그인 계정과 1:1. 이메일은 공개되지 않게 여기 두지 않는다 |
| `client_profiles` | 상호, 사업자 유형 | 작가에게만 필요한 정보 |
| `editor_profiles` | 작업, 단가, 경력, 작업 가능 여부, 사업자 유형 | 편집자에게만 필요한 정보. 작업과 주 촬영 종류는 추천 기준, 사업자 유형은 원천징수 안내 기준으로도 쓴다 |
| `sample_photos` | 표준 원본의 촬영 종류, 화면용 사진 주소, 내려받을 원본 주소 | 모두가 같은 사진을 보정해야 비교된다. 촬영 종류별로 1장 |
| `sample_edits` | 편집자의 보정본 | 원본마다 편집자당 하나 |

### 모집
| 테이블 | 저장하는 것 | 왜 필요한가 |
|---|---|---|
| `projects` | 제목, 난이도, 예산, 표준·실제 작업일, 마감일, 상태, 수정 시각 | 서비스의 중심 |
| `project_works` | 작업 종류와 수량 | 색감 300장 + 인물보정 30장처럼 수량이 다를 수 있다 |
| `ai_estimates` | AI 견적 입력과 결과 | 어떤 근거로 예산을 정했는지 남긴다 |
| `applications` | 지원서, 희망 금액, 제시 금액 | 같은 프로젝트에 중복 지원을 막는다. 재지원은 같은 행을 다시 쓴다 |
| `bookmarks` | 저장한 프로젝트 | 편집자가 나중에 다시 본다 |

### 거래
| 테이블 | 저장하는 것 | 왜 필요한가 |
|---|---|---|
| `contracts` | 합의 금액, 조건, 서명, 취소, 원본 링크 | 프로젝트나 프로필이 바뀌어도 계약은 그대로여야 한다. 서명 전 취소 뒤 재모집하면 새 계약이 생긴다 |
| `payments` | 작가가 낸 돈 | 실패하고 다시 시도한 기록도 남긴다 |
| `deliveries` | 납품 링크, 수정 요청 | 몇 번 수정했는지 센다 |
| `payouts` | 편집자가 받을 돈 | 수수료와 세금을 나눠 적는다 |
| `reviews` | 별점, 글, 태그 | 거래마다 한 사람이 한 번만 |

### 공통
| 테이블 | 저장하는 것 | 왜 필요한가 |
|---|---|---|
| `notifications` | 알림, 읽은 시각 | 읽은 시각이 비어 있으면 안 읽은 알림 |

## 설계할 때 정한 것

- **납기는 날짜가 아니라 "결제 후 며칠"로 저장한다.** 결제가 늦어져도 편집자의 작업 기간이 줄지 않는다.
- **표준 작업일은 등록할 때 코드가 계산해 저장한다.** 하루 처리량 표가 나중에 바뀌어도 그 프로젝트의 할증 근거는 그대로 남는다. 하루 처리량 표 자체는 DB가 아니라 코드의 상수로 둔다.
- **지원이 들어오면 조건은 잠그고 제목·설명만 열어 둔다.** 고치면 `edited_at`을 남겨 "수정됨"을 보여준다.
- **계약서에는 당시 정보의 사본을 저장한다.** (`snapshot`, 편집자 사업자 유형 포함)
- **취소되지 않은 계약은 프로젝트당 하나, 완료된 결제는 계약당 하나만 허용한다.** 이중 계약과 이중 결제를 막으면서, 취소·실패 뒤 다시 시도할 수 있다. (부분 유일 인덱스)
- **모집 예정은 저장하지 않고** 모집 시작일로 계산한다.
- **목록의 장당 단가, 추천 프로젝트, 예상 원천징수액은 저장하지 않고** 화면에 보여줄 때 계산한다.
- **금액은 원 단위 정수**로 저장한다.
- **사진 파일은 Supabase Storage에 넣고, DB에는 주소만 저장한다.**

## 테이블을 만들 때 챙길 것

- 편집자는 남의 지원서를 볼 수 없으므로, 지원자 수는 숫자만 돌려주는 서버 함수로 보여준다.
- 희망 금액이 예산 이상인지는 서버에서 확인한다.
- 상태, 계약, 결제, 정산은 브라우저에서 직접 고칠 수 없고 서버 함수로만 바꾼다.
- 프로젝트 수정도 서버 함수로만 한다. 지원이 들어온 뒤에는 제목·설명 외의 칸이 바뀌면 거부한다.
- 역할은 한 번 정하면 사용자가 직접 바꿀 수 없다.
- 부분 유일 인덱스 두 개를 잊지 말 것: `contracts (project_id) WHERE status <> 'cancelled'`, `payments (contract_id) WHERE status = 'paid'`. `contracts (application_id)`도 같은 방식.
- AI 견적 응답은 정해 둔 구조로 검증하고, 통과한 것만 `ai_estimates`에 저장한다 (RFP 3.5).

## 권한 (RLS)

16개 테이블 모두 RLS를 켰다. 원칙은 세 가지다.
- **읽기**는 정책으로 연다.
- **직접 쓰기**는 본인 정보 몇 칸만 허용한다 (칸 단위 권한).
- **상태가 바뀌는 일**(등록, 지원, 수락, 계약, 결제, 납품, 정산, 리뷰)은 서버 함수로만 한다. 함수 안에서 본인·역할·상태·금액을 다시 확인한다.

| 테이블 | 읽기 | 직접 쓰기 |
|---|---|---|
| `profiles` | 누구나 | 본인의 이름·사진·소개만. 역할은 `set_my_role`로 한 번만 |
| `client_profiles`, `editor_profiles` | 누구나 | 본인 행. 행 생성은 `set_my_role` |
| `sample_photos` | 누구나 | 없음 (시드) |
| `sample_edits` | 누구나 | 편집자 본인만 등록·수정·삭제 |
| `projects` | 숨김이 아니면 누구나. 작가 본인은 숨긴 것도 | 없음 (함수) |
| `project_works` | 프로젝트를 볼 수 있으면 | 없음 (함수) |
| `ai_estimates` | 작가 본인 | 작가 본인 저장 (프로젝트 연결은 등록 함수가) |
| `applications` | 쓴 편집자, 그 프로젝트의 작가 | 없음 (함수). 다른 편집자는 못 본다 (규칙 6) |
| `bookmarks` | 본인 | 본인 추가·삭제 |
| `contracts` | 거래 당사자 | 없음 (함수) |
| `payments`, `deliveries` | 거래 당사자 | 없음 (함수) |
| `payouts` | 받는 편집자 | 없음 (함수) |
| `reviews` | 누구나 (공개 프로필) | 없음 (함수) |
| `notifications` | 본인 | 본인의 읽은 시각만 |

**service_role(비밀 키)을 쓰는 곳은 두 군데뿐이다.**
- `confirm_payment`: 서버가 토스 결제 승인을 받은 뒤 저장한다. 브라우저에서 부를 수 없다.
- `close_expired_projects`: 예약 작업(pg_cron, 10분마다)이 마감일 지난 프로젝트를 마감한다.

## 서버 함수 (상태 규칙표 5장)

| 함수 | 규칙표 5장 행 | 바뀌는 테이블 | 부르는 사람 |
|---|---|---|---|
| `set_my_role(role)` | (역할 선택) | profiles, client/editor_profiles | 가입한 사람 |
| `create_project(p)` | 프로젝트 등록 | projects, project_works, ai_estimates | 작가 |
| `update_project(id, p)` | (규칙 7, 7-1) | projects, project_works | 작가 |
| `delete_project(id)` / `cancel_project(id)` | (규칙 8) | projects, applications, notifications | 작가 |
| `close_project(id)` / `close_expired_projects()` | 모집 마감 | projects, applications, notifications | 작가 / 예약 작업 |
| `apply_to_project(...)` | 재지원 | applications, notifications | 편집자 |
| `application_count(id)` | (지원자 수) | — | 누구나 |
| `reject_application(id)` | (직접 거절) | applications, notifications | 작가 |
| `accept_application(id, amount, days)` | 지원자 수락 (그대로 / 변경) | applications, projects, contracts, notifications | 작가 |
| `respond_to_offer(id, agree)` | 바뀐 조건 동의 / 거부 | applications, contracts, projects, notifications | 편집자 |
| `sign_contract(id)` | (규칙 15) | contracts, notifications | 당사자 |
| `cancel_deal(project_id)` | 서명 전 작가 취소 / 편집자 취소 | applications, contracts, projects, notifications | 당사자 |
| `start_payment(contract_id)` | 다시 결제 시작 | payments | 작가 |
| `confirm_payment(order_id, key, amount)` | 결제 승인 | payments, projects, notifications | 서버 (service_role) |
| `fail_payment(order_id)` | (결제 실패) | payments | 작가 |
| `share_originals(contract_id, url)` | 원본 링크 보내기·바꾸기 (규칙 19-1) | contracts, notifications | 작가 |
| `submit_delivery(...)` / `request_revision(...)` | (규칙 19-2, 20, 21) | deliveries, projects, notifications | 편집자 / 작가 |
| `approve_completion(contract_id)` | 완료 승인 | projects, payouts, notifications | 작가 |
| `write_review(...)` | (규칙 24) | reviews | 당사자 |
| `mark_all_notifications_read()` | (알림) | notifications | 본인 |

- 결제 금액은 `start_payment`가 계약서에서 가져오고, `confirm_payment`가 계약 금액과 다시 비교한다 (규칙 17).
- 수수료는 `floor(금액 × 0.10)`, 원천징수는 0원으로 저장한다 (규칙 23, PRD 9장).

## 파일 저장소 (Storage)

| 버킷 | 넣는 것 | 올리는 사람 |
|---|---|---|
| `samples` | 표준 원본 4장 | 관리자 |
| `sample-edits` | 편집자 보정본 | 편집자 본인 폴더(`{user_id}/…`)만 |
| `avatars` | 프로필 사진 | 본인 폴더만 |

원본 전달과 납품은 드라이브 링크라서 저장소에 받지 않는다.
