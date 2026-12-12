// 테스트 계정과 예시 프로젝트 만들기: npm run seed:accounts
// 작가 1명, 편집자 2명을 만들고 역할·프로필을 채운다. 작가에게 예시 프로젝트가 없으면 4개를 등록한다.
// 여러 번 실행해도 된다 (이미 있는 계정은 건너뛴다).
// 비밀 키(SUPABASE_SECRET_KEY)와 테스트 비밀번호(SEED_PASSWORD)는 .env.local에서 읽는다. 코드에 넣지 않는다.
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

const accounts = [
  {
    email: "client1@snappass.test",
    name: "김작가",
    role: "client",
    profile: { studio_name: "봄날스냅 (시연용)", main_shoot_type: "ceremony", business_type: "general" },
  },
  {
    email: "editor1@snappass.test",
    name: "이편집",
    role: "editor",
    profile: {
      is_available: true,
      main_shoot_type: "ceremony",
      work_types: ["retouch", "color"],
      style_tags: ["자연스러운", "깔끔한"],
      career_years: 4,
      photo_price: 3500,
      business_type: "none",
    },
  },
  {
    email: "editor2@snappass.test",
    name: "박편집",
    role: "editor",
    profile: {
      is_available: true,
      main_shoot_type: "outdoor",
      work_types: ["retouch", "background"],
      style_tags: ["화사한", "따뜻한"],
      career_years: 7,
      photo_price: 4500,
      business_type: "simplified",
    },
  },
  {
    email: "editor3@snappass.test",
    name: "최편집",
    role: "editor",
    profile: {
      is_available: true,
      main_shoot_type: "iphone",
      work_types: ["retouch", "color", "reels"],
      style_tags: ["필름톤", "무드 있는"],
      career_years: 2,
      photo_price: 2800,
      reel_price: 60000,
      business_type: "none",
    },
  },
];

const days = (n) => new Date(Date.now() + n * 86400000).toISOString();

const sampleProjects = [
  {
    title: "본식 스냅 인물보정 120장",
    description: "본식 원판과 스냅 중 고른 120장입니다. 피부와 잡티 정리, 가벼운 체형 정리를 부탁드려요. 색감은 제가 맞춰 둡니다.",
    shoot_type: "ceremony", difficulty: "normal", budget: 450000, work_days: 5, revision_limit: 2,
    allow_portfolio: false, recruit_end_at: days(6),
    works: [{ work_type: "retouch", quantity: 120 }],
  },
  {
    title: "야외 스냅 인물보정과 배경 정리",
    description: "공원 야외 촬영 80장입니다. 지나가는 사람 지우기와 인물보정이 필요해요. 역광 컷이 많아 조금 까다롭습니다.",
    shoot_type: "outdoor", difficulty: "hard", budget: 600000, work_days: 7, revision_limit: 2,
    allow_portfolio: true, recruit_end_at: days(4),
    works: [{ work_type: "retouch", quantity: 80 }, { work_type: "background", quantity: 30 }],
  },
  {
    title: "아이폰 스냅 색감 통일 300장",
    description: "아이폰으로 찍은 본식 스냅 300장의 색감을 한 톤으로 맞춰 주세요. 참고 사진은 계약 후 드라이브로 드립니다.",
    shoot_type: "iphone", difficulty: "normal", budget: 200000, work_days: 2, revision_limit: 1,
    allow_portfolio: false, recruit_end_at: days(3),
    works: [{ work_type: "color", quantity: 300 }],
  },
  {
    title: "스튜디오 촬영 인물보정 40장 (급함)",
    description: "스튜디오 드레스 촬영 40장입니다. 앨범 제작 일정 때문에 짧게 부탁드려요. 얼굴형 조정이 조금 있어요.",
    shoot_type: "studio", difficulty: "hard", budget: 300000, work_days: 2, revision_limit: 2,
    allow_portfolio: false, recruit_end_at: days(9),
    works: [{ work_type: "retouch", quantity: 40 }],
  },
];

async function findUser(email) {
  for (let page = 1; page < 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

// 그 사람으로 로그인한 클라이언트. 역할 선택과 프로젝트 등록은 본인 권한으로 서버 함수를 부른다.
async function signIn(email) {
  const c = createClient(url, publishable, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email} 로그인 실패: ${error.message}`);
  return c;
}

for (const a of accounts) {
  let user = await findUser(a.email);
  if (!user) {
    const { data, error } = await admin.auth.admin.createUser({
      email: a.email, password, email_confirm: true, user_metadata: { full_name: a.name },
    });
    if (error) throw new Error(`${a.email} 만들기 실패: ${error.message}`);
    user = data.user;
    console.log("만듦", a.email);
  } else {
    console.log("있음", a.email);
  }

  const c = await signIn(a.email);
  const { data: me } = await c.from("profiles").select("role").eq("id", user.id).single();
  if (!me.role) {
    const { error } = await c.rpc("set_my_role", { p_role: a.role });
    if (error) throw new Error(`${a.email} 역할 선택 실패: ${error.message}`);
  }
  const table = a.role === "client" ? "client_profiles" : "editor_profiles";
  const { error: pe } = await c.from(table).update(a.profile).eq("user_id", user.id);
  if (pe) throw new Error(`${a.email} 프로필 저장 실패: ${pe.message}`);

  if (a.role === "client") {
    const { count } = await c.from("projects").select("id", { count: "exact", head: true }).eq("client_id", user.id);
    if (!count) {
      for (const p of sampleProjects) {
        const { error } = await c.rpc("create_project", { p });
        if (error) throw new Error(`예시 프로젝트 등록 실패: ${error.message}`);
      }
      console.log(`예시 프로젝트 ${sampleProjects.length}개 등록`);
    }
  }
}

console.log("끝. 비밀번호는 .env.local의 SEED_PASSWORD");
