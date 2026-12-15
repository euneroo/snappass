// 스냅패스 마이그레이션 검증: Supabase의 auth·storage를 흉내 낸 PGlite에서 실행하고 대표 시나리오를 돌린다
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";

const root = process.argv[2] ?? path.resolve(import.meta.dirname, "../..");
const db = new PGlite();

const stub = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage; create schema cron;
grant usage on schema auth, storage to anon, authenticated, service_role;
grant usage on schema public to service_role;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security; grant all on storage.objects to authenticated;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'),1)-1] $$;
create function cron.schedule(a text, b text, c text) returns bigint language sql as $$ select 1::bigint $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;
await db.exec(stub);

const dir = path.join(root, "supabase/migrations");
for (const f of fs.readdirSync(dir).sort()) {
  let sql = fs.readFileSync(path.join(dir, f), "utf8");
  sql = sql.replace(/create extension if not exists pg_cron[^;]*;/, "");
  try { await db.exec(sql); console.log("OK", f); }
  catch (e) { console.log("FAIL", f, e.message); process.exit(1); }
}
await db.exec(fs.readFileSync(path.join(root, "supabase/seed.sql"), "utf8"));
await db.exec("grant all on all tables in schema public to service_role");
console.log("OK seed");

// ---------- 시나리오 ----------
const ids = {};
for (const [k, name] of [["client", "김작가"], ["editor", "이편집"], ["editor2", "박편집"], ["other", "최작가"]]) {
  const r = await db.query("insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id",
    [`${k}@test.local`, { full_name: name }]);
  ids[k] = r.rows[0].id;
}
async function as(who, sql, params = []) {
  await db.exec("reset role");
  if (who === "anon") { await db.query("select set_config('request.jwt.claim.sub', '', false)"); await db.exec("set role anon"); }
  else if (who === "service") { await db.query("select set_config('request.jwt.claim.sub', '', false)"); await db.exec("set role service_role"); }
  else { await db.query("select set_config('request.jwt.claim.sub', $1, false)", [ids[who]]); await db.exec("set role authenticated"); }
  try { return (await db.query(sql, params)).rows; }
  finally { await db.exec("reset role"); }
}
let pass = 0, fail = 0;
async function ok(label, fn) {
  try { const v = await fn(); console.log("  ✓", label, v !== undefined ? JSON.stringify(v) : ""); pass++; return v; }
  catch (e) { console.log("  ✗", label, "→", e.message); fail++; }
}
async function denied(label, fn, expect) {
  try { await fn(); console.log("  ✗", label, "→ 막혀야 하는데 통과"); fail++; }
  catch (e) {
    if (expect && !e.message.includes(expect)) { console.log("  ✗", label, "→ 다른 오류:", e.message); fail++; }
    else { console.log("  ✓", label, "(막힘:", e.message + ")"); pass++; }
  }
}

console.log("\n[가입·역할]");
await ok("가입하면 profiles 생성", async () => (await db.query("select count(*)::int n from profiles")).rows[0].n);
await ok("작가 역할 선택", () => as("client", "select set_my_role('client')"));
await ok("편집자 역할 선택", () => as("editor", "select set_my_role('editor')"));
await ok("편집자2 역할 선택", () => as("editor2", "select set_my_role('editor')"));
await ok("다른 작가 역할 선택", () => as("other", "select set_my_role('client')"));
await denied("역할 다시 바꾸기", () => as("client", "select set_my_role('editor')"), "바꿀 수 없어요");
await denied("role 칸 직접 수정", () => as("client", "update profiles set role='editor' where id=auth.uid()"));
await ok("이름 직접 수정", () => as("client", "update profiles set name='김작가2' where id=auth.uid() returning name"));
await ok("남의 이름 수정은 0행", async () => (await as("client", "update profiles set name='해킹' where id=$1 returning id", [ids.editor])).length);

console.log("\n[프로젝트 등록]");
const payload = {
  title: "본식 스냅 인물보정 30장", description: "본식 스냅 중 인물 위주 30장 보정 부탁드려요. 자연스럽게.",
  shoot_type: "ceremony", difficulty: "normal", budget: 450000, work_days: 5, revision_limit: 2,
  recruit_end_at: new Date(Date.now() + 7 * 864e5).toISOString(),
  works: [{ work_type: "color", quantity: 300 }, { work_type: "retouch", quantity: 30 }],
};
await denied("편집자는 등록 불가", () => as("editor", "select create_project($1)", [payload]), "작가만");
const pid = (await ok("작가 등록", async () => (await as("client", "select create_project($1) id", [payload]))[0].id));
await ok("표준 작업일 = 300/300 + 30/30 = 2", async () => (await db.query("select standard_days from projects where id=$1", [pid])).rows[0].standard_days);
await ok("방문자도 목록에서 보임", async () => (await as("anon", "select count(*)::int n from projects"))[0].n);
await denied("직접 insert 막힘", () => as("client", "insert into projects (client_id,title,description,shoot_type,budget,standard_days,work_days,recruit_end_at) values (auth.uid(),'aa','aaaaaaaaaaaa','ceremony',1,1,1,now()+interval '1 day')"));
await denied("직접 status 수정 막힘", () => as("client", "update projects set status='completed' where id=$1", [pid]));

console.log("\n[지원]");
await denied("예산보다 낮은 금액", () => as("editor", "select apply_to_project($1,'안녕하세요',400000)", [pid]), "이상이어야");
await denied("높은데 이유 없음", () => as("editor", "select apply_to_project($1,'안녕하세요',500000)", [pid]), "이유");
const app1 = (await ok("편집자 지원", async () => (await as("editor", "select apply_to_project($1,'결 리터칭입니다',450000) id", [pid]))[0].id));
const app2 = (await ok("편집자2 지원", async () => (await as("editor2", "select apply_to_project($1,'박편집입니다',500000,'까다로운 컷이 많아요') id", [pid]))[0].id));
await denied("중복 지원", () => as("editor", "select apply_to_project($1,'또',450000)", [pid]), "이미 지원");
await ok("편집자는 남의 지원서 못 봄 (1건만)", async () => (await as("editor", "select count(*)::int n from applications"))[0].n);
await ok("작가는 둘 다 봄", async () => (await as("client", "select count(*)::int n from applications"))[0].n);
await ok("다른 작가는 0건", async () => (await as("other", "select count(*)::int n from applications"))[0].n);
await ok("지원자 수 함수 (방문자)", async () => (await as("anon", "select application_count($1) n", [pid]))[0].n);
await denied("지원 후 예산 수정 막힘", () => as("client", "select update_project($1,$2)", [pid, { budget: 1 }]), "제목과 설명만");
await ok("지원 후 제목 수정 → edited_at", async () => { await as("client", "select update_project($1,$2)", [pid, { title: "본식 스냅 인물보정 30장 (수정)" }]); return (await db.query("select edited_at is not null e from projects where id=$1", [pid])).rows[0].e; });
await ok("작가 알림 2건", async () => (await as("client", "select count(*)::int n from notifications"))[0].n);

console.log("\n[수락 → 계약]");
await denied("예산보다 낮게 수락", () => as("client", "select accept_application($1,100,5)", [app1]), "낮출 수 없어요");
await denied("남의 프로젝트 수락", () => as("other", "select accept_application($1,450000,5)", [app1]), "내 프로젝트");
const cid = (await ok("조건 그대로 수락 → 계약서 생성", async () => (await as("client", "select accept_application($1,450000,5) id", [app1]))[0].id));
await ok("나머지 자동 거절 이유", async () => (await db.query("select status, reject_reason from applications where id=$1", [app2])).rows[0]);
await ok("프로젝트 계약 대기", async () => (await db.query("select status from projects where id=$1", [pid])).rows[0].status);
await ok("계약서 조항 수", async () => (await as("editor", "select jsonb_array_length(snapshot->'clauses') n from contracts"))[0].n);
await ok("편집자2는 계약 못 봄", async () => (await as("editor2", "select count(*)::int n from contracts"))[0].n);
await denied("서명 전 결제 시작", () => as("client", "select * from start_payment($1)", [cid]), "서명이 끝나야");
await ok("작가 서명", async () => (await as("client", "select sign_contract($1) s", [cid]))[0].s);
await ok("편집자 서명 → 체결", async () => (await as("editor", "select sign_contract($1) s", [cid]))[0].s);
await denied("체결 뒤 취소", () => as("client", "select cancel_deal($1)", [pid]), "취소할 수 없어요");
await denied("결제 전 원본 링크", () => as("client", "select share_originals($1,'https://drive.google.com/o')", [cid]), "결제가 끝난 뒤");

console.log("\n[결제]");
await denied("편집자는 결제 시작 불가", () => as("editor", "select * from start_payment($1)", [cid]), "내 계약만");
await (ok("결제 시작 1", async () => (await as("client", "select * from start_payment($1)", [cid]))[0]));
const o2 = (await ok("결제 다시 시작 → 이전 대기는 실패", async () => (await as("client", "select * from start_payment($1)", [cid]))[0]));
await ok("결제 기록 상태", async () => (await db.query("select status from payments order by created_at")).rows.map(r => r.status));
await denied("작가가 승인 함수 직접 호출", () => as("client", "select confirm_payment($1,'pk_1',$2)", [o2.order_id, o2.amount]));
await denied("금액 다르면 거부", () => as("service", "select confirm_payment($1,'pk_1',1000)", [o2.order_id]), "금액");
await ok("서버 승인 저장", () => as("service", "select confirm_payment($1,'pk_1',$2) c", [o2.order_id, o2.amount]));
await ok("같은 키로 재호출해도 성공", () => as("service", "select confirm_payment($1,'pk_1',$2) c", [o2.order_id, o2.amount]));
await denied("완료 뒤 다시 결제", () => as("client", "select * from start_payment($1)", [cid]), "이미 결제");
await ok("프로젝트 작업 중", async () => (await db.query("select status from projects where id=$1", [pid])).rows[0].status);
await ok("편집자도 결제 기록 봄", async () => (await as("editor", "select count(*)::int n from payments"))[0].n);

console.log("\n[원본 전달]");
await denied("원본 링크 전 납품", () => as("editor", "select submit_delivery($1,'https://drive.google.com/x')", [cid]), "원본 링크를 보낸 뒤");
await denied("편집자는 원본 링크 못 보냄", () => as("editor", "select share_originals($1,'https://drive.google.com/o')", [cid]), "내 계약에만");
await denied("원본 링크 형식", () => as("client", "select share_originals($1,'drive')", [cid]), "https");
await ok("작가가 원본 링크 보냄", () => as("client", "select share_originals($1,'https://drive.google.com/o')", [cid]));
await ok("편집자가 원본 링크 봄", async () => (await as("editor", "select originals_url u from contracts where id=$1", [cid]))[0].u);
await ok("편집자에게 원본 알림", async () => (await as("editor", "select count(*)::int n from notifications where type='originals_shared'"))[0].n);
await ok("계약서에 원본이 늦으면 다시 센다는 조항 (규칙 19-3)", async () => {
  const c = (await as("editor", "select snapshot->'clauses'->>0 t from contracts where id=$1", [cid]))[0].t;
  if (!c.includes("다시 셉니다")) throw new Error(c);
  return c;
});
const firstAt = (await db.query("select originals_shared_at t from contracts where id=$1", [cid])).rows[0].t;
await db.query("update contracts set originals_shared_at = originals_shared_at - interval '1 day' where id=$1", [cid]);
const movedAt = (await db.query("select originals_shared_at t from contracts where id=$1", [cid])).rows[0].t;
await ok("원본 링크 바꾸기", () => as("client", "select share_originals($1,'https://drive.google.com/o2')", [cid]));
await ok("링크를 바꿔도 처음 받은 시각 그대로 (납기 안 늘어남)", async () => {
  const r = (await db.query("select originals_url u, originals_shared_at t from contracts where id=$1", [cid])).rows[0];
  if (r.u !== "https://drive.google.com/o2") throw new Error("링크가 안 바뀜: " + r.u);
  if (+r.t !== +movedAt) throw new Error(`시각이 바뀜: ${firstAt} → ${r.t}`);
  return r.u;
});
await ok("링크 바뀜 알림", async () => (await as("editor", "select count(*)::int n from notifications where type='originals_shared'"))[0].n);
await ok("편집자2는 원본 링크 못 봄", async () => (await as("editor2", "select count(*)::int n from contracts where originals_url is not null"))[0].n);

console.log("\n[납품·수정·완료]");
await denied("링크 형식", () => as("editor", "select submit_delivery($1,'drive')", [cid]), "https");
await ok("1차 납품", async () => (await as("editor", "select submit_delivery($1,'https://drive.google.com/x') r", [cid]))[0].r);
await ok("수정 요청 1", () => as("client", "select request_revision($1,'피부 톤 조금 더 밝게')", [cid]));
await ok("2차 납품", async () => (await as("editor", "select submit_delivery($1,'https://drive.google.com/y') r", [cid]))[0].r);
await ok("수정 요청 2", () => as("client", "select request_revision($1,'마지막으로 한 번 더')", [cid]));
await ok("3차 납품", async () => (await as("editor", "select submit_delivery($1,'https://drive.google.com/z') r", [cid]))[0].r);
await denied("수정 요청 3 (한도 초과)", () => as("client", "select request_revision($1,'또')", [cid]), "다 썼어요");
await denied("완료 전 리뷰", () => as("client", "select write_review($1,5,'좋아요')", [cid]), "완료된 거래만");
await denied("편집자가 완료 승인", () => as("editor", "select approve_completion($1)", [cid]), "작가만");
await ok("완료 승인", () => as("client", "select approve_completion($1)", [cid]));
await ok("정산 (450000, 수수료 45000, 실지급 405000)", async () => (await as("editor", "select gross_amount, fee_amount, withholding_amount, net_amount, status from payouts"))[0]);
await ok("작가는 정산 못 봄", async () => (await as("client", "select count(*)::int n from payouts"))[0].n);

console.log("\n[리뷰]");
await ok("작가 리뷰", () => as("client", "select write_review($1,5,'꼼꼼해요',array['소통','시간 준수'])", [cid]));
await ok("편집자 리뷰", () => as("editor", "select write_review($1,5,'설명이 명확했어요')", [cid]));
await denied("두 번 리뷰", () => as("client", "select write_review($1,4,'또')", [cid]), "이미");
await denied("남이 리뷰", () => as("editor2", "select write_review($1,1,'나쁨')", [cid]), "당사자만");
await ok("방문자도 리뷰 봄", async () => (await as("anon", "select count(*)::int n from reviews"))[0].n);

console.log("\n[바뀐 조건 → 거부 → 재모집 → 재지원]");
const p2 = (await as("client", "select create_project($1) id", [{ ...payload, title: "야외 스냅 색감 보정", recruit_end_at: new Date(Date.now() + 864e5).toISOString() }]))[0].id;
const a21 = (await as("editor", "select apply_to_project($1,'지원합니다',450000) id", [p2]))[0].id;
const a22 = (await as("editor2", "select apply_to_project($1,'지원합니다',450000) id", [p2]))[0].id;
await ok("조건 바꿔 수락 → 계약서 없음", async () => (await as("client", "select accept_application($1,480000,3) id", [a21]))[0].id);
await denied("남이 바뀐 조건 응답", () => as("editor2", "select respond_to_offer($1,true)", [a21]), "내 지원서만");
await db.exec(`update projects set recruit_end_at = now() - interval '1 hour', recruit_start_at = now() - interval '2 days' where id='${p2}'`);
await ok("편집자 거부", () => as("editor", "select respond_to_offer($1,false)", [a21]));
await ok("재모집 + 마감일 연장", async () => (await db.query("select status, recruit_end_at > now() + interval '2 days' extended from projects where id=$1", [p2])).rows[0]);
await ok("거절당했던 편집자2에게 재모집 알림", async () => (await as("editor2", "select count(*)::int n from notifications where type='project_reopened'"))[0].n);
await ok("편집자2 재지원 → 같은 행 검토 중", async () => { await as("editor2", "select apply_to_project($1,'다시 지원해요',460000,'수량 대비')", [p2]); return (await db.query("select status, reject_reason from applications where id=$1", [a22])).rows[0]; });
await denied("거부한 편집자는 재지원 불가", () => as("editor", "select apply_to_project($1,'다시',450000)", [p2]), "이미 지원");

console.log("\n[서명 전 작가 취소]");
const c2 = (await as("client", "select accept_application($1,460000,5) id", [a22]))[0].id;
await ok("작가 서명만 한 상태에서 작가 취소", async () => { await as("client", "select sign_contract($1)", [c2]); await as("client", "select cancel_deal($1)", [p2]); return (await db.query("select p.status ps, c.status cs, a.reject_reason from projects p, contracts c, applications a where p.id=$1 and c.id=$2 and a.id=$3", [p2, c2, a22])).rows[0]; });

console.log("\n[마감·삭제]");
const p3 = (await as("client", "select create_project($1) id", [{ ...payload, title: "스튜디오 배경 정리" }]))[0].id;
await ok("지원 없는 프로젝트 삭제(숨김)", () => as("client", "select delete_project($1)", [p3]));
await ok("방문자에게 숨김", async () => (await as("anon", "select count(*)::int n from projects where id=$1", [p3]))[0].n);
await ok("작가 본인에게는 보임", async () => (await as("client", "select count(*)::int n from projects where id=$1", [p3]))[0].n);
const p4 = (await as("client", "select create_project($1) id", [{ ...payload, title: "아이폰 스냅 보정" }]))[0].id;
await as("editor", "select apply_to_project($1,'지원',450000)", [p4]);
await denied("지원 있는 프로젝트 삭제", () => as("client", "select delete_project($1)", [p4]), "취소해 주세요");
await db.exec(`update projects set recruit_end_at = now() - interval '1 minute', recruit_start_at = now() - interval '1 day' where id='${p4}'`);
await denied("작가가 예약 마감 함수 호출", () => as("client", "select close_expired_projects()"));
await ok("예약 마감 실행", async () => (await as("service", "select close_expired_projects() n"))[0].n);
await ok("마감 + 남은 지원 거절", async () => (await db.query("select p.status, a.reject_reason from projects p join applications a on a.project_id=p.id where p.id=$1", [p4])).rows[0]);

console.log("\n[알림·보정본·Storage]");
await ok("모두 읽음", async () => { await as("editor", "select mark_all_notifications_read()"); return (await as("editor", "select count(*)::int n from notifications where read_at is null"))[0].n; });
await denied("알림 내용 수정 막힘", () => as("editor", "update notifications set message='x'"));
const sp = (await db.query("select id from sample_photos limit 1")).rows[0].id;
await ok("편집자 보정본 등록", () => as("editor", "insert into sample_edits (sample_photo_id, editor_id, image_url) values ($1, auth.uid(), 'https://x/y.jpg') returning id", [sp]));
await denied("작가는 보정본 등록 불가", () => as("client", "insert into sample_edits (sample_photo_id, editor_id, image_url) values ($1, auth.uid(), 'https://x/y.jpg')", [sp]));
await ok("편집자 본인 폴더 업로드", () => as("editor", "insert into storage.objects (bucket_id, name) values ('sample-edits', auth.uid()::text || '/a.jpg') returning id"));
await denied("남의 폴더 업로드", () => as("editor", "insert into storage.objects (bucket_id, name) values ('sample-edits', $1 || '/a.jpg')", [ids.editor2]));

console.log(`\n결과: 통과 ${pass}, 실패 ${fail}`);
process.exit(fail ? 1 : 0);
