// 이번 점검 데이터만 정리. 테스트 계정(@snappass.test)과 사용자가 남겨 둔 두 거래는 그대로
import { createClient } from "@supabase/supabase-js";
const a = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const KEEP = ["점검용 실제 결제", "점검용 배포 결제창"];
const { data: { users } } = await a.auth.admin.listUsers();
const e1 = users.find((u) => u.email === "editor1@snappass.test").id;
// editor1: 고아 테스트 파일과 테스트 프로필 사진
const files = (await a.storage.from("sample-edits").list(e1)).data.filter((f) => f.name !== "demo").map((f) => `${e1}/${f.name}`);
const { data: used } = await a.from("sample_edits").select("image_url").eq("editor_id", e1);
const orphan = files.filter((p) => !used.some((u) => u.image_url.includes(p)));
console.log("고아 보정본", orphan, orphan.length ? (await a.storage.from("sample-edits").remove(orphan)).error : "");
const av = (await a.storage.from("avatars").list(e1)).data.map((f) => `${e1}/${f.name}`);
if (av.length) console.log("editor1 프로필 사진 지움", av.length, (await a.storage.from("avatars").remove(av)).error);
await a.from("profiles").update({ avatar_url: null }).eq("id", e1);
// 이번 점검 프로젝트
const { data: ps } = await a.from("projects").select("id,title").like("title", "점검용%");
const del = ps.filter((p) => !KEEP.includes(p.title));
const ids = del.map((p) => p.id);
console.log("지울 프로젝트", del.map((p) => p.title));
if (ids.length) {
  const cids = ((await a.from("contracts").select("id").in("project_id", ids)).data ?? []).map((c) => c.id);
  if (cids.length) for (const t of ["reviews", "payouts", "deliveries", "payments"]) await a.from(t).delete().in("contract_id", cids);
  await a.from("contracts").delete().in("project_id", ids);
  for (const id of ids) await a.from("notifications").delete().like("link", `%${id}%`);
  await a.from("ai_estimates").update({ project_id: null }).in("project_id", ids);
  const r = await a.from("projects").delete().in("id", ids).select("id");
  console.log("프로젝트 삭제", r.data?.length, r.error?.message ?? "");
}
// 남은 거래 상대방 없는 알림 중 점검용 문구
const n = await a.from("notifications").delete().like("message", "%점검용 거래 흐름%").select("id");
console.log("알림 정리", n.data?.length);
console.log("남은 점검용", (await a.from("projects").select("title").like("title", "점검용%")).data.map((p) => p.title));
