// 브라우저에서 사진을 올리기 전에 줄인다. 휴대폰 사진도 용량 제한(보정본 5MB, 프로필 2MB) 안에 들어온다.
// 긴 변을 maxSide 이하로 줄이고 JPEG로 저장한다. 비율은 그대로라 보정 비교의 위치가 어긋나지 않는다.
export async function shrinkImage(file: File, maxSide: number, quality = 0.9): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("JPG, PNG, WEBP 사진만 올릴 수 있어요.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * ratio);
  const h = Math.round(bitmap.height * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("사진을 읽지 못했어요. 다른 사진으로 해 주세요.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
  if (!blob) throw new Error("사진을 줄이지 못했어요. 다른 사진으로 해 주세요.");
  return blob;
}

// 사진의 가로:세로 비율 (보정본이 원본과 같은 비율인지 확인할 때)
export async function aspectOf(file: Blob): Promise<number> {
  const b = await createImageBitmap(file);
  const r = b.width / b.height;
  b.close();
  return r;
}
