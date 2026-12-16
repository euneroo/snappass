// 랜딩 보정 비교 칸의 "편집자마다 다른 스타일" 예시 사진 3장 (2026-12-17 사용자 요청).
// 실행: node scripts/make-landing-styles.mjs   (AI 키 필요 없음. 먼저 make-landing-detail.mjs garden으로 만든 디테일 보정본이 있어야 한다)
//
// 디테일을 고친 야외 정원 신부 보정본(public/samples/detail-garden-edited.jpg)에
// 시드 편집자 3명의 색감 스타일(scripts/seed-samples.mjs의 STYLES와 같은 이름)을 입힌다.
// 같은 원본이라도 편집자마다 색감이 다르다는 것을 보여 주는 시연용 예시다.
import sharp from "sharp";

const BASE = "public/samples/detail-garden-edited.jpg";

// linear [대비, 밝기 더하기], recomb: 색 섞기 (seed-samples.mjs보다 조금 세게: 작은 사진에서도 차이가 보이게)
const STYLES = {
  // 흰 드레스가 하얗게 날아가지 않게 밝기는 linear로 어두운 쪽만 올린다 (0.9 × 255 + 22 ≈ 251)
  natural: { mod: { brightness: 1.0, saturation: 1.06 }, linear: [1.08, -6], recomb: [[1.02, 0.02, 0], [0, 1.0, 0], [0, 0, 0.96]] },
  bright: { mod: { brightness: 1.04, saturation: 0.9 }, linear: [0.9, 22], recomb: [[1.0, 0.02, 0.02], [0, 1.0, 0.02], [0, 0.02, 1.02]] },
  film: { mod: { brightness: 0.98, saturation: 0.72, hue: -6 }, linear: [0.82, 26], recomb: [[1.0, 0.07, 0], [0.02, 0.96, 0.03], [0.05, 0.07, 0.8]] },
};

for (const [name, s] of Object.entries(STYLES)) {
  let img = sharp(BASE).modulate(s.mod).linear(s.linear[0], s.linear[1]);
  if (s.recomb) img = img.recomb(s.recomb);
  const out = `public/samples/style-garden-${name}.jpg`;
  await img.resize(720, 900).jpeg({ quality: 84, mozjpeg: true }).toFile(out);
  console.log(`만듦: ${out}`);
}
