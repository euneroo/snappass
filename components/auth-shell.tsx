import Image from "next/image";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

// 로그인·역할 선택처럼 메뉴가 필요 없는 화면의 틀. 랜딩과 같은 규칙(흰 바탕, 먹색, 로고 이미지).
// photo를 켜면 큰 화면에서 왼쪽 절반에 랜딩 첫 사진을 둔다 (로그인 화면).
export function AuthShell({ children, photo = false }: { children: React.ReactNode; photo?: boolean }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-white text-ink">
      <div className="flex flex-1 lg:grid lg:grid-cols-2">
        {photo && (
          <div className="relative hidden lg:block">
            <Image
              src="/brand/hand-off.jpg"
              alt=""
              fill
              // 세로로 긴 칸을 가로 사진(약 2:1)으로 채워서, 사진 폭이 화면 높이의 약 2배로 그려진다.
              // 50vw로 두면 작은 파일을 받아 크게 늘려 흐려진다 (12/17 사용자 지적)
              sizes="200vh"
              quality={90}
              className="object-cover object-[45%_70%]"
            />
          </div>
        )}
        <div className={photo ? "flex flex-1 flex-col" : "flex flex-1 flex-col lg:col-span-2"}>
          <header>
            <div className="mx-auto flex max-w-6xl items-center px-5 py-3 md:px-8">
              <Link href="/" className="flex min-h-11 items-center">
                <BrandLogo />
              </Link>
            </div>
          </header>
          <main className="flex flex-1 justify-center px-5 py-10 md:py-16 lg:items-center lg:py-12">{children}</main>
        </div>
      </div>
    </div>
  );
}
