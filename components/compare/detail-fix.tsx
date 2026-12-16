import Image from "next/image";

// 원본 ↔ 보정본 한 쌍과 고친 곳 표시. 고친 곳마다 같은 자리를 확대해 나란히 보여 준다.
// x, y는 사진 안의 위치(%). zoom은 확대 배율.
// zoom을 주면 그 고친 곳만 배율을 바꾼다 (사람처럼 큰 것은 낮게)
export type DetailPoint = { label: string; before: string; after: string; x: number; y: number; zoom?: number };

type Props = {
  original: string;
  edited: string;
  points: DetailPoint[];
  zoom?: number;
  caption?: React.ReactNode;
};

// 확대 칸: 같은 사진을 배경으로 크게 깔고, 고친 곳이 가운데 오게 옮긴다 (가장자리에서는 사진 밖으로 나가지 않게 멈춘다)
// 사진은 4:5, 확대 칸은 2:1이라 세로로 보이는 몫이 가로보다 작다 (0.5 ÷ 1.25 = 0.4배)
function zoomStyle(url: string, p: DetailPoint, zoom: number): React.CSSProperties {
  const pos = (v: number, win: number) => {
    const start = Math.min(Math.max(v / 100 - win / 2, 0), 1 - win);
    return (start / (1 - win)) * 100;
  };
  return {
    backgroundImage: `url(${url})`,
    backgroundSize: `${zoom * 100}% auto`,
    backgroundPosition: `${pos(p.x, 1 / zoom)}% ${pos(p.y, 0.4 / zoom)}%`,
  };
}

function Marker({ n, x, y }: { n: number; x: number; y: number }) {
  return (
    // 고친 곳을 가리지 않게 속이 빈 동그라미로 두르고, 번호는 동그라미 위 오른쪽에 붙인다
    <span
      aria-hidden
      className="absolute aspect-square w-[12%] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.25),0_1px_4px_rgba(0,0,0,0.3)]"
      style={{ left: `${x}%`, top: `${y}%` }}
    >
      <span className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-[#171a20] text-[0.6875rem] font-semibold text-white">
        {n}
      </span>
    </span>
  );
}

function Photo({ url, label, points }: { url: string; label: string; points: DetailPoint[] }) {
  return (
    <figure className="min-w-0">
      <div className="relative aspect-[4/5] overflow-hidden rounded-md bg-[#e5e5e5]">
        <Image src={url} alt={label} fill sizes="(min-width: 768px) 36vw, 50vw" className="object-cover" />
        {points.map((p, i) => (
          <Marker key={p.label} n={i + 1} x={p.x} y={p.y} />
        ))}
      </div>
      <figcaption className="mt-2.5 text-sm font-medium text-[#171a20]">{label}</figcaption>
    </figure>
  );
}

export function DetailFix({ original, edited, points, zoom = 4, caption }: Props) {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
      <div className="grid grid-cols-2 gap-3 md:gap-4">
        <Photo url={original} label="원본" points={points} />
        <Photo url={edited} label="보정본" points={points} />
      </div>

      <ol className="flex flex-col gap-6">
        {points.map((p, i) => (
          <li key={p.label} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2">
            <span className="flex size-6 items-center justify-center rounded-full bg-[#171a20] text-xs font-semibold text-white">{i + 1}</span>
            <p className="self-center text-base leading-snug font-semibold text-[#171a20]">{p.label}</p>
            <div className="col-start-2 grid grid-cols-2 gap-2">
              {[
                { url: original, text: p.before },
                { url: edited, text: p.after },
              ].map((side) => (
                <div key={side.url}>
                  <div
                    role="img"
                    aria-label={side.text}
                    className="aspect-[2/1] rounded-md bg-no-repeat"
                    style={zoomStyle(side.url, p, p.zoom ?? zoom)}
                  />
                  <p className="mt-1.5 text-[0.8125rem] leading-snug text-[#5c5e62]">{side.text}</p>
                </div>
              ))}
            </div>
          </li>
        ))}
        {caption && <li className="text-[0.8125rem] leading-relaxed text-[#5c5e62]">{caption}</li>}
      </ol>
    </div>
  );
}
