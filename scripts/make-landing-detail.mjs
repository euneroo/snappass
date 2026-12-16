// 랜딩의 디테일 보정 예시(CMP-07, PRD v0.16): 원본 ↔ 보정본 한 쌍을 만든다.
// 실행: node --env-file=.env.local scripts/make-landing-detail.mjs [장면]       장면: dress(기본), hands
//   후보를 여러 장 보고 고를 때: ... make-landing-detail.mjs 장면 --try 출력폴더 [원본|보정] [장수]
//
// 1) 원본: AI Gateway 이미지 모델로 만든 가상 인물 사진. 얼굴은 나오지 않는다.
//    보정할 거리를 일부러 넣는다. .seed-cache/{장면}-source.png에 두고 다시 쓴다.
// 2) 보정본: 원본을 넣고 AI로 고친 사진. AI는 사진 전체를 다시 그려 엉뚱한 곳(손톱, 근육 그림자, 머리 모양)도 바뀐다.
//    그래서 고칠 곳만 AI 결과를 쓰고(mask) 나머지는 원본을 남겨 합친다. 고른 결과는 .seed-cache/{장면}-edit.jpg
// 3) 결과는 public/samples/detail-{장면}-original.jpg, -edited.jpg (이름을 장면마다 달리해 이미지 캐시가 예전 사진을 보여주지 않게. DB·Storage는 쓰지 않는다)
import { gateway, generateImage } from "ai";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const W = 960;
const H = 1200;
const model = gateway.imageModel(process.env.RETOUCH_MODEL || "bfl/flux-2-pro");

// 고칠 거리를 이름으로 부르면 AI가 오히려 그것을 그려 넣는다. 보정 지시는 끝난 모습만 말한다.
// mask: AI 결과를 쓸 곳 (960×1200 기준 SVG 도형)
const SCENES = {
  hands: {
    source:
      "Close-up wedding detail photo: a Korean bride's left hand resting gently on top of the groom's open palm, showing her thin gold wedding band, her right hand holding a small bouquet of white roses at the side, white satin dress and black suit sleeve at the edges, soft window light. Simple, calm pose, fingers relaxed and clearly separated, anatomically correct hands with exactly five fingers each. Only hands, forearms and the bouquet are in the frame, absolutely no faces. Unretouched RAW camera photo straight out of camera with subtle, realistic flaws: slightly dry cuticles and a few small hangnails on the bride's plain nude nails, one tiny chip in the polish, mild redness on the knuckles, faint visible veins on the back of the hands, a few dust specks on the ring, one rose petal with a slightly brown edge, a loose white thread on the dress. Photorealistic, natural colors, 4:5 vertical.",
    edit:
      "Retouch this exact photo like a professional wedding photo editor. Keep the composition, hand shapes, finger positions, rings, bouquet, background, lighting and colors exactly the same. Result: the bride's nails have a flawless, smooth nude manicure with neat clean cuticles; the skin on all hands is even in tone with natural texture; the gold ring is clean and polished; every rose in the bouquet is fresh and pure white with clean petals; the dress is clean. Photorealistic, same sharpness and grain as the original.",
    // 신랑 손가락 끝은 빼서 원본 그대로 둔다
    mask: `<rect x="380" y="30" width="580" height="440"/>
      <polygon points="0,330 960,330 960,700 600,690 560,725 0,725"/>
      <polygon points="935,705 960,705 960,1045 845,1045 845,895 925,885"/>`,
  },
  // 야외 정원 (2026-12-17 사용자 요청: 강당 같은 실내와 바닥 전선이 어색함). mask는 고른 원본을 보고 정한다
  garden: {
    source:
      "Full-length outdoor wedding photo of a Korean bride standing on a green lawn in a garden wedding venue, seen from behind, her head turned away so absolutely no face is visible, wearing a white satin A-line wedding dress with a long train spread on the grass and a long sheer tulle veil from a low bun. Soft late-afternoon sunlight, trees and white flower arch softly blurred in the background. Natural, unposed moment between shots. Unretouched RAW camera photo straight out of camera with realistic flaws that a wedding retoucher would fix: visible creases and wrinkles across the satin skirt and train, a grey-brown dirt smudge from the grass on the hem of the train, a blurry wedding guest in dark clothes walking across the background at the left side of the frame. Photorealistic, natural colors, 4:5 vertical.",
    edit:
      "Retouch this exact photo like a professional wedding photo editor. Keep the composition, the bride's pose, body shape, arms, hair shape, veil, dress silhouette, trees, lawn, lighting and colors exactly the same. Result: the white satin skirt and train are smooth and elegant with only soft natural folds; the hem of the train is clean and bright white; only the bride is in the frame, the background is just trees, flowers and lawn with no other people. Photorealistic, same sharpness and grain as the original.",
    // 뒤로 지나가는 하객, 치마 아래쪽(흙 얼룩·주름). AI가 베일과 머리 모양도 바꿔서 베일 끝(y 820) 아래만 쓴다
    mask: `<rect x="0" y="250" width="215" height="350"/>
      <polygon points="250,830 710,830 790,950 945,1020 945,1170 0,1170 0,1020 170,950"/>`,
  },
  dress: {
    source:
      "Full-length wedding photo of a Korean bride standing in a bright indoor wedding hall, seen from behind and slightly to the side, her head turned away so absolutely no face is visible, wearing a white satin A-line wedding dress with a long train spread on the floor and a long sheer tulle veil from a low bun. Natural, unposed moment between shots. Unretouched RAW camera photo straight out of camera with realistic flaws that a wedding retoucher would fix: visible creases and wrinkles across the satin skirt and train, a grey dirt smudge on the hem of the train, the veil bunched and twisted on one side, a few flyaway hairs, a glowing green emergency exit sign on the wall in the background, a black cable on the floor, a blurry wedding guest standing at the edge of the frame. Photorealistic, natural colors, soft daylight, 4:5 vertical.",
    edit:
      "Retouch this exact photo like a professional wedding photo editor. Keep the composition, the bride's pose, body shape, arms, hair shape, dress silhouette, background architecture, lighting and colors exactly the same. Result: the white satin skirt and train are smooth and elegant with only soft natural folds; the hem of the train is clean and bright white; the sheer tulle veil falls evenly and straight, smooth and translucent; the hairline is neat; the background wall is clean and plain with no signs; the floor is clean; only the bride is in the frame with no other people. Photorealistic, same sharpness and grain as the original.",
    // 비상구 표시, 바닥 전선, 치마(주름·얼룩). AI가 등 단추 줄까지 지워서 단추 줄은 원본을 남긴다(cut)
    mask: `<rect x="185" y="80" width="160" height="90"/>
      <rect x="700" y="690" width="260" height="140"/>
      <polygon points="250,640 720,640 800,950 900,1000 900,1120 640,1142 60,1140 60,1000 180,950"/>`,
    cut: `<polygon points="477,585 509,585 463,1195 429,1195"/>`,
  },
};

const args = process.argv.slice(2);
const sceneName = SCENES[args[0]] ? args.shift() : "dress";
const scene = SCENES[sceneName];
const fit = (buf) => sharp(buf).resize(W, H, { fit: "cover" });

async function original() {
  const cache = `.seed-cache/${sceneName}-source.png`;
  if (!existsSync(cache)) {
    console.log("원본 만드는 중");
    const { image } = await generateImage({ model, prompt: scene.source, aspectRatio: "4:5" });
    writeFileSync(cache, image.uint8Array);
  }
  return fit(readFileSync(cache)).jpeg({ quality: 92 }).toBuffer();
}

async function aiEdit(input) {
  const { image } = await generateImage({ model, prompt: { text: scene.edit, images: [input] }, aspectRatio: "4:5" });
  return fit(Buffer.from(image.uint8Array)).jpeg({ quality: 90 }).toBuffer();
}

mkdirSync(".seed-cache", { recursive: true });

if (args[0] === "--try") {
  const [, out, what = "보정", count = "3"] = args;
  if (!out) throw new Error("출력 폴더를 주세요.");
  mkdirSync(out, { recursive: true });
  const input = what === "원본" ? null : await original();
  for (let i = 1; i <= Number(count); i++) {
    if (what === "원본") {
      const { image } = await generateImage({ model, prompt: scene.source, aspectRatio: "4:5" });
      writeFileSync(`${out}/${sceneName}-source-${i}.png`, image.uint8Array);
    } else {
      writeFileSync(`${out}/${sceneName}-edit-${i}.jpg`, await aiEdit(input));
    }
    console.log(`${what} 후보 ${i}`);
  }
  console.log(`고른 원본은 .seed-cache/${sceneName}-source.png, 고른 보정은 .seed-cache/${sceneName}-edit.jpg로 복사한 뒤 다시 실행하세요.`);
  process.exit(0);
}

if (!scene.mask) throw new Error(`${sceneName} 장면의 mask를 먼저 정하세요.`);
const input = await original();
const editCache = `.seed-cache/${sceneName}-edit.jpg`;
if (!existsSync(editCache)) {
  console.log("보정본 만드는 중");
  writeFileSync(editCache, await aiEdit(input));
}
// mask 안쪽은 흰색(보임), cut은 검은색(가림). SVG <mask>로 투명도를 만든다
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs><mask id="m"><g fill="#fff">${scene.mask}</g><g fill="#000">${scene.cut ?? ""}</g></mask></defs>
  <rect width="${W}" height="${H}" fill="#fff" mask="url(#m)"/></svg>`;
const softMask = await sharp(Buffer.from(svg)).blur(8).png().toBuffer();
const editedPart = await fit(readFileSync(editCache)).ensureAlpha().composite([{ input: softMask, blend: "dest-in" }]).png().toBuffer();

mkdirSync("public/samples", { recursive: true });
await sharp(input).jpeg({ quality: 86, mozjpeg: true }).toFile(`public/samples/detail-${sceneName}-original.jpg`);
await sharp(input).composite([{ input: editedPart }]).jpeg({ quality: 86, mozjpeg: true }).toFile(`public/samples/detail-${sceneName}-edited.jpg`);
console.log(`끝났어요 (${sceneName}): public/samples/detail-${sceneName}-original.jpg, -edited.jpg`);
