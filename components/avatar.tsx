import { cn } from "@/lib/utils";

// 프로필 사진. 없으면 이름 첫 글자 (PRF-04)
export function Avatar({ url, name, size = "md" }: { url: string | null; name: string; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "size-20 text-2xl" : "size-11 text-base";
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={cn("shrink-0 rounded-full object-cover", cls)} />
  ) : (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-zinc-200 font-semibold text-zinc-600", cls)}>
      {name.slice(0, 1)}
    </span>
  );
}
