import type { Metadata } from "next";
import { EmptyState, PageShell, PageTitle } from "@/components/page-shell";
import { requireMe } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { markAllRead, openNotification } from "./actions";

export const metadata: Metadata = { title: "알림 · 스냅패스" };

function when(d: string) {
  const diff = (Date.now() - new Date(d).getTime()) / 60000;
  if (diff < 1) return "방금";
  if (diff < 60) return `${Math.floor(diff)}분 전`;
  if (diff < 60 * 24) return `${Math.floor(diff / 60)}시간 전`;
  return new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "long", day: "numeric" }).format(new Date(d));
}

// 알림 (IA /notifications, NTF-03~05). 누르면 읽음 처리되고 관련 화면으로 간다
export default async function NotificationsPage() {
  const me = await requireMe("/notifications");
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, message, link, read_at, created_at")
    .eq("user_id", me.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const rows = data ?? [];
  const unread = rows.filter((n) => !n.read_at).length;

  return (
    <PageShell width="narrow">
      <PageTitle title="알림">
        {unread > 0 && (
          <form action={markAllRead}>
            <button type="submit" className="h-11 rounded-md border border-zinc-300 bg-white px-4 text-sm hover:border-zinc-900">
              모두 읽음
            </button>
          </form>
        )}
      </PageTitle>

      <div className="mt-6">
        {rows.length === 0 ? (
          <EmptyState title="아직 알림이 없어요">
            <p>지원, 수락, 마감 소식이 여기에 와요.</p>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-white">
            {rows.map((n) => (
              <li key={n.id}>
                <form action={openNotification.bind(null, n.id)}>
                  <button
                    type="submit"
                    className={cn(
                      "flex w-full items-start gap-3 px-5 py-4 text-left hover:bg-[#f7f7f6]",
                      !n.read_at && "bg-brand/[0.04]",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn("mt-2 size-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-brand")}
                    />
                    <span className="flex flex-1 flex-col gap-1">
                      <span className={cn("text-[0.95rem] leading-relaxed", n.read_at ? "text-zinc-600" : "font-medium text-zinc-950")}>
                        {n.message}
                        {!n.read_at && <span className="sr-only"> (안 읽음)</span>}
                      </span>
                      <span className="text-xs text-zinc-500">{when(n.created_at)}</span>
                    </span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PageShell>
  );
}
