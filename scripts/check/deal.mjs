// 12/14 거래 흐름 점검: 서명 → (결제 승인은 서버 함수로 대신) → 납품 → 수정 요청 → 재납품 → 승인 → 정산 → 리뷰
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.BASE ?? "http://localhost:3100";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, PW = process.env.SEED_PASSWORD;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const res = [];
const check = (n, ok, x = "") => { res.push(ok); console.log(ok ? "PASS" : "FAIL", n, x); };
const sb = async (email) => { const c = createClient(url, key, { auth: { persistSession: false } }); await c.auth.signInWithPassword({ email, password: PW }); return c; };

const browser = await chromium.launch({ executablePath: "C:/Users/user/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe" });
async function session(email) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', PW);
  await page.locator('form:has(input[name="email"]) button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
  return page;
}
const main = (p) => p.locator("main").innerText();

try {
  const c = await sb("client1@snappass.test"), e1 = await sb("editor1@snappass.test"), e2 = await sb("editor2@snappass.test");
  const { data: pid } = await c.rpc("create_project", { p: { title: "점검용 거래 흐름", description: "거래 흐름 점검용 프로젝트예요.", shoot_type: "ceremony", budget: 300000, work_days: 4, revision_limit: 1, recruit_end_at: new Date(Date.now() + 5 * 86400000).toISOString(), works: [{ work_type: "retouch", quantity: 50 }] } });
  const { data: appId } = await e1.rpc("apply_to_project", { p_project_id: pid, p_message: "지원", p_amount: 300000, p_days: 4 });
  const { data: cid } = await c.rpc("accept_application", { p_application_id: appId, p_amount: 300000, p_days: 4 });
  check("수락 → 계약서", !!cid);

  const pc = await session("client1@snappass.test");
  const pe = await session("editor1@snappass.test");
  const p2 = await session("editor2@snappass.test");

  // RLS: 제3자
  await p2.goto(`${BASE}/deals/${cid}`);
  check("제3자는 거래 상세를 못 봄 (CTR-06)", (await p2.locator("body").innerText()).includes("404") || (await p2.title()).includes("404") || !(await p2.locator("body").innerText()).includes("점검용 거래 흐름"));

  // 계약서 내용
  await pc.goto(`${BASE}/deals/${cid}`);
  const t0 = await main(pc);
  check("계약서: 조건과 조항 (CTR-01)", t0.includes("300,000원") && t0.includes("저작권") && t0.includes("초상권") && t0.includes("포트폴리오"));
  check("지금 할 일: 서명하기", t0.includes("서명해 주세요"));
  check("서명 버튼은 동의 전 비활성", await pc.locator("button:has-text('서명하기')").isDisabled());
  await pc.check("main input[type=checkbox]");
  await pc.click("button:has-text('서명하기')");
  await pc.waitForURL(/done=signed/);
  check("작가 서명 후 편집자 기다림", (await main(pc)).includes("편집자 서명을 기다리고 있어요"));

  // 결제 전 결제 시도 (PAY-01)
  const early = await c.rpc("start_payment", { p_contract_id: cid });
  check("양측 서명 전 결제 거부 (PAY-01)", !!early.error, early.error?.message);

  await pe.goto(`${BASE}/deals/${cid}`);
  await pe.check("main input[type=checkbox]");
  await pe.click("button:has-text('서명하기')");
  await pe.waitForURL(/done=signed/);
  check("편집자 서명 → 결제 기다림", (await main(pe)).includes("작가의 결제를 기다리고"));

  // 체결 후 취소 불가 (CTR-03)
  const cancelAfter = await c.rpc("cancel_deal", { p_project_id: pid });
  check("체결 후 취소 거부 (CTR-03)", !!cancelAfter.error, cancelAfter.error?.message);

  await pc.goto(`${BASE}/deals/${cid}`);
  check("작가: 결제하기 버튼", (await main(pc)).includes("결제하기"));
  await pc.goto(`${BASE}/deals/${cid}/pay`);
  const tp = await main(pc);
  check("결제 화면: 원천징수 안내 3.3% 예상 9,900원 (TAX-01)", tp.includes("3.3%") && tp.includes("9,900원") && tp.includes("세무사"));
  await pe.goto(`${BASE}/deals/${cid}/pay`);
  check("결제 화면: 편집자는 막힘", (await main(pe)).includes("작가만 쓸 수 있는"));

  // 금액 조작 (PAY-03): 주문을 만들고 금액을 바꿔 성공 주소로 들어간다
  const { data: order } = await c.rpc("start_payment", { p_contract_id: cid });
  const o = order[0];
  await pc.goto(`${BASE}/deals/${cid}/pay/success?paymentKey=fake&orderId=${o.order_id}&amount=1000`);
  check("금액 조작 → 승인 안 함 (PAY-03)", (await main(pc)).includes("결제 금액이 계약 금액과 달라"));
  const { data: afterTamper } = await admin.from("payments").select("status").eq("order_id", o.order_id).single();
  check("조작한 주문은 실패로 기록", afterTamper.status === "failed");
  const direct = await c.rpc("confirm_payment", { p_order_id: o.order_id, p_payment_key: "x", p_amount: 300000 });
  check("결제 완료를 작가가 직접 저장 못 함", !!direct.error, direct.error?.message);

  // 토스 승인 대신: 새 주문 → 서비스 키로 confirm_payment (승인 후 저장과 같은 경로)
  const { data: order2 } = await c.rpc("start_payment", { p_contract_id: cid });
  const bad = await admin.rpc("confirm_payment", { p_order_id: order2[0].order_id, p_payment_key: "test_key_1", p_amount: 299000 });
  check("DB도 금액 다르면 거부", !!bad.error, bad.error?.message);
  const ok = await admin.rpc("confirm_payment", { p_order_id: order2[0].order_id, p_payment_key: "test_key_1", p_amount: 300000, p_method: "카드" });
  const again = await admin.rpc("confirm_payment", { p_order_id: order2[0].order_id, p_payment_key: "test_key_1", p_amount: 300000, p_method: "카드" });
  check("결제 저장 + 같은 결제 다시 저장해도 안전 (PAY-06)", !ok.error && !again.error);
  const { data: proj } = await admin.from("projects").select("status").eq("id", pid).single();
  check("결제 완료 → 작업 중 (PAY-07)", proj.status === "working");

  await pc.goto(`${BASE}/me/payments`);
  const tpay = await main(pc);
  check("결제 내역: 완료와 실패, 원천징수 한 줄 (PAY-08, TAX-03)", tpay.includes("결제 완료") && tpay.includes("실패") && tpay.includes("예상 원천징수 9,900원"));

  // 원본 링크 (규칙 19-1~19-3)
  await pe.goto(`${BASE}/deals/${cid}`);
  const waitText = await main(pe);
  check("원본 전: 편집자는 기다림, 납품 칸 없음 (19-2)", waitText.includes("원본 사진 링크를 보내면") && !waitText.includes("납품하기"));
  check("원본 전: 납기 미정 (19-3)", waitText.includes("원본 링크를 받으면 정해져요"));
  const early2 = await e1.rpc("submit_delivery", { p_contract_id: cid, p_file_url: "https://drive.google.com/x" });
  check("원본 전 납품 DB 거부", !!early2.error, early2.error?.message);
  await pc.goto(`${BASE}/deals/${cid}`);
  await pc.fill('main input[type=url]', "https://drive.google.com/drive/folders/originals1");
  await pc.click("button:has-text('원본 링크 보내기')");
  await pc.waitForURL(/done=originals/);
  check("작가: 원본 링크 보냄", (await main(pc)).includes("원본 링크를 보냈어요"));
  const { data: first } = await admin.from("contracts").select("originals_shared_at, snapshot").eq("id", cid).single();
  check("계약서 조항: 원본 늦으면 다시 셈 (19-3)", first.snapshot.clauses[0].includes("다시 셉니다"));
  await c.rpc("share_originals", { p_contract_id: cid, p_url: "https://drive.google.com/drive/folders/originals2" });
  const { data: second } = await admin.from("contracts").select("originals_url, originals_shared_at").eq("id", cid).single();
  check("링크 바꿔도 받은 시각 그대로 (19-3)", second.originals_url.endsWith("originals2") && second.originals_shared_at === first.originals_shared_at);

  // 납품
  await pe.goto(`${BASE}/deals/${cid}`);
  check("편집자: 납품하기 + 납기 표시", (await main(pe)).includes("납품하기") && (await main(pe)).includes("납기"));
  await pe.fill('main input[type=url]', "drive.google.com/abc");
  await pe.click("button:has-text('납품하기')");
  await pe.waitForSelector("main [role=alert]");
  check("납품: https 아니면 거부", (await pe.locator("main [role=alert]").innerText()).includes("https://"));
  await pe.fill('main input[type=url]', "https://drive.google.com/drive/folders/test1");
  await pe.fill("main textarea", "1차 결과물이에요.");
  await pe.click("button:has-text('납품하기')");
  await pe.waitForURL(/done=delivered/);
  check("납품 → 기록", (await main(pe)).includes("1차"));

  // 수정 요청 (1회 한도)
  await pc.goto(`${BASE}/deals/${cid}`);
  await pc.click("button:has-text('수정 요청하기')");
  await pc.fill("main textarea", "피부 톤을 조금 더 밝게 해 주세요.");
  await pc.click("button:has-text('수정 요청 보내기')");
  await pc.waitForURL(/done=revision/);
  check("수정 요청 → 작업 중으로", (await main(pc)).includes("편집자가 작업하고 있어요"));
  await pe.goto(`${BASE}/deals/${cid}`);
  await pe.fill('main input[type=url]', "https://drive.google.com/drive/folders/test2");
  await pe.click("button:has-text('납품하기')");
  await pe.waitForURL(/done=delivered/);
  await pc.goto(`${BASE}/deals/${cid}`);
  const t3 = await main(pc);
  check("수정 횟수 다 쓰면 요청 버튼 없음 (DLV-02)", t3.includes("수정 요청 횟수를 다 썼어요") && t3.includes("2차"));
  const over = await c.rpc("request_revision", { p_contract_id: cid, p_request: "한 번 더" });
  check("초과 수정 요청 서버 거부", !!over.error, over.error?.message);
  const notMine = await e1.rpc("approve_completion", { p_contract_id: cid });
  check("편집자는 승인 못 함 (STL-01)", !!notMine.error, notMine.error?.message);

  // 승인
  await pc.click("button:has-text('승인하기')");
  check("승인 확인: 정산액 270,000원", (await main(pc)).includes("270,000원"));
  await pc.locator("[role=alertdialog] button:has-text('승인하기')").click();
  await pc.waitForURL(/done=approved/);
  const { data: po } = await admin.from("payouts").select("gross_amount, fee_amount, net_amount, withholding_amount, status").eq("contract_id", cid).single();
  check("정산: 수수료 10%, 원천징수 0원 (STL-02)", po.fee_amount === 30000 && po.net_amount === 270000 && po.withholding_amount === 0 && po.status === "paid", JSON.stringify(po));
  await pe.goto(`${BASE}/me/payments`);
  check("편집자 정산 내역", (await main(pe)).includes("270,000원"));

  // 리뷰
  await pc.goto(`${BASE}/deals/${cid}`);
  await pc.click("button[aria-label='5점']");
  await pc.click("button:has-text('보정 완성도')");
  await pc.fill("main textarea", "꼼꼼하게 잘 해 주셨어요.");
  await pc.click("button:has-text('리뷰 남기기')");
  await pc.waitForURL(/done=reviewed/);
  check("작가 리뷰", (await main(pc)).includes("꼼꼼하게"));
  const dupRev = await c.rpc("write_review", { p_contract_id: cid, p_rating: 1, p_content: "다시" });
  check("리뷰는 한 번만 (REV-03)", !!dupRev.error, dupRev.error?.message);
  await pe.goto(`${BASE}/deals/${cid}`);
  check("편집자 쪽 태그 (명확한 요청)", (await main(pe)).includes("명확한 요청"));

  // 서명 전 취소 (CTR-04): 새 거래에서 편집자가 취소 → 재모집
  const { data: pid2 } = await c.rpc("create_project", { p: { title: "점검용 취소 흐름", description: "취소 흐름 점검용 프로젝트예요.", shoot_type: "outdoor", budget: 100000, work_days: 3, recruit_end_at: new Date(Date.now() + 5 * 86400000).toISOString(), works: [{ work_type: "retouch", quantity: 10 }] } });
  const { data: app2 } = await e2.rpc("apply_to_project", { p_project_id: pid2, p_message: "지원", p_amount: 100000, p_days: 3 });
  const { data: cid2 } = await c.rpc("accept_application", { p_application_id: app2, p_amount: 100000, p_days: 3 });
  await p2.goto(`${BASE}/deals/${cid2}`);
  await p2.click("button:has-text('거래 취소')");
  await p2.click("[role=alertdialog] button:has-text('거래 취소하기')");
  await p2.waitForURL(/\/me\/applications/);
  const { data: proj2 } = await admin.from("projects").select("status").eq("id", pid2).single();
  check("편집자 서명 전 취소 → 다시 모집 중 (CTR-04)", proj2.status === "recruiting");
  await pc.goto(`${BASE}/me/projects`);
  check("내 프로젝트: 거래 보기 버튼", (await pc.locator("main li", { hasText: "점검용 거래 흐름" }).innerText()).includes("거래 보기"));

  await pc.goto(`${BASE}/deals/${cid}`);
  await pc.screenshot({ path: "shot-deal.png", fullPage: true });
} catch (e) {
  console.log("ERROR", e.message.split("\n")[0]);
  res.push(false);
} finally {
  await browser.close();
  console.log(`${res.filter(Boolean).length}/${res.length} 통과`);
}
