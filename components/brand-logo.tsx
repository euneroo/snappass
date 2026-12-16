import Image from "next/image";

// 헤더 로고 (2026-12-16 새 로고). 서비스 안에서는 도형 없는 두 줄 로고만 쓴다 (12/16 사용자 결정).
// 한 줄 로고와 도형이 든 로고는 발표 자료용으로 파일만 둔다.
// 아래 줄 "pass"의 p 꼬리 때문에 글자 덩어리가 상자 가운데보다 약 2px 위에 있다. 옆 메뉴와 눈높이를 맞추려고 2px 내린다.
// SVG라 next/image가 최적화 없이 그대로 내보낸다. width/height는 SVG viewBox 비율(1082.4×575.2)에 맞춘 값이다.
export function BrandLogo() {
  return (
    <Image
      src="/brand/snappass-logo-stacked.svg"
      alt="snap pass"
      width={1082}
      height={575}
      className="h-9 w-auto translate-y-0.5"
    />
  );
}
