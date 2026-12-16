import Image from "next/image";
import { cn } from "@/lib/utils";

// 헤더 로고 (2026-12-16 새 로고). SVG라 next/image가 최적화 없이 그대로 내보낸다.
// width/height는 SVG viewBox 비율(가로형 2602×345, 심볼 545×365)에 맞춘 값이다.
// compact: 휴대폰에서는 심볼만 보인다. 가로형(약 180px)을 두면 비로그인 메뉴 셋과 한 줄에 다 안 들어간다.
// 흰색(-white) 버전은 어두운 사진 위에 올릴 때를 위해 파일만 둔다. 지금 랜딩 첫 사진은 밝아서 먹색을 쓴다.
export function BrandLogo({ compact = false }: { compact?: boolean }) {
  const full = (
    <Image
      src="/brand/snappass-logo-horizontal-symbol.svg"
      alt="snap pass"
      width={2602}
      height={345}
      className={cn("h-7 w-auto", compact && "hidden md:block")}
    />
  );
  if (!compact) return full;
  return (
    <>
      <Image src="/brand/snappass-symbol.svg" alt="snap pass" width={545} height={365} className="h-7 w-auto md:hidden" />
      {full}
    </>
  );
}
