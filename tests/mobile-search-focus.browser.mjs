// Build first, then run: bun tests/mobile-search-focus.browser.mjs
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { URL } from "node:url";
import { promisify } from "node:util";
import { file, serve } from "bun";

const { Response } = globalThis;
const exec = promisify(execFile);
const server = serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
 const path = new URL(request.url).pathname.replace(/^\//, "");
 const assetPath = path && !path.split("/").at(-1).includes(".") ? `${path.replace(/\/$/, "")}/index.html` : path || "index.html";
 const asset = file(`dist/${assetPath}`);
 return await asset.exists() ? new Response(asset) : new Response("Missing", { status: 404 });
}});
async function browser(...args) {
 const { stdout } = await exec("agent-browser", ["--session", "mobile-search-focus", ...args]);
 return stdout.trim();
}
async function evaluate(code) { return JSON.parse(await browser("eval", code)); }
const input = "main input[type=search]";
try {
 await browser("open", String(server.url));
 await browser("wait", "--fn", "!!document.querySelector('[data-archive-search]') && !document.querySelector('main astro-island[ssr]')");
 for (const [width, reduced] of [[390, false], [390, true], [1440, false]]) {
  await browser("set", "viewport", String(width), "844");
  await browser("set", "media", "light", ...(reduced ? ["reduced-motion"] : []));
  await evaluate(`(() => {
   document.activeElement?.blur();
   window.scrollTo(0, 600);
   window.searchScrollCalls = [];
   window.originalSearchScrollTo ??= window.scrollTo.bind(window);
   window.scrollTo = (...args) => { window.searchScrollCalls.push(args[0]); window.originalSearchScrollTo(...args); };
   return true;
  })()`);
  await browser("wait", "[data-archive-search][data-stuck]");
  await browser("click", input);
  assert.equal(await evaluate(`document.activeElement === document.querySelector('${input}')`), true, "tap focuses input");
  assert.equal(await evaluate("window.searchScrollCalls.some(call => typeof call === 'object')"), false, "click does not scroll the page");
  if (width <= 600) {
   await browser("wait", "[data-category-tabs][data-revealed]");
   assert.equal(await evaluate("scrollY"), 600, "mobile search preserves scroll position");
   assert.equal(await evaluate(`document.activeElement === document.querySelector('${input}')`), true, "focus survives tab reveal");
   await browser("wait", "--fn", "document.querySelector('[data-archive-search]').getAnimations().length === 0");
   const pinnedTop = await evaluate("document.querySelector('[data-archive-search]').getBoundingClientRect().top");
   for (const y of [850, 800]) {
    await evaluate(`window.scrollTo(0, ${y}); true`);
    await evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))");
    assert.equal(await evaluate("document.querySelector('[data-category-tabs]').hasAttribute('data-revealed')"), true, "focused mobile search keeps tabs revealed while scrolling");
    assert.ok(Math.abs(await evaluate("document.querySelector('[data-archive-search]').getBoundingClientRect().top") - pinnedTop) < 1, "focused search stays pinned");
    assert.equal(await evaluate(`document.activeElement === document.querySelector('${input}')`), true);
   }
   await evaluate("document.activeElement.blur(); window.scrollTo(0, 850); true");
   await browser("wait", "--fn", "!document.querySelector('[data-category-tabs]').hasAttribute('data-revealed')");
  }

  await browser("fill", input, "a");
  await browser("wait", "--fn", "scrollY === 0");
  assert.equal(await evaluate(`document.activeElement === document.querySelector('${input}')`), true, "typing scrolls to top without losing focus");
  await browser("fill", input, "");

 }
 await browser("open", new URL("djs", server.url).href);
 await browser("wait", "--fn", "!!document.querySelector('[data-archive-search]') && !document.querySelector('main astro-island[ssr]') && !document.querySelector('main [role=status]')");
 await browser("set", "viewport", "390", "844");
 await evaluate("document.activeElement?.blur(); window.scrollTo(0, 600); true");
 await browser("wait", "[data-category-tabs][data-floating]");
 await evaluate("window.scrollTo(0, 580); true");
 await browser("wait", "[data-category-tabs][data-revealed]");
 await browser("wait", "--fn", "document.querySelector('[data-archive-search]').getAnimations().length === 0");
 const geometry = await evaluate(`(() => {
  const tabs = document.querySelector('[data-category-tabs]');
  return { height: tabs.offsetHeight, bottom: tabs.getBoundingClientRect().bottom + scrollY,
   searchAnchor: document.querySelector('[data-scroll-reveal-anchor]').getBoundingClientRect().top + scrollY };
 })()`);
 for (const y of [geometry.bottom + 1, geometry.bottom - 1, geometry.bottom - geometry.height / 2, geometry.bottom - geometry.height, geometry.bottom - geometry.height - 1, 0]) {
  await evaluate(`window.scrollTo(0, ${y}); true`);
  await evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))");
  const position = await evaluate(`(() => {
   const search = document.querySelector('[data-archive-search]');
   return { y:scrollY, top:search.getBoundingClientRect().top,
    animations:search.getAnimations().length,
    background:getComputedStyle(search.querySelector('input')).backgroundColor,
    maskAnimations:document.querySelector('main').getAnimations().length };
  })()`);
  const expected = Math.max(geometry.height, geometry.searchAnchor - position.y);
  assert.ok(Math.abs(position.top - expected) <= 2, JSON.stringify({position, expected, geometry}));
  if (y < geometry.bottom) {
   assert.equal(position.animations, 0, "search handoff follows scroll without trailing animation");
   assert.equal(position.maskAnimations, 0, "background does not wipe during handoff");
  }
  if (y === 0) assert.equal(position.background, "rgba(0, 0, 0, 0)", "resting search is transparent");
 }
 console.log("Return-to-top handoff preserves search position without trailing animations.");
 await evaluate("document.activeElement?.blur(); window.scrollTo(0, document.documentElement.scrollHeight); true");
 await browser("wait", "--fn", "document.querySelector('[data-category-tabs]').hasAttribute('data-floating') && !document.querySelector('[data-category-tabs]').hasAttribute('data-revealed')");
 await evaluate(`(async () => {
  const descriptor = Object.getOwnPropertyDescriptor(window, 'scrollY');
  const bottom = window.scrollY;
  try {
   for (const y of [bottom + 80, bottom + 40, bottom]) {
    Object.defineProperty(window, 'scrollY', {configurable:true, value:y});
    window.dispatchEvent(new Event('scroll'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    if (document.querySelector('[data-category-tabs]').hasAttribute('data-revealed')) throw new Error('Bottom bounce revealed tabs');
   }
  } finally { Object.defineProperty(window, 'scrollY', descriptor); }
  return true;
 })()`);
 console.log("Bottom overscroll does not reveal tabs.");
 console.log("Mobile tap focuses search and reveals tabs without scrolling; reduced motion and desktop behavior pass.");
} finally {
 await browser("close");
 server.stop(true);
}
