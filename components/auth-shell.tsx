import Image from "next/image";
import Link from "next/link";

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
              sizes="50vw"
              quality={90}
              className="object-cover object-[45%_70%]"
            />
          </div>
        )}
        <div className={photo ? "flex flex-1 flex-col" : "flex flex-1 flex-col lg:col-span-2"}>
          <header>
            <div className="mx-auto flex max-w-6xl items-center px-5 py-3 md:px-8">
              <Link href="/" className="flex items-center py-1.5">
                <Image src="/brand/logo.png" alt="snap pass 스냅패스 홈" width={739} height={522} className="h-9 w-auto" />
              </Link>
            </div>
          </header>
          <main className="flex flex-1 justify-center px-5 py-10 md:py-16 lg:items-center lg:py-12">{children}</main>
        </div>
      </div>
    </div>
  );
}
