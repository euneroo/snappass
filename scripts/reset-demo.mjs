// 시연 데이터 되돌리기: npm run reset:demo          → 무엇을 바꿀지 보여주기만 한다
//                      npm run reset:demo -- --yes → 실제로 되돌린 뒤 seed:demo를 다시 돌린다
// 리허설·발표 전에 시연 대본(발표 구성 6장)의 시작 상태로 맞춘다.
// - "본식 스냅 인물보정 120장": 지원자 3명이 검토 중인 모집 상태 (수락·계약·결제를 했으면 지우고 다시 만든다)
// - "본식 하객 스냅 인물보정 50장": 원본을 받은 작업 중 (납품을 지운다)
// - "스튜디오 리허설 인물보정 50장": 1차 납품, 검토 중 (승인·정산·리뷰·수정 요청을 지운다)
// - 시연 1~3번에서 생긴 새 계정(@snappass.test 중 고정 계정이 아닌 것)과 그 계정·고정 계정의 새 프로젝트를 지운다
// - 고정 테스트 계정의 알림은 모두 읽음으로, 지운 프로젝트·계약으로 가는 알림은 지운다
// 건드리는 것은 @snappass.test 계정의 데이터뿐이다. 다른 계정(코치님 테스트 데이터 등)은 읽지도 바꾸지도 않는다.
// 비밀 키와 테스트 비밀번호는 .env.local에서 읽는다.
import { createClient } from "@supabase/supabase-js";
import { spawnSync } from "node:child_process";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const password = process.env.SEED_PASSWORD;
if (!url || !publishable || !secret || !password) {
  console.error(".env.local에 NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SEED_PASSWORD가 모두 있어야 해요");
  process.exit(1);
}
const YES = process.argv.includes("--yes");
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const kst = (day, time = "23:59") => new Date(`${day}T${time}:00+09:00`).toISOString();

const FIXED = ["client1@snappass.test", "client2@snappass.test", "editor1@snappass.test", "editor2@snappass.test", "editor3@snappass.test"];
// seed:accounts와 seed:demo가 만드는 프로젝트. 이 밖의 테스트 계정 프로젝트는 시연·점검 중에 생긴 것으로 본다
const KEEP = new Set([
  "본식 스냅 인물보정 120장", "야외 스냅 인물보정과 배경 정리", "아이폰 스냅 색감 통일 300장", "스튜디오 촬영 인물보정 40장 (급함)",
  "야외 웨딩 스냅 인물보정 70장", "아이폰 본식 스냅 색감과 릴스 1편", "스튜디오 드레스 촬영 인물보정 60장", "본식 원판 인물보정 30장 (단체 사진)",
  "야외 스냅 1월 촬영분 인물보정 100장",
  "야외 스냅 인물보정 60장 (11월 촬영)", "본식 스냅 인물보정 90장 (10월 예식)", "아이폰 스냅 색감 통일 120장",
  "본식 하객 스냅 인물보정 50장", "스튜디오 리허설 인물보정 50장",
]);
const MAIN = "본식 스냅 인물보정 120장";
const MAIN_SPEC = {
  title: MAIN,
  description: "본식 원판과 스냅 중 고른 120장입니다. 피부와 잡티 정리, 가벼운 체형 정리를 부탁드려요. 색감은 제가 맞춰 둡니다.",
  shoot_type: "ceremony", difficulty: "normal", budget: 450000, work_days: 5, revision_limit: 2,
  allow_portfolio: false, recruit_end_at: kst("2026-12-28"),
  works: [{ work_type: "retouch", quantity: 120 }],
}; // scripts/seed-accounts.mjs의 첫 예시 프로젝트와 같다 (마감일만 seed:demo처럼 발표 뒤로)

async function must(label, p) {
  const { data, error } = await p;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}
const plan = [];
const todo = (text, fn) => plan.push({ text, fn });

// ---------- 계정 ----------
const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
const testUsers = list.users.filter((u) => u.email?.endsWith("@snappass.test"));
const fixed = Object.fromEntries(testUsers.filter((u) => FIXED.includes(u.email)).map((u) => [u.email, u.id]));
const missing = FIXED.filter((e) => !fixed[e]);
if (missing.length) {
  console.error("고정 테스트 계정이 없어요:", missing.join(", "), "→ 먼저 npm run seed:accounts, npm run seed:demo");
  process.exit(1);
}
const extras = testUsers.filter((u) => !FIXED.includes(u.email));
const testIds = testUsers.map((u) => u.id);
const c1 = fixed["client1@snappass.test"];

// 프로젝트와 거기 딸린 거래 기록을 모두 지운다 (계약 쪽은 cascade가 없어 순서대로)
const removedIds = [];
async function deleteProject(p) {
  const contracts = await must("계약 읽기", admin.from("contracts").select("id").eq("project_id", p.id));
  const cids = contracts.map((c) => c.id);
  if (cids.length) {
    for (const t of ["reviews", "payouts", "deliveries", "payments"]) await must(`${t} 지우기`, admin.from(t).delete().in("contract_id", cids));
    await must("계약 지우기", admin.from("contracts").delete().in("id", cids));
  }
  await must("프로젝트 지우기", admin.from("projects").delete().eq("id", p.id)); // 작업·지원·북마크는 cascade
  removedIds.push(p.id, ...cids);
}

// 1. 새로 생긴 테스트 계정과 그 프로젝트
for (const u of extras) {
  const projects = await must("프로젝트 읽기", admin.from("projects").select("id, title").eq("client_id", u.id));
  todo(`계정 지우기 ${u.email}${projects.length ? ` (프로젝트 ${projects.length}개: ${projects.map((p) => p.title).join(", ")})` : ""}`, async () => {
    for (const p of projects) await deleteProject(p);
    await must("AI 견적 지우기", admin.from("ai_estimates").delete().eq("client_id", u.id));
    await must(`계정 지우기 ${u.email}`, admin.auth.admin.deleteUser(u.id)); // 프로필·지원·알림은 cascade
  });
}

// 2. 고정 계정의 새 프로젝트
const fixedProjects = await must("프로젝트 읽기", admin.from("projects").select("id, title, status, client_id").in("client_id", Object.values(fixed)));
for (const p of fixedProjects.filter((p) => !KEEP.has(p.title))) {
  todo(`프로젝트 지우기 "${p.title}" (${p.status})`, () => deleteProject(p));
}

// 3. 본식 120장: 지원자 3명이 모두 검토 중인 모집 상태여야 한다
const main = fixedProjects.find((p) => p.title === MAIN && p.client_id === c1);
if (main) {
  const apps = await must("지원 읽기", admin.from("applications").select("status").eq("project_id", main.id));
  const ready = main.status === "recruiting" && apps.length === 3 && apps.every((a) => a.status === "pending");
  if (!ready) {
    todo(`"${MAIN}" 지우고 다시 만들기 (지금 ${main.status}, 지원 ${apps.map((a) => a.status).join("·") || "없음"})`, async () => {
      await deleteProject(main);
      const c = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
      await must("client1 로그인", c.auth.signInWithPassword({ email: "client1@snappass.test", password }));
      await must(`"${MAIN}" 등록`, c.rpc("create_project", { p: MAIN_SPEC }));
    });
  }
} else {
  todo(`"${MAIN}" 새로 만들기 (없음)`, async () => {
    const c = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
    await must("client1 로그인", c.auth.signInWithPassword({ email: "client1@snappass.test", password }));
    await must(`"${MAIN}" 등록`, c.rpc("create_project", { p: MAIN_SPEC }));
  });
}

// 4·5. 진행 중 거래 두 건을 시연 단계로
async function dealOf(title) {
  const p = fixedProjects.find((x) => x.title === title && x.client_id === c1);
  if (!p) return null;
  const ct = await must("계약 읽기", admin.from("contracts").select("id").eq("project_id", p.id).neq("status", "cancelled").maybeSingle());
  if (!ct) return null;
  const [deliveries, reviews, payouts] = await Promise.all(
    ["deliveries", "reviews", "payouts"].map((t) => must(`${t} 읽기`, admin.from(t).select("*").eq("contract_id", ct.id))),
  );
  return { p, cid: ct.id, deliveries, reviews, payouts };
}

const guest = await dealOf("본식 하객 스냅 인물보정 50장");
if (!guest) console.log("! \"본식 하객 스냅 인물보정 50장\" 거래가 없어요. 이 단계는 건너뜁니다");
else if (guest.p.status !== "working" || guest.deliveries.length || guest.reviews.length || guest.payouts.length) {
  todo(`"본식 하객 스냅 인물보정 50장" → 작업 중 (지금 ${guest.p.status}, 납품 ${guest.deliveries.length}, 리뷰 ${guest.reviews.length})`, async () => {
    for (const t of ["reviews", "payouts", "deliveries"]) await must(`${t} 지우기`, admin.from(t).delete().eq("contract_id", guest.cid));
    await must("상태 작업 중", admin.from("projects").update({ status: "working" }).eq("id", guest.p.id));
  });
}

const studio = await dealOf("스튜디오 리허설 인물보정 50장");
if (!studio) console.log("! \"스튜디오 리허설 인물보정 50장\" 거래가 없어요. 이 단계는 건너뜁니다");
else {
  const first = studio.deliveries.find((d) => d.round === 1);
  const clean = studio.p.status === "reviewing" && studio.deliveries.length === 1 && first && !first.revision_request && !studio.reviews.length && !studio.payouts.length;
  if (!first) console.log("! \"스튜디오 리허설 인물보정 50장\"에 1차 납품이 없어요. seed:demo가 다시 만듭니다");
  if (!clean) {
    todo(`"스튜디오 리허설 인물보정 50장" → 1차 납품·검토 중 (지금 ${studio.p.status}, 납품 ${studio.deliveries.length}, 리뷰 ${studio.reviews.length}, 정산 ${studio.payouts.length})`, async () => {
      for (const t of ["reviews", "payouts"]) await must(`${t} 지우기`, admin.from(t).delete().eq("contract_id", studio.cid));
      await must("2차 이후 납품 지우기", admin.from("deliveries").delete().eq("contract_id", studio.cid).gt("round", 1));
      await must("수정 요청 지우기", admin.from("deliveries").update({ revision_request: null, revision_requested_at: null }).eq("contract_id", studio.cid));
      await must("상태", admin.from("projects").update({ status: first ? "reviewing" : "working" }).eq("id", studio.p.id));
    });
  }
}

// 6. 연결 안 된 AI 견적(등록 전에 받아 본 것)과 알림
const { count: loose } = await admin.from("ai_estimates").select("id", { count: "exact", head: true }).in("client_id", testIds).is("project_id", null);
if (loose) todo(`프로젝트에 연결 안 된 AI 견적 ${loose}건 지우기 (시간당 횟수 제한도 풀린다)`, () =>
  must("AI 견적 지우기", admin.from("ai_estimates").delete().in("client_id", testIds).is("project_id", null)));
const { count: unread } = await admin.from("notifications").select("id", { count: "exact", head: true }).in("user_id", Object.values(fixed)).is("read_at", null);
todo(`고정 테스트 계정 알림 정리 (안 읽은 ${unread ?? 0}건 읽음, 지운 프로젝트·계약 알림 삭제)`, async () => {
  for (const id of removedIds) await must("알림 지우기", admin.from("notifications").delete().in("user_id", testIds).like("link", `%${id}%`));
  await must("알림 읽음", admin.from("notifications").update({ read_at: new Date().toISOString() }).in("user_id", Object.values(fixed)).is("read_at", null));
});

// ---------- 실행 ----------
console.log(`테스트 계정 ${testUsers.length}개 (고정 ${FIXED.length}, 새 계정 ${extras.length})`);
for (const t of plan) console.log(" -", t.text);
if (!YES) {
  console.log("\n보기만 했어요. 실제로 되돌리려면: npm run reset:demo -- --yes");
  process.exit(0);
}
for (const t of plan) {
  await t.fn();
  console.log("완료", t.text);
}
console.log("\nseed:demo로 지원자·납품을 다시 채웁니다");
const r = spawnSync(process.execPath, ["--env-file=.env.local", "scripts/seed-demo.mjs"], { stdio: "inherit" });
if (r.status !== 0) process.exit(r.status ?? 1);
// seed:demo가 지원·납품하며 만든 알림도 읽음으로 (시연 4번에서 새 알림만 보이게)
await must("알림 읽음", admin.from("notifications").update({ read_at: new Date().toISOString() }).in("user_id", Object.values(fixed)).is("read_at", null));
console.log("되돌리기 끝");
