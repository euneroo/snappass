// ERD 그림 만들기: 스냅패스 ERD.dbml → assets/스냅패스 ERD.png·.pdf
// 실행 (저장소 루트에서): TOOLS=<playwright가 설치된 폴더> node "SNAP PASS 스냅패스/Claude outputs/erd-image.mjs" [출력 폴더]
// TOOLS 폴더에서 `npm i playwright` 한 번. 브라우저는 Windows에 깔린 Edge를 쓴다.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.join(process.env.TOOLS ?? '.', 'x.js'));
const { chromium } = require('playwright');

const DOC = 'SNAP PASS 스냅패스';
const OUT = process.argv[2] ?? path.join(DOC, 'assets');
const dbml = readFileSync(path.join(DOC, '스냅패스 ERD.dbml'), 'utf8').replace(/\r\n/g, '\n');
const ERD_MD = readFileSync(path.join(DOC, '스냅패스 ERD.md'), 'utf8');
const VERSION = ERD_MD.match(/# 스냅패스 ERD \((v[\d.]+)\)/)[1];
const SOURCE = 'https://github.com/euneroo/snappass/blob/main/SNAP%20PASS%20%EC%8A%A4%EB%83%85%ED%8C%A8%EC%8A%A4/%EC%8A%A4%EB%83%85%ED%8C%A8%EC%8A%A4%20ERD.dbml';

// ---- dbml 읽기 ----
const tables = {};
for (const m of dbml.matchAll(/^Table (\w+) \{\n([\s\S]*?)^\}/gm)) {
  const cols = [];
  for (const line of m[2].split('\n')) {
    if (/^\s*indexes \{/.test(line)) break;
    const c = line.match(/^\s+(\w+)\s+("[^"]+"|\w+)\s*(\[(.*)\])?/);
    if (!c) continue;
    const attrs = c[4] ?? '';
    cols.push({
      name: c[1],
      type: c[2].replaceAll('"', ''),
      pk: /\bpk\b/.test(attrs),
      nullable: !/\bpk\b|not null/.test(attrs),
    });
  }
  // 복합 기본 키: indexes { (a, b) [pk] }
  for (const k of m[2].matchAll(/\(([\w, ]+)\) \[pk\]/g)) {
    for (const n of k[1].split(',')) cols.find((c) => c.name === n.trim()).pk = true;
  }
  tables[m[1]] = cols;
}
const refs = [...dbml.matchAll(/^Ref: (\w+)\.(\w+) ([->]) (\w+)\.(\w+)/gm)].map((r) => ({
  from: r[1], fromCol: r[2], one: r[3] === '-', to: r[4], toCol: r[5],
}));
for (const r of refs) tables[r.from].find((c) => c.name === r.fromCol).fk = true;

// ---- 배치: 4열 ----
const columns = [
  { title: '사람·보정 비교', group: 'people', tables: ['client_profiles', 'editor_profiles', 'sample_photos', 'sample_edits'] },
  { title: '', group: 'people', tables: ['profiles', 'notifications', 'bookmarks'] },
  { title: '모집', group: 'recruit', tables: ['projects', 'project_works', 'ai_estimates', 'applications'] },
  { title: '거래', group: 'deal', tables: ['contracts', 'payments', 'deliveries', 'payouts', 'reviews'] },
];
const placed = columns.flatMap((c) => c.tables);
const missing = Object.keys(tables).filter((t) => !placed.includes(t));
if (missing.length) throw new Error('배치 안 된 테이블: ' + missing.join(', '));

const esc = (s) => s.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
const box = (name, group) => `
<div class="t ${group}" id="t-${name}">
  <div class="h">${name}</div>
  ${tables[name].map((c) => `<div class="r" id="c-${name}-${c.name}">
    <span class="k">${c.pk ? 'PK' : c.fk ? 'FK' : ''}</span>
    <span class="n${c.pk ? ' b' : ''}">${c.name}</span>
    <span class="y">${esc(c.type)}${c.nullable ? '?' : ''}</span></div>`).join('')}
</div>`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
body{font-family:'Malgun Gothic',sans-serif;color:#171A20;background:#fff;padding:40px 40px 36px;width:1848px}
h1{font-size:30px;font-weight:700}
.sub{font-size:15px;color:#5C5E62;margin-top:8px;line-height:1.6}
.sub a{color:#171A20}
.grid{position:relative;display:grid;grid-template-columns:repeat(4,324px);column-gap:156px;margin-top:34px}
.col{display:flex;flex-direction:column;gap:34px}
.ct{font-size:15px;font-weight:700;height:20px;margin-bottom:-20px}
.t{border:1.5px solid var(--c);border-radius:7px;overflow:hidden;background:#fff;position:relative;z-index:1}
.h{background:var(--c);color:#fff;font:600 16px Consolas,monospace;padding:8px 13px}
.r{display:flex;align-items:center;height:26px;padding:0 11px;border-top:1px solid #EEE;font:14px Consolas,monospace}
.k{width:34px;font-size:11px;font-weight:700;color:var(--c)}
.n{flex:1}.n.b{font-weight:700}
.y{color:#8E8E8E;font-size:12.5px}
.people{--c:#5B4FD6}.recruit{--c:#0E8A63}.deal{--c:#C2461A}
svg{position:absolute;left:0;top:0;overflow:visible;z-index:0}
.legend{display:flex;gap:36px;margin-top:40px;font-size:14px;color:#5C5E62}
</style></head><body>
<h1>스냅패스 ERD ${VERSION}</h1>
<p class="sub">테이블 ${Object.keys(tables).length}개 · 관계 ${refs.length}개 · 금액은 모두 원 단위 정수 · <b>?</b> 표시는 비어 있을 수 있는 칸<br>
원본: <a href="${SOURCE}">github.com/euneroo/snappass → SNAP PASS 스냅패스/스냅패스 ERD.dbml</a> (dbdiagram.io에 붙여 넣으면 같은 구조의 그림)</p>
<div class="grid" id="g">
${columns.map((c) => `<div class="col"><div class="ct">${c.title}</div>${c.tables.map((t) => box(t, c.group)).join('')}</div>`).join('')}
<svg id="s"></svg>
</div>
<div class="legend"><span>── 1 : N (점 ● 쪽이 N)</span><span>── 1 : 1 (양 끝 막대)</span><span>PK 기본 키 · FK 다른 표를 가리키는 칸</span></div>
<script>
const refs = ${JSON.stringify(refs)};
const colOf = ${JSON.stringify(Object.fromEntries(columns.flatMap((c, i) => c.tables.map((t) => [t, i]))))};
const color = { 0:'#5B4FD6', 1:'#5B4FD6', 2:'#0E8A63', 3:'#C2461A' };
const g = document.getElementById('g').getBoundingClientRect();
const s = document.getElementById('s');
s.setAttribute('width', g.width); s.setAttribute('height', g.height);
const rect = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return { l:r.left-g.left, r:r.right-g.left, y:r.top-g.top+r.height/2 }; };
let p = '';
for (const f of refs) {
  const a = rect('c-'+f.from+'-'+f.fromCol), b = rect('c-'+f.to+'-'+f.toCol);
  const ca = colOf[f.from], cb = colOf[f.to], c = color[ca];
  let x1, x2, d;
  if (ca === cb) { // 같은 열: 왼쪽으로 돌아 나간다
    x1 = a.l; x2 = b.l; const o = 34;
    d = 'M'+x1+' '+a.y+' C'+(x1-o)+' '+a.y+' '+(x2-o)+' '+b.y+' '+x2+' '+b.y;
  } else {
    const right = ca < cb; x1 = right ? a.r : a.l; x2 = right ? b.l : b.r;
    const m = (x2 - x1) / 2;
    d = 'M'+x1+' '+a.y+' C'+(x1+m)+' '+a.y+' '+(x2-m)+' '+b.y+' '+x2+' '+b.y;
  }
  p += '<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="1.6" opacity=".75"/>';
  if (f.one) {
    for (const [x,y] of [[x1,a.y],[x2,b.y]]) p += '<line x1="'+x+'" x2="'+x+'" y1="'+(y-6)+'" y2="'+(y+6)+'" stroke="'+c+'" stroke-width="2"/>';
  } else {
    p += '<circle cx="'+x1+'" cy="'+a.y+'" r="4" fill="'+c+'"/>';
  }
}
s.innerHTML = p;
</script></body></html>`;

mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, 'erd.html'), html);
const browser = await chromium.launch({ channel: 'msedge' }); // 이 PC의 Edge를 쓴다
const page = await browser.newPage({ viewport: { width: 1928, height: 1000 }, deviceScaleFactor: 1.6 });
await page.setContent(html);
const size = await page.evaluate(() => ({ w: document.body.scrollWidth, h: document.body.scrollHeight }));
await page.screenshot({ path: path.join(OUT, '스냅패스 ERD.png'), fullPage: true });
await page.pdf({ path: path.join(OUT, '스냅패스 ERD.pdf'), width: size.w + 'px', height: size.h + 1 + 'px', printBackground: true, pageRanges: '1' });
await browser.close();
console.log('완료', VERSION, Object.keys(tables).length, '테이블', refs.length, '관계', size);
