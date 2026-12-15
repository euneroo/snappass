import { chromium } from "playwright";
import { createClient } from "@supabase/supabase-js";
const BASE = "http://localhost:3000", PW = process.env.SEED_PASSWORD, OUT = import.meta.dirname + "/audit2/";
const a = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data: deal } = await a.from("contracts").select("id, project_id, editor_id").neq("status", "cancelled").limit(1).single();
const { data: proj } = await a.from("projects").select("id").eq("status", "recruiting").limit(1).single();
const b = await chromium.launch({ executablePath: "C:/Users/user/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe" });
const report = [];
async function shots(name, email, paths) {
  for (const [w, h, tag] of [[1280, 900, "d"], [375, 812, "m"]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    const errs = []; p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error") errs.push(m.text().slice(0, 120)); });
    if (email) {
      await p.goto(`${BASE}/login`); await p.fill('input[name="email"]', email); await p.fill('input[name="password"]', PW);
      await p.locator('form:has(input[name="email"]) button[type="submit"]').click(); await p.waitForURL((u) => !u.pathname.startsWith("/login"));
    }
    for (const [n, path] of paths) {
      errs.length = 0;
      const t0 = Date.now();
      const res = await p.goto(BASE + path, { waitUntil: "networkidle" }); const ms = Date.now() - t0;
      await p.waitForTimeout(400);
      const info = await p.evaluate(() => ({ title: document.title, overflow: document.documentElement.scrollWidth - innerWidth, h1: [...document.querySelectorAll("h1")].map(x => x.innerText.slice(0, 30)), small: [...document.querySelectorAll("a,button")].filter(x => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 32; }).length }));
      report.push(`${name}-${n}-${tag} status=${res.status()} ${ms}ms title="${info.title}" h1=${JSON.stringify(info.h1)} overflowX=${info.overflow} smallTargets=${info.small} errors=${JSON.stringify(errs.slice(0, 3))}`);
      await p.screenshot({ path: `${OUT}${name}-${n}-${tag}.png`, fullPage: true });
    }
    await ctx.close();
  }
}
await shots("guest", null, [["home", "/"], ["list", "/projects"], ["detail", `/projects/${proj.id}`], ["editors", "/editors"], ["profile", `/users/${deal.editor_id}`], ["login", "/login"], ["404", "/nope-page"]]);
await shots("client", "client1@snappass.test", [["home", "/"], ["deal", `/deals/${deal.id}`], ["new", "/projects/new"], ["myproj", "/me/projects"], ["apps", `/me/projects/${deal.project_id}/applications`], ["me", "/me"], ["pay", "/me/payments"], ["notif", "/notifications"]]);
await shots("editor", "editor1@snappass.test", [["home", "/"], ["me", "/me"], ["myapps", "/me/applications"], ["bm", "/me/bookmarks"], ["detail", `/projects/${proj.id}`]]);
await b.close();
console.log(report.join("\n"));
