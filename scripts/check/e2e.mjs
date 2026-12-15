// 12/13 모집·지원 흐름 점검 (로컬 프로덕션 서버). 환경 변수는 --env-file로 받는다
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.BASE ?? "http://localhost:3100";
const PW = process.env.SEED_PASSWORD;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const results = [];
const check = (name, ok, extra = "") => {
  results.push([ok ? "PASS" : "FAIL", name, extra]);
  console.log(ok ? "PASS" : "FAIL", name, extra);
};

const browser = await chromium.launch({ executablePath: "C:/Users/user/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe" });
async function session(email, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport, locale: "ko-KR" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", email, e.message));
  if (email) {
    await page.goto(`${BASE}/login`);
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', PW);
    await page.locator('form:has(input[name="email"]) button[type="submit"]').click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
  }
  return page;
}
const text = (p) => p.locator("main").innerText();

const stamp = Date.now().toString().slice(-5);
const TITLE = `점검용 본식 인물보정 ${stamp}`;

try {
  // ---------- 방문자: 목록 ----------
  const g = await session(null);
  await g.goto(`${BASE}/projects`);
  const total0 = await g.locator("main p", { hasText: /^총 / }).innerText();
  check("목록: 방문자가 본다", /총 \d+개/.test(total0), total0);
  await g.goto(`${BASE}/projects?shoot=iphone`);
  check("필터: 촬영 종류(아이폰)", (await text(g)).includes("아이폰 스냅 색감 통일"));
  await g.goto(`${BASE}/projects?q=${encodeURIComponent("배경 정리")}`);
  const t1 = await text(g);
  check("검색: 제목·설명", t1.includes("야외 스냅 인물보정과 배경 정리") && !t1.includes("아이폰 스냅 색감"));
  await g.goto(`${BASE}/projects?status=closed`);
  check("필터: 모집 마감만 → 결과 없음 안내", (await text(g)).includes("조건에 맞는 프로젝트가 없어요"));
  await g.goto(`${BASE}/projects?sort=budget`);
  const budgets = await g.locator("main ul li p.text-lg").allInnerTexts();
  const nums = budgets.map((b) => Number(b.replace(/\D/g, "")));
  check("정렬: 총단가 높은순", nums.every((n, i) => i === 0 || nums[i - 1] >= n), budgets.join(" "));
  await g.goto(`${BASE}/projects?min=300000&max=500000`);
  const t2 = await text(g);
  check("필터: 예산 범위", t2.includes("본식 스냅 인물보정 120장") && !t2.includes("아이폰 스냅 색감"));
  await g.goto(`${BASE}/projects/new`);
  check("등록: 방문자는 로그인으로", g.url().includes("/login"));

  // ---------- 작가: 등록 ----------
  const c = await session("client1@snappass.test");
  await c.goto(`${BASE}/projects/new`);
  await c.click("button:has-text('다음')");
  check("등록: 1단계 빈칸이면 못 넘어감", (await text(c)).includes("제목은 2자 이상"));
  await c.fill("#title", TITLE);
  await c.check('input[name="shoot_type"][value="ceremony"]');
  await c.fill("#description", "점검용 프로젝트입니다. 피부와 잡티 정리를 부탁드려요.");
  await c.click("button:has-text('다음')");
  await c.check('input[name="works"][value="retouch"]');
  await c.fill('input[name="qty_retouch"]', "60");
  await c.click("button:has-text('다음')");
  const s3 = await text(c);
  check("등록: 표준 작업일 계산 (60장 ÷ 30 = 2일)", s3.includes("표준 작업일 2일"), s3.match(/표준 작업일 \d+일/)?.[0]);
  await c.fill("#work_days", "1");
  await c.fill("#budget", "200000");
  const s3b = await text(c);
  check("등록: 짧은 작업일 할증 안내 (+20%)", s3b.includes("할증 +20%") && s3b.includes("240,000원"));
  await c.click("button:has-text('이전')");
  await c.click("button:has-text('이전')");
  check("등록: 단계를 오가도 입력 유지", (await c.inputValue("#title")) === TITLE);
  await c.click("button:has-text('다음')");
  await c.click("button:has-text('다음')");
  await c.fill("#work_days", "3");
  await c.click("button:has-text('등록하기')");
  await c.waitForURL(/\/me\/projects\?done=created/, { timeout: 15000 });
  check("등록: 내 프로젝트로 이동", (await text(c)).includes(TITLE));
  const pid = new URL(c.url()).searchParams.get("id");

  // ---------- 편집자 1: 권한, 지원 ----------
  const e1 = await session("editor1@snappass.test");
  await e1.goto(`${BASE}/projects/new`);
  check("등록: 편집자는 막힘", (await text(e1)).includes("작가만 쓸 수 있는 화면"));
  await e1.goto(`${BASE}/projects/${pid}`);
  const d1 = await text(e1);
  check("상세: 예상 수령액 (200,000 → 180,000)", d1.includes("180,000원"));
  check("상세: 지원자 0명", d1.includes("0명"));
  await e1.click("button:has-text('북마크')");
  await e1.waitForTimeout(800);
  await e1.click("button:has-text('지원하기')");
  await e1.fill('textarea[name="message"]', "본식 인물보정 4년 했습니다.");
  await e1.fill('input[name="amount"]', "150000");
  await e1.click("form button:has-text('제출하기')");
  await e1.click("[role=alertdialog] button:has-text('제출하기')");
  await e1.waitForSelector("[role=alert]", { timeout: 10000 });
  check("지원: 예산보다 낮은 금액은 서버가 거부", (await e1.locator("[role=alert]").innerText()).includes("공개 예산"));
  await e1.fill('input[name="amount"]', "200000");
  await e1.click("form button:has-text('제출하기')");
  await e1.click("[role=alertdialog] button:has-text('제출하기')");
  await e1.waitForURL(/\/me\/applications/, { timeout: 15000 });
  check("지원: 내 지원 현황으로 이동", (await text(e1)).includes(TITLE));
  await e1.goto(`${BASE}/projects/${pid}`);
  check("지원: 중복 지원 막힘 (버튼이 지원 현황으로)", (await text(e1)).includes("이미 지원한 프로젝트예요"));
  await e1.goto(`${BASE}/me/bookmarks`);
  check("북마크: 저장됨", (await text(e1)).includes(TITLE));

  // 중복 지원을 서버 함수로 직접 시도
  const sb1 = createClient(url, key, { auth: { persistSession: false } });
  await sb1.auth.signInWithPassword({ email: "editor1@snappass.test", password: PW });
  const dup = await sb1.rpc("apply_to_project", { p_project_id: pid, p_message: "다시", p_amount: 200000 });
  check("지원: 중복 지원 서버 거부", !!dup.error, dup.error?.message);

  // ---------- 편집자 2: 지원 ----------
  const e2 = await session("editor2@snappass.test");
  await e2.goto(`${BASE}/projects/${pid}`);
  await e2.click("button:has-text('지원하기')");
  await e2.fill('textarea[name="message"]', "필름톤 보정 자신 있어요.");
  await e2.fill('input[name="amount"]', "250000");
  await e2.fill('textarea[name="amount_reason"]', "역광 컷이 많을 것 같아요");
  await e2.click("form button:has-text('제출하기')");
  await e2.click("[role=alertdialog] button:has-text('제출하기')");
  await e2.waitForURL(/\/me\/applications/, { timeout: 15000 });
  check("지원: 편집자 2 (예산보다 높게 + 이유)", (await text(e2)).includes(TITLE));

  // RLS: 편집자 2는 편집자 1의 지원서를 못 본다
  const sb2 = createClient(url, key, { auth: { persistSession: false } });
  await sb2.auth.signInWithPassword({ email: "editor2@snappass.test", password: PW });
  const { data: seen } = await sb2.from("applications").select("editor_id").eq("project_id", pid);
  check("RLS: 남의 지원서는 안 보임 (APP-09)", seen.length === 1, `${seen.length}건`);
  const hack = await sb2.rpc("update_project", { p_project_id: pid, p: { title: "남이 바꾼 제목" } });
  check("권한: 남의 프로젝트 수정 거부 (PRJ-08)", !!hack.error, hack.error?.message);
  const hack2 = await sb2.from("projects").update({ budget: 1 }).eq("id", pid).select();
  check("권한: 테이블 직접 수정 막힘", !!hack2.error || (hack2.data ?? []).length === 0, hack2.error?.message ?? "0행");

  // ---------- 작가: 알림, 지원자 관리, 수락 ----------
  await c.goto(`${BASE}/`);
  const badge = await c.locator("header [aria-label^='안 읽은 알림']").innerText().catch(() => "0");
  check("알림: 헤더에 안 읽은 수 (NTF-04)", Number(badge) >= 2, badge);
  await c.goto(`${BASE}/notifications`);
  check("알림: 새 지원 알림", (await text(c)).includes(`「${TITLE}」에 새 지원이 왔어요`));
  await c.locator("main li button", { hasText: TITLE }).first().click();
  await c.waitForURL(/\/applications/, { timeout: 15000 });
  check("알림: 누르면 지원자 관리로 (NTF-03)", c.url().includes(`/me/projects/${pid}/applications`));
  const a1 = await text(c);
  check("지원자 관리: 두 명과 이유가 보임", a1.includes("이편집") && a1.includes("박편집") && a1.includes("역광 컷"));
  check("지원자 관리: 사업자 유형 배지", a1.includes("간이과세자") && a1.includes("비사업자"));
  const card1 = c.locator("main li", { hasText: "이편집" }).filter({ has: c.locator("button:has-text('수락하기')") });
  await card1.locator("button:has-text('수락하기')").click();
  check("수락: 경고 문구 (APP-12)", (await card1.innerText()).includes("되돌릴 수 없어요"));
  await card1.locator("button:has-text('이 조건으로 수락하기')").click();
  await c.waitForURL(/done=accepted/, { timeout: 15000 });
  const a2 = await text(c);
  check("수락: 나머지 자동 거절 (APP-14)", a2.includes("수락됨") && a2.includes("다른 지원자와 진행하게 됐어요"));

  // ---------- 편집자 결과 ----------
  await e2.goto(`${BASE}/me/applications`);
  check("편집자 2: 거절 이유 표시", (await text(e2)).includes("다른 지원자와 진행하게 됐어요"));
  await e2.goto(`${BASE}/notifications`);
  check("편집자 2: 자동 거절 알림", (await text(e2)).includes("다른 지원자와 진행하게 됐어요"));
  await e1.goto(`${BASE}/me/applications`);
  check("편집자 1: 계약서 보고 서명하기 버튼 (조건 그대로 → 계약서)", (await text(e1)).includes("계약서 보고 서명하기"));
  await e1.goto(`${BASE}/notifications`);
  check("편집자 1: 수락 알림", (await text(e1)).includes("지원이 수락됐어요. 계약서에 서명해 주세요"));
  await e1.click("button:has-text('모두 읽음')");
  await e1.waitForTimeout(1500);
  await e1.goto(`${BASE}/notifications`);
  check("알림: 모두 읽음 (NTF-05)", (await e1.locator("button:has-text('모두 읽음')").count()) === 0);

  await c.goto(`${BASE}/projects/${pid}`);
  check("공개 상세: 작가 본인은 계약 대기로 보임", (await text(c)).includes("계약 대기"));
  await g.goto(`${BASE}/projects/${pid}`);
  check("공개 상세: 방문자는 모집 마감으로 (SRCH-07)", (await text(g)).includes("모집이 끝난 프로젝트예요"));

  // ---------- 마감 (PRJ-12) ----------
  const TITLE2 = `점검용 마감 시험 ${stamp}`;
  const sbc = createClient(url, key, { auth: { persistSession: false } });
  await sbc.auth.signInWithPassword({ email: "client1@snappass.test", password: PW });
  const { data: pid2 } = await sbc.rpc("create_project", {
    p: { title: TITLE2, description: "마감 처리 점검용 프로젝트예요.", shoot_type: "outdoor", budget: 100000, work_days: 3, recruit_end_at: new Date(Date.now() + 3 * 86400000).toISOString(), works: [{ work_type: "retouch", quantity: 10 }] },
  });
  await sb2.rpc("apply_to_project", { p_project_id: pid2, p_message: "지원합니다", p_amount: 100000 });
  await c.goto(`${BASE}/me/projects`);
  const row = c.locator("main li", { hasText: TITLE2 });
  check("내 프로젝트: 지원이 있으면 삭제 대신 취소", (await row.innerText()).includes("취소하기") && !(await row.innerText()).includes("삭제하기"));
  await row.locator("button:has-text('마감하기')").click();
  await row.locator("[role=alertdialog] button:has-text('마감하기')").click();
  await c.waitForURL(/done=closed/, { timeout: 15000 });
  await e2.goto(`${BASE}/me/applications`);
  check("마감: 남은 지원 거절 + 이유 (PRJ-12)", (await e2.locator("main li", { hasText: TITLE2 }).innerText()).includes("모집이 마감됐어요"));

  // ---------- 수정 잠금 (PRJ-09) ----------
  await c.goto(`${BASE}/projects/${pid2}/edit`);
  check("수정: 모집 중이 아니면 막힘", (await text(c)).includes("모집 중인 프로젝트만"));

  // ---------- 모바일 목록 ----------
  const m = await session(null, { width: 375, height: 800 });
  await m.goto(`${BASE}/projects`);
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check("모바일 375px: 가로 넘침 없음", !overflow);
  await m.screenshot({ path: "shot-mobile-list.png", fullPage: true });
  await g.goto(`${BASE}/projects`);
  await g.screenshot({ path: "shot-list.png", fullPage: true });
  await e1.goto(`${BASE}/projects/${pid}`);
  await e1.screenshot({ path: "shot-detail.png", fullPage: true });
  await c.goto(`${BASE}/projects/new`);
  await c.screenshot({ path: "shot-new.png", fullPage: true });

  console.log("IDS", pid, pid2);
} catch (e) {
  console.log("ERROR", e.message);
  check("실행 중 오류 없음", false, e.message.split("\n")[0]);
} finally {
  await browser.close();
  const fail = results.filter((r) => r[0] === "FAIL").length;
  console.log(`\n${results.length - fail}/${results.length} 통과`);
}
