// 서버 인터페이스 명세서 PDF 만들기: 스냅패스 서버 인터페이스 명세서.md → assets/스냅패스 서버 인터페이스 명세서.pdf
// 실행 (저장소 루트에서): TOOLS=<playwright·marked가 설치된 폴더> node "SNAP PASS 스냅패스/Claude outputs/spec-pdf.mjs" [출력 폴더]
// TOOLS 폴더에서 `npm i playwright marked` 한 번. 브라우저는 Windows에 깔린 Edge를 쓴다.
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(path.join(process.env.TOOLS ?? '.', 'x.js'));
const { chromium } = require('playwright');
const { marked } = require('marked');

const DOC = 'SNAP PASS 스냅패스';
const NAME = '스냅패스 서버 인터페이스 명세서';
const OUT = process.argv[2] ?? path.join(DOC, 'assets');
const md = readFileSync(path.join(DOC, NAME + '.md'), 'utf8').replace(/\r\n/g, '\n');
const VERSION = md.match(/\((v[\d.]+)\)/)[1];
const SOURCE = 'https://github.com/euneroo/snappass/blob/main/' + encodeURI(`${DOC}/${NAME}.md`);

const body = marked.parse(md, { breaks: true }).replace(
  '</h1>',
  `</h1><p class="src">원본: <a href="${SOURCE}">github.com/euneroo/snappass → ${DOC}/${NAME}.md</a></p>`,
);

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
body{font-family:'Malgun Gothic',sans-serif;color:#171A20;font-size:10.5pt;line-height:1.65}
h1{font-size:20pt;margin:0 0 4px}
h2{font-size:14pt;margin:26px 0 8px;padding-bottom:4px;border-bottom:1.5px solid #171A20;break-after:avoid}
h3{font-size:11.5pt;margin:18px 0 4px;break-after:avoid}
p,li{margin:3px 0} ul{padding-left:20px;margin:4px 0}
code{font-family:Consolas,'Malgun Gothic',monospace;font-size:9.5pt;background:#F4F4F4;padding:1px 4px;border-radius:3px}
pre{background:#F4F4F4;padding:10px;border-radius:4px;white-space:pre-wrap}
table{border-collapse:collapse;margin:8px 0;font-size:9.5pt} th,td{border:1px solid #D0D1D2;padding:4px 7px;text-align:left}
th{background:#F4F4F4}
a{color:#171A20}
.src{color:#5C5E62;font-size:9.5pt;margin-bottom:14px}
</style></head><body>${body}</body></html>`;

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
await page.setContent(html);
await page.pdf({
  path: path.join(OUT, NAME + '.pdf'),
  format: 'A4',
  margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
  displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: `<div style="font:8pt 'Malgun Gothic';color:#8E8E8E;width:100%;text-align:center">${NAME} ${VERSION} · <span class="pageNumber"></span> / <span class="totalPages"></span></div>`,
});
await browser.close();
console.log('완료', VERSION);
