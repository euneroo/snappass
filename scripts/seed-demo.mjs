// 시연 데이터 채우기: npm run seed:demo  (먼저 npm run seed:accounts)
// 발표(12/21) 시연이 실제 서비스처럼 보이도록, 모든 단계를 서버 함수(rpc)로 실제 거래 순서대로 만든다.
// - 작가 2번째 계정(client2), 모집 중 프로젝트 추가, 모집 마감일을 발표 뒤로
// - 완료 거래 3건(결제·원본·납품·승인·정산·서로 리뷰) → 편집자 별점이 채워진다
// - "본식 스냅 인물보정 120장"에 편집자 3명 지원 → 시연에서 보정본 비교 후 수락
// - 점검용 거래 2건 이름 바꾸고, 하나는 원본 받은 작업 중, 하나는 1차 납품(검토 중)까지
// 여러 번 실행해도 된다 (제목으로 이미 있는지 보고 건너뛴다). 결제는 토스 대신 서버 키로 승인 함수를 부른다(테스트 데이터).
// 비밀 키와 테스트 비밀번호는 .env.local에서 읽는다.
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const secret = process.env.SUPABASE_SECRET_KEY;
const password = process.env.SEED_PASSWORD;
if (!url || !publishable || !secret || !password) {
  console.error(".env.local에 NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, SEED_PASSWORD가 모두 있어야 해요");
  process.exit(1);
}
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

// 한국 시간 날짜 + 시각 → ISO
const kst = (day, time = "23:59") => new Date(`${day}T${time}:00+09:00`).toISOString();

async function signIn(email) {
  const c = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email} 로그인 실패: ${error.message} (먼저 npm run seed:accounts)`);
  c.uid = data.user.id;
  return c;
}
async function must(label, p) {
  const { data, error } = await p;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

// ---------- 작가 2번째 계정 ----------
async function ensureClient2() {
  const email = "client2@snappass.test";
  const { data: list } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  if (!list.users.find((u) => u.email === email)) {
    await must("client2 만들기", admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: "정작가" } }));
    console.log("만듦", email);
  }
  const c = await signIn(email);
  const { data: me } = await c.from("profiles").select("role").eq("id", c.uid).single();
  if (!me.role) await must("client2 역할", c.rpc("set_my_role", { p_role: "client" }));
  await must("client2 프로필", c.from("client_profiles").update({ studio_name: "한결스튜디오 (시연용)", main_shoot_type: "outdoor", business_type: "simplified" }).eq("user_id", c.uid));
  await must("client2 소개", c.from("profiles").update({ bio: "야외·아이폰 스냅을 주로 찍어요. 색감은 직접 맞추고 인물보정을 맡깁니다." }).eq("id", c.uid));
  return c;
}

async function projectByTitle(c, title) {
  const { data } = await c.from("projects").select("id, status, recruit_end_at").eq("client_id", c.uid).eq("title", title).is("deleted_at", null).maybeSingle();
  return data;
}

// ---------- 완료 거래 하나 (실제 순서대로) ----------
async function completedDeal(client, editor, spec) {
  if (await projectByTitle(client, spec.title)) return console.log("있음(완료 거래)", spec.title);
  const days = spec.work_days;
  // 모집 마감일은 앞으로여야 등록된다. 수락하면 모집이 끝나므로 날짜는 화면에 크게 남지 않는다
  const pid = await must("등록", client.rpc("create_project", { p: { ...spec, recruit_end_at: kst("2026-12-31") } }));
  const appId = await must("지원", editor.rpc("apply_to_project", { p_project_id: pid, p_message: spec.applyMessage, p_amount: spec.budget, p_days: days }));
  const cid = await must("수락", client.rpc("accept_application", { p_application_id: appId, p_amount: spec.budget, p_days: days }));
  await must("작가 서명", client.rpc("sign_contract", { p_contract_id: cid }));
  await must("편집자 서명", editor.rpc("sign_contract", { p_contract_id: cid }));
  const [order] = await must("결제 시작", client.rpc("start_payment", { p_contract_id: cid }));
  await must("결제 승인", admin.rpc("confirm_payment", { p_order_id: order.order_id, p_payment_key: `demo_${order.order_id}`, p_amount: order.amount, p_method: "간편결제" }));
  await must("원본 링크", client.rpc("share_originals", { p_contract_id: cid, p_url: "https://drive.google.com/drive/folders/demo-originals" }));
  await must("1차 납품", editor.rpc("submit_delivery", { p_contract_id: cid, p_file_url: "https://drive.google.com/drive/folders/demo-result-1", p_message: "1차 결과물이에요. 피부결은 살리고 잡티 위주로 정리했어요." }));
  if (spec.revision) {
    await must("수정 요청", client.rpc("request_revision", { p_contract_id: cid, p_request: spec.revision }));
    await must("2차 납품", editor.rpc("submit_delivery", { p_contract_id: cid, p_file_url: "https://drive.google.com/drive/folders/demo-result-2", p_message: "말씀하신 부분 반영했어요." }));
  }
  await must("완료 승인", client.rpc("approve_completion", { p_contract_id: cid }));
  await must("작가 리뷰", client.rpc("write_review", { p_contract_id: cid, ...spec.clientReview }));
  await must("편집자 리뷰", editor.rpc("write_review", { p_contract_id: cid, ...spec.editorReview }));
  console.log("완료 거래", spec.title);
}

// ---------- 시작 ----------
const c1 = await signIn("client1@snappass.test");
const c2 = await ensureClient2();
const e1 = await signIn("editor1@snappass.test"); // 이편집
const e2 = await signIn("editor2@snappass.test"); // 박편집
const e3 = await signIn("editor3@snappass.test"); // 최편집

// 1. 기존 예시 프로젝트: 모집 마감일을 발표 뒤로 (모집 중일 때만 바꿀 수 있다)
const extend = {
  "본식 스냅 인물보정 120장": "2026-12-28",
  "야외 스냅 인물보정과 배경 정리": "2026-12-26",
  "스튜디오 촬영 인물보정 40장 (급함)": "2026-12-23",
};
for (const [title, day] of Object.entries(extend)) {
  const p = await projectByTitle(c1, title);
  if (!p) continue;
  if (p.status !== "recruiting") { console.log("모집 중 아님, 그대로", title, p.status); continue; }
  if (new Date(p.recruit_end_at) >= new Date(kst(day))) continue;
  await must(`마감일 ${title}`, c1.rpc("update_project", { p_project_id: p.id, p: { recruit_end_at: kst(day) } }));
  console.log("마감일 연장", title, day);
}

// 2. 새 모집 프로젝트 (작가 2)
const newProjects = [
  {
    title: "야외 웨딩 스냅 인물보정 70장",
    description: "한강 공원에서 해 질 무렵 찍은 70장입니다. 피부 정리와 드레스 주름 정리를 부탁드려요. 색감은 제가 맞춰 둔 톤을 유지해 주세요.",
    shoot_type: "outdoor", difficulty: "normal", budget: 350000, work_days: 4, revision_limit: 2,
    allow_portfolio: true, recruit_end_at: kst("2026-12-27"),
    works: [{ work_type: "retouch", quantity: 70 }],
  },
  {
    title: "아이폰 본식 스냅 색감과 릴스 1편",
    description: "아이폰 본식 스냅 150장 색감 통일과, 입장부터 행진까지 30초 릴스 1편입니다. 따뜻한 필름톤을 원해요.",
    shoot_type: "iphone", difficulty: "normal", budget: 280000, work_days: 3, revision_limit: 1,
    allow_portfolio: true, recruit_end_at: kst("2026-12-29"),
    works: [{ work_type: "color", quantity: 150 }, { work_type: "reels", quantity: 1 }],
  },
  {
    title: "스튜디오 드레스 촬영 인물보정 60장",
    description: "실내 스튜디오 드레스 촬영 60장입니다. 얼굴형과 어깨선 조정이 조금 있고, 배경 얼룩 정리가 필요해요.",
    shoot_type: "studio", difficulty: "hard", budget: 420000, work_days: 5, revision_limit: 2,
    allow_portfolio: false, recruit_end_at: kst("2026-12-30"),
    works: [{ work_type: "retouch", quantity: 60 }, { work_type: "background", quantity: 20 }],
  },
  {
    title: "본식 원판 인물보정 30장 (단체 사진)",
    description: "가족·친구 단체 원판 30장입니다. 눈 감은 사람 정리와 얼굴 밝기 맞추기를 부탁드려요.",
    shoot_type: "ceremony", difficulty: "hard", budget: 240000, work_days: 3, revision_limit: 2,
    allow_portfolio: false, recruit_end_at: kst("2026-12-24"),
    works: [{ work_type: "retouch", quantity: 30 }],
  },
];
for (const p of newProjects) {
  if (await projectByTitle(c2, p.title)) continue;
  await must(`등록 ${p.title}`, c2.rpc("create_project", { p }));
  console.log("등록", p.title);
}
// 모집 예정 1개: 시작일이 발표 뒤라 목록에서 "모집 예정"으로 보인다
const upcoming = {
  title: "야외 스냅 1월 촬영분 인물보정 100장",
  description: "1월 초 야외 촬영분입니다. 촬영이 끝나는 대로 원본을 드릴게요. 모집은 12월 22일부터 받아요.",
  shoot_type: "outdoor", difficulty: "normal", budget: 500000, work_days: 7, revision_limit: 2,
  allow_portfolio: true, recruit_start_at: kst("2026-12-22", "09:00"), recruit_end_at: kst("2027-01-05"),
  works: [{ work_type: "retouch", quantity: 100 }],
};
if (!(await projectByTitle(c2, upcoming.title))) {
  await must("모집 예정 등록", c2.rpc("create_project", { p: upcoming }));
  console.log("등록(모집 예정)", upcoming.title);
}

// 3. 완료 거래 3건과 리뷰
await completedDeal(c2, e1, {
  title: "야외 스냅 인물보정 60장 (11월 촬영)",
  description: "11월 야외 촬영분 60장 인물보정입니다.",
  shoot_type: "outdoor", difficulty: "normal", budget: 240000, work_days: 4, revision_limit: 2, allow_portfolio: true,
  works: [{ work_type: "retouch", quantity: 60 }],
  applyMessage: "야외 역광 컷 경험이 많아요. 피부결을 살리는 쪽으로 정리합니다.",
  clientReview: { p_rating: 5, p_content: "피부결이 자연스럽게 살아 있어서 신부님이 아주 만족했어요. 납기보다 하루 일찍 받았습니다.", p_tags: ["보정 완성도", "납기 준수"] },
  editorReview: { p_rating: 5, p_content: "원하시는 톤을 처음부터 분명하게 알려 주셔서 작업이 수월했어요.", p_tags: ["명확한 요청", "원본 품질"] },
});
await completedDeal(c1, e2, {
  title: "본식 스냅 인물보정 90장 (10월 예식)",
  description: "10월 예식 본식 스냅 90장입니다.",
  shoot_type: "ceremony", difficulty: "normal", budget: 405000, work_days: 5, revision_limit: 2, allow_portfolio: false,
  works: [{ work_type: "retouch", quantity: 90 }],
  applyMessage: "본식은 조명이 제각각이라 얼굴 밝기부터 맞추고 시작해요.",
  revision: "신랑님 얼굴 밝기를 신부님과 비슷하게 조금만 올려 주세요.",
  clientReview: { p_rating: 4, p_content: "수정 요청을 빠르게 반영해 주셨어요. 처음 결과물은 조금 밝았는데 한 번에 맞춰졌습니다.", p_tags: ["소통", "책임감"] },
  editorReview: { p_rating: 5, p_content: "피드백이 빠르고 구체적이었어요.", p_tags: ["빠른 피드백", "명확한 요청"] },
});
await completedDeal(c2, e3, {
  title: "아이폰 스냅 색감 통일 120장",
  description: "아이폰 스냅 120장 색감 통일입니다.",
  shoot_type: "iphone", difficulty: "normal", budget: 150000, work_days: 2, revision_limit: 1, allow_portfolio: true,
  works: [{ work_type: "color", quantity: 120 }],
  applyMessage: "필름톤으로 맞추고, 실내외 컷의 온도 차이를 줄일게요.",
  clientReview: { p_rating: 5, p_content: "실내와 야외 컷 색이 한 톤으로 맞아서 앨범이 깔끔해졌어요.", p_tags: ["보정 완성도", "소통"] },
  editorReview: { p_rating: 4, p_content: "원본 화질이 좋아서 작업하기 좋았어요.", p_tags: ["원본 품질"] },
});

// 4. 시연용 지원: 본식 120장에 편집자 3명 (보정본 비교 후 수락을 시연한다)
const main120 = await projectByTitle(c1, "본식 스냅 인물보정 120장");
if (main120?.status === "recruiting") {
  const offers = [
    [e1, 450000, 5, "본식 인물보정 4년차예요. 피부결을 살리고 잡티 위주로 자연스럽게 정리합니다. 표준 원본 보정본 참고해 주세요.", null],
    [e2, 450000, 4, "하루 줄여 4일에 드릴 수 있어요. 화사한 톤을 좋아하시면 잘 맞을 거예요.", null],
    [e3, 480000, 6, "필름톤·무드 있는 보정을 주로 해요.", "120장을 필름톤으로 맞추려면 컷마다 색 보정이 더 들어가 하루와 금액을 조금 더 잡았어요."],
  ];
  for (const [ed, amount, days, msg, reason] of offers) {
    const { data: mine } = await ed.from("applications").select("id").eq("project_id", main120.id).eq("editor_id", ed.uid).maybeSingle();
    if (mine) continue;
    await must("지원", ed.rpc("apply_to_project", { p_project_id: main120.id, p_message: msg, p_amount: amount, p_amount_reason: reason, p_days: days }));
  }
  console.log("본식 120장 지원자 3명");
}
// 야외 70장에도 1명 (지원자 수가 0이 아닌 목록)
const out70 = await projectByTitle(c2, "야외 웨딩 스냅 인물보정 70장");
if (out70?.status === "recruiting") {
  const { data: mine } = await e2.from("applications").select("id").eq("project_id", out70.id).eq("editor_id", e2.uid).maybeSingle();
  if (!mine) await must("지원", e2.rpc("apply_to_project", { p_project_id: out70.id, p_message: "야외 해 질 무렵 컷을 많이 해 봤어요.", p_amount: 350000, p_days: 4 }));
}

// 5. 점검용 거래 2건: 이름을 바꾸고 시연할 단계까지 진행
const renames = [
  { from: "점검용 실제 결제", to: "본식 하객 스냅 인물보정 50장", stage: "originals" },
  { from: "점검용 배포 결제창", to: "스튜디오 리허설 인물보정 50장", stage: "delivered" },
];
for (const r of renames) {
  let p = await projectByTitle(c1, r.from);
  if (p) {
    // 작업 중인 프로젝트는 규칙상 앱에서 제목을 못 바꾼다. 시연 데이터 정리라 서버 키로 바꾼다
    await must(`제목 ${r.from}`, admin.from("projects").update({ title: r.to }).eq("id", p.id));
    console.log("이름 바꿈", r.from, "→", r.to);
  } else {
    p = await projectByTitle(c1, r.to);
    if (!p) continue;
  }
  // 계약서 사본의 제목도 맞춘다 (시연 데이터 정리. 실제 서비스에서는 사본을 고치지 않는다)
  const { data: ct } = await admin.from("contracts").select("id, snapshot, originals_url, editor_id").eq("project_id", p.id).neq("status", "cancelled").maybeSingle();
  if (!ct) continue;
  // 이 두 계약은 납기 규칙(19-3) 전에 만들어져, 조항 1도 지금 문구로 맞춘다
  const days = ct.snapshot.terms.work_days;
  const clause1 = `납기는 결제가 끝난 날부터 ${days}일입니다. 원본 사진 링크가 그보다 늦게 오면 링크를 처음 받은 날부터 ${days}일로 다시 셉니다.`;
  if (ct.snapshot.project.title !== r.to || ct.snapshot.clauses[0] !== clause1) {
    const snapshot = { ...ct.snapshot, project: { ...ct.snapshot.project, title: r.to }, clauses: [clause1, ...ct.snapshot.clauses.slice(1)] };
    await must("계약서 사본 제목·조항", admin.from("contracts").update({ snapshot }).eq("id", ct.id));
  }
  if (!ct.originals_url) await must("원본 링크", c1.rpc("share_originals", { p_contract_id: ct.id, p_url: "https://drive.google.com/drive/folders/demo-originals" }));
  if (r.stage === "delivered") {
    const { count } = await admin.from("deliveries").select("id", { count: "exact", head: true }).eq("contract_id", ct.id);
    if (!count) await must("1차 납품", e1.rpc("submit_delivery", { p_contract_id: ct.id, p_file_url: "https://drive.google.com/drive/folders/demo-result-1", p_message: "1차 결과물이에요. 확인 부탁드려요." }));
  }
}

console.log("끝. 비밀번호는 .env.local의 SEED_PASSWORD");
