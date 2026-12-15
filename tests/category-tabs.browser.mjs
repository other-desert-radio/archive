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
async function settled() {
 await browser("wait", "--fn", "document.querySelector('.tabs-strip').getAnimations().length === 0 && document.querySelector('[data-archive-search]')?.getAnimations().length !== 1");
}
async function state() {
 return evaluate(`(() => {
  const tabs = document.querySelector('[data-category-tabs]');
  const strip = tabs.querySelector('.tabs-strip');
  const search = document.querySelector('[data-archive-search]');
  return { floating: tabs.hasAttribute('data-floating'), revealed: tabs.hasAttribute('data-revealed'),
   height: tabs.offsetHeight, font: getComputedStyle(strip.querySelector('.tabs')).fontSize,
   inert: strip.inert, searchWidth: search?.getBoundingClientRect().width,
   searchTop: search?.getBoundingClientRect().top, tabsBottom: strip.getBoundingClientRect().bottom,
   pageHeight: document.documentElement.scrollHeight };
 })()`);
}
try {
 for (const path of ["", "djs", "explore", "history"]) {
  await browser("open", new URL(path, server.url).href);
  await browser("wait", "[data-category-tabs]");
  if (path !== "history") {
   await browser("wait", "--fn", "!!document.querySelector('[data-archive-search]') && !document.querySelector('main astro-island[ssr]')");
  }
  for (const width of [320, 332, 750, 1440, 1920]) {
   await browser("set", "viewport", String(width), "800");
   await scroll(0);
   const initial = await state();
   assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true, `${path} at ${width}px has no overflow`);
   assert.equal(initial.floating, false);
   assert.equal(await evaluate("getComputedStyle(document.querySelector('[data-site-header] > nav')).display"), "none", "category pages hide the navbar");
   assert.equal(await evaluate("document.querySelector('[data-category-tabs] h1').textContent"), "OTHER DESERT RADIO / ARCHIVE");
   assert.equal(await evaluate("document.querySelector('[data-category-tabs]').getBoundingClientRect().top"), 0, "category header starts at the viewport top");
   // Give the short Saved page enough content to exercise its reveal too.
   await evaluate("document.querySelector('main').style.minHeight = '2000px'; true");
   await scroll(600);
   const down = await state();
   assert.equal(down.floating, true);
   assert.equal(down.revealed, false);
   assert.equal(down.inert, true);
   assert.equal(down.height, initial.height, "floating preserves tab flow height");
   assert.equal(down.font, initial.font, "tabs never compress");
   assert.equal(down.searchWidth, initial.searchWidth, "search retains full current width");
   const height = down.pageHeight;
   await scroll(596);
   assert.equal((await state()).revealed, false, "4px upward jitter does not reveal");
   await scroll(588);
   await settled();
   const up = await state();
   assert.equal(up.revealed, true);
   assert.equal(up.inert, false);
   assert.equal(up.pageHeight, height, "reveal preserves document geometry");
   if (path !== "history") {
    assert.ok(Math.abs(up.searchTop - up.tabsBottom) < 2, JSON.stringify(up));
    assert.equal(up.searchWidth, initial.searchWidth);
    assert.equal(await evaluate("getComputedStyle(document.querySelector('main input')).backgroundColor"), "rgb(255, 255, 255)");
   }
   assert.notEqual(await evaluate("getComputedStyle(document.querySelector('main'), '::before').clipPath"), "inset(0px 0px 100%)");
   await scroll(600);
   assert.equal((await state()).revealed, false);
   if (path !== "history") {
    async function approach(pointerType, distance) {
     await evaluate(`(() => {
      const search = document.querySelector('[data-archive-search]');
      const bounds = search.getBoundingClientRect();
      search.dispatchEvent(new PointerEvent('pointermove', {bubbles:true, pointerType:'${pointerType}', clientX:bounds.left + bounds.width / 2, clientY:bounds.bottom + ${distance}}));
      return true;
     })()`);
     await scroll(600);
    }
    await approach("touch", 12);
    assert.equal((await state()).revealed, false, "touch proximity does not reveal tabs");
    await approach("mouse", 30);
    assert.equal((await state()).revealed, false, "mouse outside search does not reveal tabs");
    await approach("mouse", 12);
    await settled();
    assert.equal((await state()).revealed, false, "mouse near search does not reveal tabs");
    await approach("mouse", -12);
    await settled();
    assert.equal((await state()).revealed, false, "mouse inside search does not reveal tabs");
    await scroll(620);
    assert.equal((await state()).revealed, false, "downward scrolling keeps tabs hidden");
   }
   await scroll(0);
   assert.equal((await state()).floating, false);
  }
 }
 await browser("open", String(server.url));
 await browser("wait", "[data-archive-search]");
 await scroll(600);
 await scroll(580);
 await settled();
 await browser("click", "[data-category-tabs] a[aria-label='Browse DJs']");
 await browser("wait", "--fn", "location.pathname === '/djs' && !!document.querySelector('[data-archive-search]')");
 assert.equal(await evaluate("scrollY"), 0, "category navigation starts normally at the top");
 await browser("back");
 await browser("wait", "--fn", "location.pathname === '/' && scrollY > 0");
 await browser("reload");
 await browser("wait", "--fn", "!!document.querySelector('[data-category-tabs][data-floating]')");
 await browser("forward");
 await browser("wait", "--fn", "location.pathname === '/djs' && scrollY === 0");
 await browser("set", "media", "reduced-motion", "reduce");
 await scroll(600);
 await scroll(580);
 assert.equal(await evaluate("getComputedStyle(document.querySelector('.tabs-strip')).transitionDuration"), "0s");
 assert.equal(await evaluate("getComputedStyle(document.querySelector('[data-archive-search]')).transitionDuration"), "0s");
 console.log("Floating search width, upward tabs, stable geometry, responsive layouts, history restoration and reduced motion passed.");
} catch (error) {
 console.error(await evaluate("({ url: location.href, text: document.body.innerText.slice(0, 500) })"));
 throw error;
} finally { await browser("close"); server.stop(true); }
