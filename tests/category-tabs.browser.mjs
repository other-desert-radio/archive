// Build first, then run: bun tests/category-tabs.browser.mjs
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { URL } from "node:url";
import { promisify } from "node:util";
import { file, serve } from "bun";
const { Response } = globalThis;
const exec = promisify(execFile);
const session = "category-tabs";
async function browser(...args) {
	const { stdout } = await exec("agent-browser", ["--session", session, ...args]);
	return stdout.trim();
}

const server = serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
 const path = new URL(request.url).pathname.replace(/^\//, "");
 const assetPath = path && !path.split("/").at(-1).includes(".") ? `${path.replace(/\/$/, "")}/index.html` : path || "index.html";
 const asset = file(`dist/${assetPath}`);
 return await asset.exists() ? new Response(asset) : new Response("Missing", { status: 404 });
}});
async function evaluate(code) { return JSON.parse(await browser("eval", code)); }
async function scroll(y) {
 await evaluate(`window.scrollTo(0, ${y}); true`);
 await evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))");
}
try {
 await browser("open", String(server.url));
 await browser("wait", "main input[type=search]");
 for (const width of [320, 332, 750, 1440, 1920]) {
  await browser("set", "viewport", String(width), "800");
  await scroll(0);
  assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true, `${width}px has no overflow`);
  assert.equal(await evaluate("getComputedStyle(document.querySelector('[aria-current=page]')).textDecorationLine"), "none");
 }
 const reservedHeight = await evaluate("document.querySelector('[data-category-tabs]').getBoundingClientRect().height");
 await scroll(600);
 assert.equal(await evaluate("document.querySelector('[data-category-tabs]').getBoundingClientRect().height"), reservedHeight, "initial pinning preserves layout height");
 assert.equal(await evaluate("document.querySelector('.tabs-strip').getAnimations().length"), 0, "initial downward scroll does not animate a floating strip");
 assert.equal(await evaluate("document.querySelector('[data-category-tabs]').hasAttribute('data-revealed')"), false);
 assert.equal(await evaluate("getComputedStyle(document.querySelector('[data-archive-search]')).position"), "sticky");
 await scroll(596);
 assert.equal(await evaluate("document.querySelector('[data-category-tabs]').hasAttribute('data-revealed')"), false);
 await scroll(588);
 assert.equal(await evaluate("document.querySelector('[data-category-tabs]').hasAttribute('data-revealed')"), true);
 await browser("wait", "--fn", "document.querySelector('.tabs-strip').getAnimations().length === 0");
 const layout = await evaluate(`(() => {
 const search = document.querySelector('[data-archive-search]');
 return { top: search.getBoundingClientRect().top, bottom: document.querySelector('.tabs-strip').getBoundingClientRect().bottom, background: getComputedStyle(search.querySelector("input")).backgroundColor };
 })()`);
 assert.ok(Math.abs(layout.top - layout.bottom) < 2, JSON.stringify(layout));
 assert.equal(layout.background, "rgb(255, 255, 255)");
 await scroll(600);
 assert.equal(await evaluate("document.querySelector('[data-category-tabs]').hasAttribute('data-revealed')"), false);
 await browser("focus", "main input[type=search]");
 assert.ok(await evaluate("scrollY > 0"), "focus alone does not reset scrolling");
 await browser("fill", "main input[type=search]", "a");
 await browser("wait", "--fn", "scrollY === 0 && !document.querySelector('[data-category-tabs]').hasAttribute('data-floating')");
 assert.equal(await evaluate("document.activeElement === document.querySelector('main input[type=search]')"), true);
 assert.equal(await evaluate("getComputedStyle(document.querySelector('[data-archive-search]')).backgroundColor"), "rgba(0, 0, 0, 0)");
 const detail = await evaluate("document.querySelector('main a[href*=\"/shows/\"]')?.getAttribute('href')");
 assert.ok(detail, "show detail link exists");
 await browser("click", `main a[href='${detail}']`);
 await browser("wait", "[data-back-menu]");
 await evaluate("document.querySelector('.leading-box').focus(); true");
 assert.equal(await evaluate("String(document.querySelector('[data-back-menu]').hasAttribute('data-open'))"), "true");
 await browser("press", "Escape");
 assert.equal(await evaluate("String(document.querySelector('[data-back-menu]').hasAttribute('data-open'))"), "false");
 console.log("Category scrolling, search spacing, responsive tabs, and back menu passed");
} finally { await browser("close"); server.stop(true); }
