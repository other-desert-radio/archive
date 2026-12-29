// Run: bun tests/scroll-reveal.browser.mjs (requires agent-browser).
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { URL } from "node:url";
import { promisify } from "node:util";
import { build, file, serve } from "bun";

const { Response } = globalThis;
const exec = promisify(execFile);
const bundle = await build({ entrypoints: ["src/components/scroll-reveal.ts"], target: "browser" });
assert.ok(bundle.success, bundle.logs.join("\n"));
const server = serve({ hostname: "127.0.0.1", port: 0, fetch(request) {
 const path = new URL(request.url).pathname;
 if (path === "/controller.js") return new Response(bundle.outputs[0]);
 if (path === "/global.css") return new Response(file("src/styles/global.css"));
 if (path === "/styles.css") return new Response(file("src/styles/styles.css"));
 if (path.startsWith("/fonts/") || path.startsWith("/backgrounds/")) return new Response(file(`public${path}`));
 return new Response(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
 <link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/global.css">
 <style>#first > div {height:64px} #second > div {height:96px} [data-scroll-reveal-follow] {height:44px;background:white} main {height:2000px}</style>
 <div id="first" data-scroll-reveal><div data-scroll-reveal-strip><button type="button">First strip</button></div></div>
 <div style="height:40px"></div>
 <div id="second" data-scroll-reveal><div data-scroll-reveal-strip><input aria-label="Strip field"></div></div>
 <span data-scroll-reveal-anchor></span><div data-scroll-reveal-follow><input aria-label="Follower field"></div>
 <main></main><script type="module">import {setupScrollRevealBehavior} from '/controller.js'; setupScrollRevealBehavior();</script>`, {headers:{'Content-Type':'text/html'}});
}});
async function browser(...args) {
 return (await exec("agent-browser", ["--session", "scroll-reveal", ...args])).stdout.trim();
}
async function evaluate(code) { return JSON.parse(await browser("eval", code)); }
async function scroll(y) {
 await evaluate(`window.scrollTo(0, ${y}); true`);
 await evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))");
}
async function settled() {
 await browser("wait", "--fn", "[...document.querySelectorAll('[data-scroll-reveal-strip], [data-scroll-reveal-follow]')].every(el => el.getAnimations().length === 0)");
}
async function geometry() {
 return evaluate(`(() => {
  const first = document.querySelector('#first'); const second = document.querySelector('#second');
  return {firstHeight:first.offsetHeight, secondHeight:second.offsetHeight,
   firstTop:first.firstElementChild.getBoundingClientRect().top,
   firstBottom:first.firstElementChild.getBoundingClientRect().bottom,
   secondTop:second.firstElementChild.getBoundingClientRect().top,
   secondBottom:second.firstElementChild.getBoundingClientRect().bottom,
   secondVisualHeight:second.firstElementChild.getBoundingClientRect().height,
   followerTop:document.querySelector('[data-scroll-reveal-follow]').getBoundingClientRect().top,
   total:parseFloat(document.documentElement.style.getPropertyValue('--scroll-reveal-height'))};
 })()`);
}
try {
 for (const width of [390, 1440]) {
  await browser("set", "viewport", String(width), "844");
  await browser("open", String(server.url));
  await browser("wait", "--fn", "document.querySelector('#second').style.getPropertyValue('--reveal-height') === '96px'");
  await evaluate("window.publishedRevealHeights = []; document.addEventListener('scroll-reveal:change', () => publishedRevealHeights.push(parseFloat(document.documentElement.style.getPropertyValue('--scroll-reveal-height')))); true");
  const initial = await geometry();
  await scroll(600);
  assert.equal(await evaluate("[...document.querySelectorAll('[data-scroll-reveal-strip]')].every(el => el.inert)"), true);
  await scroll(596);
  assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-revealed]').length"), 0, "jitter does not reveal");
  const frames = await evaluate(`(async () => {
   window.scrollTo(0, 588);
   const frames = []; const start = performance.now();
   while (performance.now() - start < 350) {
    await new Promise(requestAnimationFrame);
    if (!document.querySelector('#second').hasAttribute('data-revealed')) continue;
    const first = document.querySelector('#first > div').getBoundingClientRect();
    const second = document.querySelector('#second > div').getBoundingClientRect();
    frames.push({gap:second.top-first.bottom, top:first.top});
   }
   return frames;
  })()`);
  assert.ok(frames.length > 2);
  assert.ok(frames.some(frame => frame.top < -1), "reveal interpolates before settling");
  assert.ok(frames.every(frame => Math.abs(frame.gap) < 1), "strips stay together throughout the animation");
  await settled();
  const floating = await geometry();
  assert.equal(floating.firstTop, 0);
  assert.equal(floating.secondTop, floating.firstBottom, "strips stack in document order");
  assert.equal(floating.followerTop, floating.secondBottom, "generic follower sits below both strips");
  assert.equal(floating.total, floating.firstHeight + floating.secondHeight);
  assert.equal(await evaluate("publishedRevealHeights.at(-1)"), floating.total, "sticky consumers receive the revealed stack height");
  assert.equal(floating.firstHeight, initial.firstHeight, "first placeholder reserves height");
  assert.equal(floating.secondHeight, initial.secondHeight, "second placeholder reserves height");
  assert.equal(await evaluate("getComputedStyle(document.querySelector('main'), '::before').content"), "none", "masking is opt-in");
  await evaluate("document.querySelector('#second input').focus({preventScroll:true}); true");
  await scroll(650);
  assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-revealed]').length"), 2, "focus pins the stack");
  await evaluate("document.activeElement.blur(); true");
  await scroll(680);
  assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-revealed]').length"), 0, "downscroll hides after blur");
  await scroll(660);
  await settled();
  await evaluate("document.querySelector('#first > div').style.height = '80px'; true");
  await browser("wait", "--fn", "document.documentElement.style.getPropertyValue('--scroll-reveal-height') === '176px'");
  await settled();
  const resized = await geometry();
  assert.equal(resized.secondTop, resized.firstBottom, "resize repositions the next strip");
  assert.equal(resized.followerTop, resized.secondBottom, "resize repositions the follower");
  await scroll(150);
  await scroll(50);
  await scroll(40);
  await settled();
  const docking = await geometry();
  assert.ok(Math.abs(docking.followerTop - docking.secondBottom) < 1, "docking keeps follower aligned with in-flow content");
  await scroll(0);
  assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-floating]').length"), 0);
  assert.equal((await geometry()).total, 0);
  assert.equal(await evaluate("publishedRevealHeights.at(-1)"), 0, "sticky consumers lose the offset after docking");
  await scroll(600);
  await evaluate("document.dispatchEvent(new Event('astro:before-swap')); true");
  assert.equal(await evaluate("document.querySelectorAll('[data-floating], [data-revealed], [inert]').length"), 0, "swap releases state and focus restrictions");
  assert.equal(await evaluate("document.documentElement.style.getPropertyValue('--scroll-reveal-height')"), "");
  await evaluate("document.dispatchEvent(new Event('astro:page-load')); true");
  await scroll(580);
  await settled();
  assert.equal((await geometry()).total, 176, "page load rebinds the coordinator");
  await scroll(0);
  const flow = await geometry();
  const pageHeight = await evaluate("document.documentElement.scrollHeight");
  await evaluate("(() => { const compactStyle = document.createElement('style'); compactStyle.textContent = '#second[data-floating]:not([data-expanded]) > div {height:24px}'; document.head.append(compactStyle); return true; })()");
  await scroll(600);
  assert.equal((await geometry()).secondHeight, flow.secondHeight, "compact strip preserves its natural placeholder");
  assert.equal(await evaluate("document.documentElement.scrollHeight"), pageHeight, "compression does not change page height");
  await scroll(580);
  await settled();
  const compact = await geometry();
  assert.equal(compact.secondVisualHeight, 24);
  assert.equal(compact.total, 104, "stack uses the compact visual height");
  assert.equal(compact.followerTop, compact.secondBottom, "follower sits below compact presentation");
  await scroll(0);
  assert.equal((await geometry()).secondVisualHeight, flow.secondVisualHeight, "return to flow restores full size");
  await evaluate("document.dispatchEvent(new Event('astro:before-swap')); document.querySelector('#second').setAttribute('data-scroll-reveal-sticky',''); document.dispatchEvent(new Event('astro:page-load')); true");
  await scroll(600);
  await settled();
  assert.equal((await geometry()).secondTop, 0, "persistent strip pins to viewport top without navbar");
  assert.equal((await geometry()).total, 24);
  assert.equal(await evaluate("document.querySelector('#second > div').inert"), false);
  await scroll(580);
  await settled();
  assert.equal((await geometry()).total, 176, "upscroll expands persistent strip beneath navbar");
  assert.equal((await geometry()).followerTop, (await geometry()).secondBottom);
  await scroll(600);
  await settled();
  assert.equal((await geometry()).total, 24, "downscroll compacts persistent strip and hides navbar");
  assert.equal((await geometry()).secondTop, 0);
  await scroll(0);
 }
 console.log("Reusable strips stack, preserve flow height, follow focus/resize, dock, opt out of masking and clean up across navigation.");
} finally { await browser("close"); server.stop(true); }
