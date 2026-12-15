// 보정 비교·보정본 등록·프로필 사진·공개 프로필·AI 견적 상자 점검
import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
import { createRequire } from "node:module";
const sharp = createRequire("C:/snappass/package.json")("sharp");
import { writeFileSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3100";
const DIR = "C:/Users/user/AppData/Local/Temp/claude/s/543625354380/scratchpad/";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, PW = process.env.SEED_PASSWORD;
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const res = [];
const check = (n, ok, x = "") => { res.push(ok); console.log(ok ? "PASS" : "FAIL", n, x); };
const sb = async (email) => { const c = createClient(url, key, { auth: { persistSession: false } }); const r = await c.auth.signInWithPassword({ email, password: PW }); return [c, r.data.user.id]; };

// 시험용 사진: 4:5 그라데이션, 정사각형(비율 다름)
const img45 = DIR + "t45.jpg", imgSq = DIR + "tsq.jpg";
const grad = (w, h) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g"><stop offset="0" stop-color="#c96"/><stop offset="1" stop-color="#369"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="${w / 2}" cy="${h * 0.3}" r="${w / 8}" fill="#fdd"/></svg>`);
writeFileSync(img45, await sharp(grad(800, 1000)).jpeg().toBuffer());
writeFileSync(imgSq, await sharp(grad(800, 800)).jpeg().toBuffer());

const browser = await chromium.launch({ executablePath: "C:/Users/user/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe" });
async function session(email) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("PAGEERROR", e.message));
  if (!email) return page;
  await page.goto(`${BASE}/login`);
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', PW);
  await page.locator('form:has(input[name="email"]) button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
  return page;
}
const main = (p) => p.locator("main").innerText();

try {
  const [e1c, e1] = await sb("editor1@snappass.test");
  const [, e2] = await sb("editor2@snappass.test");
  const [cc] = await sb("client1@snappass.test");
  const { data: photos } = await admin.from("sample_photos").select("id, shoot_type").order("sort_order");
  const ceremony = photos.find((p) => p.shoot_type === "ceremony");

  // --- 방문자: /editors, /users ---
  const g = await session(null);
  await g.goto(`${BASE}/editors`);
  let t = await main(g);
  check("방문자 /editors 열림 (CMP-03)", t.includes("같은 원본, 편집자마다 다른 보정"));
  check("촬영 종류 탭 4개", (await g.locator('nav[aria-label="촬영 종류"] a').count()) === 4);
  check("편집자 목록에 3명 이상", /편집자 [3-9]명/.test(t), t.match(/편집자 \d+명/)?.[0]);
  check("AI 가상 인물 안내 문구", t.includes("AI로 만든 가상 인물"));
  await g.click('button:has-text("디테일 확대")');
  const tf = await g.locator("figure img").first().evaluate((el) => el.style.transform);
  check("디테일 확대 → 확대 적용 (CMP-04)", tf.startsWith("scale("), tf);
  await g.click('button:has-text("전체")');
  await g.goto(`${BASE}/editors?type=outdoor`);
  check("탭 이동: 야외", (await g.locator('nav[aria-label="촬영 종류"] a[aria-current="page"]').innerText()).includes("야외"));
  await g.goto(`${BASE}/users/${e1}`);
  t = await main(g);
  check("방문자 공개 프로필 (PRF-06)", t.includes("이편집") && t.includes("받은 리뷰") && t.includes("표준 원본 보정본"));
  check("공개 프로필에 이메일 없음", !t.includes("@snappass.test"));
  await g.goto(`${BASE}/users/not-a-uuid`);
  check("잘못된 주소 → 404", (await g.locator("body").innerText()).includes("404") || (await g.title()).includes("404"));

  // --- Storage 권한 ---
  const blob = new Blob([await sharp(grad(80, 100)).jpeg().toBuffer()], { type: "image/jpeg" });
  const other = await e1c.storage.from("sample-edits").upload(`${e2}/hack.jpg`, blob);
  check("남의 폴더에 보정본 올리기 거부", !!other.error, other.error?.message);
  const cli = await cc.storage.from("sample-edits").upload(`${(await cc.auth.getUser()).data.user.id}/x.jpg`, blob);
  check("작가는 보정본 버킷에 못 올림", !!cli.error, cli.error?.message);
  const ins = await e1c.from("sample_edits").insert({ sample_photo_id: ceremony.id, editor_id: e2, image_url: "https://x/y.jpg" });
  check("남의 이름으로 보정본 행 넣기 거부", !!ins.error, ins.error?.message);

  // --- 편집자: 프로필 사진, 보정본 ---
  const pe = await session("editor1@snappass.test");
  await pe.goto(`${BASE}/me`);
  t = await main(pe);
  check("내 프로필: 프로필 사진·보정본 구역", t.includes("프로필 사진") && t.includes("표준 원본 보정본") && t.includes("보정 비교에 공개돼요"));
  await pe.locator('section:has(h2:text("프로필 사진")) input[type=file]').setInputFiles(img45);
  await pe.waitForSelector("text=프로필 사진을 바꿨어요.", { timeout: 20000 });
  const { data: prof } = await admin.from("profiles").select("avatar_url").eq("id", e1).single();
  check("프로필 사진 저장 (PRF-04)", !!prof.avatar_url?.includes(`/avatars/${e1}/`), prof.avatar_url?.slice(-40));

  const slot = pe.locator('li:has(h3:text("본식 스냅"))');
  await slot.locator("input[type=file]").setInputFiles(imgSq);
  await pe.waitForTimeout(4000);
  const sqMsg = await slot.innerText();
  const previewExists = (await fetch(`${BASE}/samples/ceremony-preview.jpg`)).ok;
  if (previewExists) check("비율 다른 보정본 거부", sqMsg.includes("비율이 달라요"));
  else console.log("SKIP 비율 검사 (표준 원본 미리보기가 아직 없음)");
  const { data: before } = await admin.from("sample_edits").select("image_url").eq("editor_id", e1).eq("sample_photo_id", ceremony.id).maybeSingle();
  await slot.locator("input[type=file]").setInputFiles(img45);
  for (let i = 0; i < 40; i++) {
    const { data: cur } = await admin.from("sample_edits").select("image_url").eq("editor_id", e1).eq("sample_photo_id", ceremony.id).maybeSingle();
    if (cur && cur.image_url !== before?.image_url) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  if (before) {
    const p0 = before.image_url.split("/sample-edits/")[1].split("?")[0];
    const dir = p0.split("/").slice(0, -1).join("/");
    const { data: l0 } = await admin.storage.from("sample-edits").list(dir);
    check("시연용 보정본을 바꾸면 예전 파일 삭제", !l0.some((f) => `${dir}/${f.name}` === p0), p0);
  }
  const { data: ed } = await admin.from("sample_edits").select("image_url").eq("editor_id", e1).eq("sample_photo_id", ceremony.id).single();
  check("보정본 저장 (CMP-02)", !!ed?.image_url?.includes(`/sample-edits/${e1}/`));
  const firstUrl = ed.image_url;
  await pe.locator('li:has(h3:text("본식 스냅")) input[type=file]').setInputFiles(img45);
  for (let i = 0; i < 40; i++) {
    const { data: cur } = await admin.from("sample_edits").select("image_url").eq("editor_id", e1).eq("sample_photo_id", ceremony.id).single();
    if (cur.image_url !== firstUrl) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  const { data: ed2, count } = await admin.from("sample_edits").select("image_url", { count: "exact" }).eq("editor_id", e1).eq("sample_photo_id", ceremony.id);
  check("다시 올리면 교체 (한 행)", count === 1 && ed2[0].image_url !== firstUrl);
  const oldPath = firstUrl.split("/sample-edits/")[1];
  const { data: oldList } = await admin.storage.from("sample-edits").list(e1);
  check("예전 파일은 지움", !oldList.some((f) => `${e1}/${f.name}` === oldPath));

  await g.goto(`${BASE}/editors?type=ceremony`);
  check("보정 비교에 내 보정본이 보임", (await g.locator(`figure a[href="/users/${e1}"]`).count()) === 1);

  // --- 작가: 지원자 비교 (CMP-05) ---
  const { data: pid } = await cc.rpc("create_project", { p: { title: "점검용 보정 비교", description: "보정 비교 점검용 프로젝트예요.", shoot_type: "ceremony", budget: 300000, work_days: 4, revision_limit: 1, recruit_end_at: new Date(Date.now() + 5 * 86400000).toISOString(), works: [{ work_type: "retouch", quantity: 50 }] } });
  await e1c.rpc("apply_to_project", { p_project_id: pid, p_message: "지원", p_amount: 300000, p_days: 4 });
  const pc = await session("client1@snappass.test");
  await pc.goto(`${BASE}/me/projects/${pid}/applications`);
  t = await main(pc);
  check("지원자 관리에 보정본 비교 (CMP-05)", t.includes("지원자 보정본 비교") && (await pc.locator(`figure a[href="/users/${e1}"]`).count()) === 1);

  // --- 작가: AI 견적 상자 ---
  await pc.goto(`${BASE}/projects/new`);
  await pc.fill('input[name="title"]', "점검용 AI 견적");
  await pc.locator('input[name="shoot_type"][value="ceremony"]').check();
  await pc.fill('textarea[name="description"]', "본식 사진 인물보정을 맡기려고 해요. 피부 정리와 얼굴선 정리가 필요해요.");
  await pc.click('button:has-text("다음")');
  await pc.locator('input[name="works"][value="retouch"]').check();
  await pc.fill('input[name="qty_retouch"]', "80");
  await pc.click('button:has-text("다음")');
  check("3단계 AI 견적 상자 보임 (AI-01)", await pc.locator("#ai-title").isVisible());
  await pc.click('button:has-text("AI 견적 보기")');
  await pc.waitForFunction(() => !document.body.innerText.includes("견적 내는 중"), null, { timeout: 60000 });
  t = await main(pc);
  const hasKey = !!process.env.AI_GATEWAY_API_KEY;
  if (hasKey) {
    check("AI 견적 결과 (AI-02)", t.includes("합계") && t.includes("근거"), t.match(/합계 [\d,]+원/)?.[0]);
    await pc.click('button:has-text("예산에 반영")');
    const b = await pc.inputValue('input[name="budget"]');
    check("예산에 반영 (AI-05)", b.length > 0, b);
    await pc.screenshot({ path: DIR + "shot-ai.png", fullPage: true });
  } else {
    check("키 없을 때 안내 문구 (화면이 깨지지 않음)", t.includes("AI 견적을 받지 못했어요"));
  }

  await g.goto(`${BASE}/editors?type=ceremony`);
  await g.screenshot({ path: DIR + "shot-editors.png", fullPage: true });
  await pe.goto(`${BASE}/me`);
  await pe.screenshot({ path: DIR + "shot-me.png", fullPage: true });
} catch (e) {
  console.log("ERROR", e.message);
  res.push(false);
}
await browser.close();
console.log(`\n${res.filter(Boolean).length}/${res.length} 통과`);
