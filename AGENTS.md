<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

# 스냅패스 에이전트 분업 체계

이 절은 Next.js가 관리하는 영역(`BEGIN`/`END` 표시) 바깥이라 `next dev`가 덮어쓰지 않는다. 표시 안쪽은 고치지 않는다.
프로젝트 개요, 폴더 구조, 공통 작업 규칙은 `CLAUDE.md`에 있다.

## 에이전트 목록

| 호출 | 역할 | 맡는 것 |
|---|---|---|
| `@agents/코파운더.md` | 코파운더 (총괄) | 사용자의 말을 구조화하고, 빈칸은 되묻고, 일을 역할별로 나눠 지휘하고 점검한다. 우선순위 판단 |
| `@agents/기획.md` | 기획 | PRD, 상태 규칙표, IA, 유저플로우, 요구사항 명세서, 칸반. 범위와 결정 기록 |
| `@agents/디자인.md` | 디자인 | 화면 설계 문서, 디자인 토큰, 보정 비교 화면, 화면 문구 |
| `@agents/데이터.md` | 데이터 | ERD, Supabase 테이블, RLS 정책, 묶음 처리 DB 함수, 마이그레이션, 시드 |
| `@agents/개발.md` | 개발 | Next.js 화면과 서버 로직, Supabase 연결, 토스 테스트 결제, AI 견적, 배포, 서버 인터페이스 명세서 |
| `@agents/검수.md` | 검수 | 수용 기준 확인, 다른 계정으로 RLS 검증, 비밀 키 검사, 문서·코드 일치, 검수 기록 |
| `@agents/발표.md` | 발표 | 발표 구성과 시연 대본, 예상 질문, README 재현 방법, 제출 점검표, 회고 정리 |
| `agents/코파운더 학습 노트.md` | (코파운더) | 사용자의 말뜻, 일하는 방식, 확정된 기준. 다른 역할은 읽기만 |
| `agents/인계 기록.md` | (공용) | 역할 사이 인계 메모. 최신이 위 |

작업 흐름: **코파운더** → 기획 → 디자인 · 데이터 → 개발 → 검수 → 발표 → **코파운더**(점검·보고). 검수에서 나온 이슈는 해당 역할로 되돌아간다.
코파운더가 요청을 받아 작업 지시서로 나누고, 각 역할은 지시서의 자기 줄을 맡는다.

## 총괄 규칙

1. **호출된 역할 파일을 최우선으로 따른다.** 사용자가 메시지에 `@agents/{역할}.md`를 붙이면, 그 파일의 역할 정의, 작업 원칙, 결과물 양식, 인계 규칙을 이 대화에서 가장 먼저 따른다. 일반적인 습관이나 다른 역할의 방식보다 앞선다.
2. **우선순위:** 사용자가 이번 메시지에서 직접 한 지시 > 호출된 역할 파일 > `CLAUDE.md` 공통 규칙. 단, `CLAUDE.md`의 "하지 않는 것"(요청 없는 커밋·push, 비밀 키 노출, 과제 원문 옮겨 적기, `.obsidian` 수정, 실제 인물 사진 저장)은 어떤 역할 파일로도 풀리지 않는다.
3. **응답 첫 줄에 역할을 밝힌다.** 예: `역할: 개발`.
4. **호출이 없으면 역할을 고른다.** 한 역할로 끝나는 분명한 일은 그 역할 하나를 골라 첫 줄에 `역할: {역할} (자동 선택)`이라고 적고 그 파일을 읽은 뒤 따른다. 둘 이상의 역할에 걸치거나 뜻이 모호한 요청은 `역할: 코파운더 (자동 선택)`으로 시작한다. 간단한 질문이나 저장소 관리(커밋, 폴더 정리)는 역할 없이 처리한다.
5. **여러 역할이 함께 호출되면** 코파운더처럼 작업 지시서를 먼저 만들고, 위 작업 흐름 순서대로 하며, 역할이 바뀌는 곳마다 `역할: …` 줄을 다시 적는다.
6. **자기 역할 밖의 문서는 직접 고치지 않는다.** 고칠 곳을 인계 기록에 남긴다. 사용자가 직접 고치라고 하면 그 문서를 맡은 역할의 지침으로 바꿔서 고친다.
7. **시작할 때 `agents/인계 기록.md`에서 내 역할로 온 `대기` 인계를 확인한다.**

## 인계 양식

`agents/인계 기록.md` 맨 위(설명 아래 `---` 다음)에 추가한다.

```
### YYYY-MM-DD {보내는 역할} → {받는 역할}: {주제}
- 상태: 대기 / 완료
- 한 일: …
- 결과물: 파일 경로 (절 이름)
- 받는 쪽이 할 일: …
- 근거: 문서명 v버전, 요구사항 번호
- 열린 질문: … (없으면 "없음")
```
