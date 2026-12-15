// 표준 원본 4장과 시연용 보정본을 만든다 (CMP-01, CMP-06, PRD 결정 기록 2026-12-12).
// 실행: npm run seed:samples   (먼저 npm run seed:accounts)
//
// 1) 표준 원본: AI Gateway 이미지 모델로 "가상 인물" 사진을 만든다. 실존 인물이 아니고, 얼굴이 드러나지 않는 구도다.
//    - 미리보기(긴 변 1000px)는 public/samples/에 둔다 (작은 시연용 이미지)
//    - 고화질 원본(긴 변 2000px)은 저장소에 넣지 않고 Supabase Storage samples 버킷에 올린다
//    - 한 번 만든 사진은 .seed-cache/에 두고 다시 쓴다 (git 제외). 새로 만들려면 그 폴더를 지운다
// 2) 시연용 보정본: 편집자 3명의 스타일로 원본을 프로그램 보정해 sample-edits/{편집자}/demo/ 에 올린다.
//    경로의 /demo/ 가 화면에 "시연용 예시"를 붙이는 기준이다.
import { createClient } from "@supabase/supabase-js";
import { gateway, generateImage } from "ai";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) throw new Error(".env.local에 Supabase 값이 없어요.");
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const IMAGE_MODEL = process.env.SAMPLE_IMAGE_MODEL || "bfl/flux-2-pro";
const CACHE = ".seed-cache";
mkdirSync(CACHE, { recursive: true });
mkdirSync("public/samples", { recursive: true });

// 보정 전 원본처럼 보이도록: 피부 결, 잔머리, 드레스 주름이 보이고 노출·색이 조금 덜 다듬어진 사진.
// 얼굴이 드러나지 않는 구도(뒷모습, 멀리서 찍은 전신)로 만든다. 가상 인물이어도 닮은 사람이 도용으로 오해하지 않게 (PRD 결정 기록 2026-12-14)
const RAW = "unretouched RAW camera photo straight out of camera, visible natural skin texture on shoulders and back with small blemishes and slight redness, flyaway stray hairs, visible fabric wrinkles and creases, slightly flat colors, no beauty retouching, photorealistic, 4:5 vertical. IMPORTANT: no faces visible at all, the people are seen from behind and turned fully away from the camera, no profile view";
const PROMPTS = {
  ceremony: `Korean bride and groom seen from behind standing at the altar of an indoor wedding hall, warm tungsten lighting, bride in an open-back white wedding dress with a long sheer veil and a low bun, groom in a black tuxedo beside her, framed from behind at waist-up so the bride's bare back and shoulders are large in the frame. ${RAW}`,
  outdoor: `Korean bride and groom walking away from the camera hand in hand on a grassy field at golden hour with slight backlight, full-length shot from behind, bride in a white dress with a long train and loose wavy hair moving in the wind, groom in a beige suit. ${RAW}`,
  iphone: `casual smartphone snapshot of a Korean bride and groom from behind on a city crosswalk in daylight, full-length, bride in a short white off-shoulder dress, groom in a light gray suit, slightly soft focus, candid, ordinary phone camera look. ${RAW}`,
  studio: `studio wedding portrait of a Korean bride and groom seen from behind, standing in front of a plain light gray backdrop with softbox lighting, bride in an open-back white satin dress with an elegant low bun and a pearl hair pin, groom in a navy suit beside her, framed from the hips up. ${RAW}`,
};

async function makeOriginal(type) {
  const file = `${CACHE}/${type}-source.png`;
  if (existsSync(file)) return readFileSync(file);
  if (!process.env.AI_GATEWAY_API_KEY) throw new Error(".env.local에 AI_GATEWAY_API_KEY가 없어요.");
  console.log(`표준 원본 만드는 중: ${type} (${IMAGE_MODEL})`);
  const { image } = await generateImage({ model: gateway.imageModel(IMAGE_MODEL), prompt: PROMPTS[type], aspectRatio: "4:5" });
  writeFileSync(file, image.uint8Array);
  return Buffer.from(image.uint8Array);
}

// 4:5로 자르고 크기를 맞춘다
const fit = (buf, w) => sharp(buf).rotate().resize(w, Math.round((w * 5) / 4), { fit: "cover", position: "attention" });

// 편집자 스타일 (시연용). 피부 정리는 잡티를 지우는 median 필터 사본을 겹쳐 흉내 낸다.
// linear [대비, 밝기 더하기]: 필름톤은 대비를 낮추고 검정을 띄운다. recomb: 색을 섞어 따뜻한 톤 (흑백이 되지 않게 tint 대신 쓴다)
const STYLES = {
  "editor1@snappass.test": { label: "자연스러운", smooth: 0.6, median: 7, mod: { brightness: 1.04, saturation: 1.02 }, linear: [1.03, 0], recomb: null },
  "editor2@snappass.test": { label: "화사한", smooth: 0.75, median: 9, mod: { brightness: 1.12, saturation: 0.95 }, linear: [0.98, 12], recomb: [[1.04, 0.02, 0], [0, 1.0, 0], [0, 0, 0.95]] },
  "editor3@snappass.test": { label: "필름톤", smooth: 0.55, median: 7, mod: { brightness: 0.98, saturation: 0.8, hue: -4 }, linear: [0.86, 22], recomb: [[1.0, 0.06, 0], [0.02, 0.96, 0.02], [0.04, 0.06, 0.84]] },
};

async function styleEdit(base, s) {
  const { width, height } = await sharp(base).metadata();
  const smooth = await sharp(base).median(s.median).ensureAlpha(s.smooth).png().toBuffer();
  let img = sharp(await sharp(base).composite([{ input: smooth, blend: "over" }]).png().toBuffer())
    .modulate(s.mod)
    .linear(s.linear[0], s.linear[1]);
  if (s.recomb) img = img.recomb(s.recomb);
  return img.resize(width, height).jpeg({ quality: 88 }).toBuffer();
}

async function findUserId(email) {
  for (let page = 1; page < 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

const { data: photos, error: pe } = await admin.from("sample_photos").select("id, shoot_type").order("sort_order");
if (pe) throw pe;

const editors = {};
for (const email of Object.keys(STYLES)) {
  editors[email] = await findUserId(email);
  if (!editors[email]) console.log(`편집자 계정이 없어 건너뜀: ${email} (npm run seed:accounts 먼저)`);
}

for (const p of photos) {
  const source = await makeOriginal(p.shoot_type);
  const original = await fit(source, 1600).jpeg({ quality: 92 }).toBuffer();
  const preview = await fit(source, 800).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  writeFileSync(`public/samples/${p.shoot_type}-preview.jpg`, preview);

  const origPath = `${p.shoot_type}-original.jpg`;
  const up = await admin.storage.from("samples").upload(origPath, original, { contentType: "image/jpeg", upsert: true });
  if (up.error) throw up.error;
  const originalUrl = admin.storage.from("samples").getPublicUrl(origPath).data.publicUrl;
  await admin
    .from("sample_photos")
    .update({ preview_url: `/samples/${p.shoot_type}-preview.jpg`, original_url: originalUrl })
    .eq("id", p.id);
  console.log(`표준 원본 준비: ${p.shoot_type} (미리보기 ${Math.round(preview.length / 1024)}KB, 원본 ${Math.round(original.length / 1024)}KB)`);

  // 비교 화면용 보정본은 미리보기보다 조금 큰 1200px
  const base = await fit(source, 1200).jpeg({ quality: 92 }).toBuffer();
  for (const [email, s] of Object.entries(STYLES)) {
    const editorId = editors[email];
    if (!editorId) continue;
    const edited = await styleEdit(base, s);
    const path = `${editorId}/demo/${p.shoot_type}.jpg`;
    const r = await admin.storage.from("sample-edits").upload(path, edited, { contentType: "image/jpeg", upsert: true });
    if (r.error) throw r.error;
    // 같은 주소에 덮어쓰면 브라우저가 예전 사진을 보여줄 수 있어 버전 표시를 붙인다
    const imageUrl = `${admin.storage.from("sample-edits").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    const { error } = await admin
      .from("sample_edits")
      .upsert({ sample_photo_id: p.id, editor_id: editorId, image_url: imageUrl }, { onConflict: "sample_photo_id,editor_id" });
    if (error) throw error;
  }
  console.log(`  시연용 보정본 ${Object.values(editors).filter(Boolean).length}장`);
}
console.log("끝났어요.");
