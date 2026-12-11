import { SiteHeader } from "@/components/site-header";
import { getViewer } from "@/lib/auth";
import { cn } from "@/lib/utils";

// 헤더 + 본문 틀. 화면마다 같은 바탕과 폭을 쓴다
export async function PageShell({
  children,
  width = "wide",
  className,
}: {
  children: React.ReactNode;
  width?: "wide" | "narrow" | "form";
  className?: string;
}) {
  const { viewer, unread } = await getViewer();
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#f7f7f6] text-zinc-950">
      <SiteHeader viewer={viewer} unread={unread} />
      <main
        className={cn(
          "mx-auto w-full flex-1 px-5 py-8 md:px-8 md:py-12",
          width === "wide" && "max-w-6xl",
          width === "narrow" && "max-w-3xl",
          width === "form" && "max-w-2xl",
          className,
        )}
      >
        {children}
      </main>
    </div>
  );
}

// 성공 뒤 위에 뜨는 한 줄 안내 (화면 설계 1-7 "성공 뒤")
export function Notice({ children, tone = "ok" }: { children: React.ReactNode; tone?: "ok" | "error" }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "mb-6 rounded-md border px-4 py-3 text-[0.95rem] leading-relaxed",
        tone === "ok" ? "border-brand/30 bg-brand/5 text-zinc-800" : "border-red-300 bg-red-50 text-red-800",
      )}
    >
      {children}
    </p>
  );
}

export function PageTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-sm font-semibold text-brand">{eyebrow}</p>}
        <h1 className="mt-1 text-[1.6rem] font-bold tracking-[-0.03em]">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-zinc-300 bg-white px-6 py-12">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-3 text-[0.95rem] text-zinc-600">{children}</div>}
    </div>
  );
}
