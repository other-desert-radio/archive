// Run: bun tests/scroll-reveal.browser.mjs (requires agent-browser).
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { URL } from "node:url";
import { promisify } from "node:util";
import { build, file, serve } from "bun";

const { Response } = globalThis;
const exec = promisify(execFile);
const bundle = await build({ entrypoints: ["src/components/scroll-reveal.ts", "src/utils/status-bar.ts"], target: "browser" });
assert.ok(bundle.success, bundle.logs.join("\n"));
const server = serve({ hostname: "127.0.0.1", port: 0, fetch(request) {
 const path = new URL(request.url).pathname;
 if (path === "/controller.js") return new Response(bundle.outputs.find(output => output.path.endsWith("/scroll-reveal.js")));
 if (path === "/status-bar.js") return new Response(bundle.outputs.find(output => output.path.endsWith("/status-bar.js")));
 if (path === "/global.css") return new Response(file("src/styles/global.css"));
 if (path === "/styles.css") return new Response(file("src/styles/styles.css"));
 if (path.startsWith("/fonts/") || path.startsWith("/backgrounds/")) return new Response(file(`public${path}`));
 return new Response(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
 <meta name="theme-color" content="#000000" data-page-color="#ffcc00">
 <link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/global.css">
 <style>#first > div {height:64px} #second > div {height:96px} [data-scroll-reveal-follow] {height:44px;background:white} main {height:2000px}</style>
 <div id="first" data-detail-nav data-scroll-reveal><div data-scroll-reveal-strip><button type="button">First strip</button></div></div>
 <div style="height:40px"></div>
 <div id="second" data-scroll-reveal><div data-scroll-reveal-strip><input aria-label="Strip field"></div></div>
 <span data-scroll-reveal-anchor></span><div data-scroll-reveal-follow><input aria-label="Follower field"></div>
 <div class="safari-status-bar-tint" aria-hidden="true"></div>
 <main></main><script type="module">import {setupScrollRevealBehavior} from '/controller.js'; import {updateStatusBar} from '/status-bar.js'; setupScrollRevealBehavior(); updateStatusBar(); document.addEventListener('status-bar:update', updateStatusBar); document.addEventListener('astro:page-load', updateStatusBar);</script>`, {headers:{'Content-Type':'text/html'}});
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
   followerTop:document.querySelector('[data-scroll-reveal-follow]').getBoundingClientRect().top,
   total:parseFloat(document.documentElement.style.getPropertyValue('--scroll-reveal-height'))};
 })()`);
}
try {
 for (const width of [390, 1024, 1440]) {
  await browser("set", "viewport", String(width), "844");
  await browser("open", String(server.url));
  await browser("wait", "--fn", "document.querySelector('#second').style.getPropertyValue('--reveal-height') === '96px'");
  await evaluate("window.publishedRevealHeights = []; document.addEventListener('scroll-reveal:change', () => publishedRevealHeights.push(parseFloat(document.documentElement.style.getPropertyValue('--scroll-reveal-height')))); true");
  await evaluate(`(() => { const original = window.matchMedia.bind(window); window.matchMedia = query => query === '(any-pointer: coarse)' ? {matches: ${width !== 1440}} : original(query); return true; })()`);
  const initial = await geometry();
  await scroll(150);
  await scroll(130);
  await settled();
  assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-revealed]').length"), 0, "upscroll does not reveal earlier strips while another strip is still on screen");
  assert.equal((await geometry()).secondTop, initial.secondTop - 130, "partially visible title stays in normal flow");
  await scroll(0);
  await evaluate("document.querySelector('.safari-status-bar-tint').style.display = 'block'; true");
  assert.equal(await evaluate("document.querySelector('.safari-status-bar-tint').getBoundingClientRect().height"), 0, "zero safe-area inset must not add a tint strip over page content");
  await evaluate("document.querySelector('.safari-status-bar-tint').style.removeProperty('display'); true");
  assert.equal(await evaluate("document.querySelector('[name=theme-color]').content"), "#ffcc00", "page color applies regardless of navbar visibility");
  assert.equal(await evaluate("getComputedStyle(document.documentElement).backgroundImage.includes('background-white')"), true, "Safari bottom area retains the white page background");
  await evaluate("document.documentElement.dataset.background = 'explore'; true");
  assert.equal(await evaluate("getComputedStyle(document.documentElement).backgroundColor"), "rgb(205, 194, 187)", "Safari bottom area retains the Explore brown background");
  await evaluate("delete document.documentElement.dataset.background; true");
  await scroll(600);
  assert.equal(await evaluate("[...document.querySelectorAll('[data-scroll-reveal-strip]')].every(el => el.inert)"), true);
  assert.equal(await evaluate("document.querySelector('[name=theme-color]').content"), "#ffcc00", "hidden navbar restores page color");
  await evaluate("const player = document.createElement('div'); player.dataset.miniplayer = ''; player.dataset.presentation = 'fullscreen'; document.body.append(player); document.dispatchEvent(new Event('status-bar:update')); true");
  assert.equal(await evaluate("document.querySelector('.safari-status-bar-tint').style.getPropertyValue('--status-bar-color')"), "#000000", "fullscreen tint updates without scrolling");
  await scroll(620);
  assert.equal(await evaluate("document.querySelector('[name=theme-color]').content"), "#000000", "fullscreen overrides hidden navbar");
  await evaluate("document.querySelector('[data-miniplayer]').remove(); document.dispatchEvent(new Event('status-bar:update')); true");
  await scroll(640);
  assert.equal(await evaluate("document.querySelector('[name=theme-color]').content"), "#ffcc00", "closing fullscreen restores page color");
  for (const color of ["#ffffff", "#cdc2bb"]) {
   await evaluate(`(() => { document.querySelector('[name=theme-color]').dataset.pageColor = '${color}'; const player = document.createElement('div'); player.dataset.miniplayer = ''; player.dataset.presentation = 'fullscreen'; document.body.append(player); document.dispatchEvent(new Event('status-bar:update')); return true; })()`);
   await scroll(660);
   assert.equal(await evaluate("document.querySelector('[name=theme-color]').content"), "#000000", "fullscreen overrides white and Explore backgrounds");
   await evaluate("document.querySelector('[data-miniplayer]').remove(); document.dispatchEvent(new Event('status-bar:update')); true");
   assert.equal(await evaluate("document.querySelector('.safari-status-bar-tint').style.getPropertyValue('--status-bar-color')"), color, "dismissal restores top tint without scrolling");
   await scroll(680);
   assert.equal(await evaluate("document.querySelector('[name=theme-color]').content"), color, "dismissal restores the page color");
   await scroll(640);
  }
  await evaluate("document.querySelector('[name=theme-color]').dataset.pageColor = '#ffcc00'; true");
  await scroll(0);
  await scroll(600);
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
  if (width !== 1440) {
   await evaluate("document.querySelector('[data-scroll-reveal-follow] input').focus({preventScroll:true}); document.querySelector('[data-scroll-reveal-follow] input').click(); true");
   await settled();
   assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-revealed]').length"), 2, "focus reveals full tabs");
   await evaluate("document.querySelector('main').dispatchEvent(new TouchEvent('touchstart', {bubbles:true, touches:[new Touch({identifier:1,target:document.querySelector('main'),clientY:300})]})); document.querySelector('main').dispatchEvent(new TouchEvent('touchmove', {bubbles:true, touches:[new Touch({identifier:1,target:document.querySelector('main'),clientY:270})]})); true");
   assert.equal(await evaluate("document.activeElement.tagName"), "BODY", "scroll gesture dismisses search keyboard");
   await scroll(720);
   await settled();
   assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-revealed]').length"), 0, "downscroll hides tabs while search has focus");
   assert.equal((await geometry()).followerTop, 0, "focused search stays pinned after tabs hide");
   await scroll(700);
   await settled();
   assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-revealed]').length"), 0, "keyboard dismissal scroll reversal keeps tabs collapsed");
   assert.equal((await geometry()).followerTop, 0, "keyboard dismissal does not move floating search");
   await evaluate("document.querySelector('main').dispatchEvent(new TouchEvent('touchstart', {bubbles:true, touches:[new Touch({identifier:2,target:document.querySelector('main'),clientY:300})]})); true");
   await scroll(680);
   await settled();
   assert.equal(await evaluate("document.querySelectorAll('[data-scroll-reveal][data-revealed]').length"), 2, "next upward gesture reveals tabs normally");
   await evaluate("document.querySelector('[data-scroll-reveal-follow] input').value = 'test'; true");
   await scroll(760);
   await settled();
   assert.equal((await geometry()).followerTop, 0, "search stays pinned with a query");
   await evaluate("document.activeElement.blur(); true");
  }
  // Model viewport expansion reducing the scroll limit before Safari adjusts scrollY.
  await evaluate("Object.defineProperty(window, 'innerHeight', {configurable:true, value:document.documentElement.scrollHeight}); window.dispatchEvent(new Event('resize')); true");
  await browser("wait", "--fn", "document.querySelectorAll('[data-scroll-reveal][data-floating]').length === 0");
  assert.equal(await evaluate("document.querySelector('[data-scroll-reveal-follow]').hasAttribute('data-stuck')"), false, "viewport expansion does not invent negative document offsets");
  await evaluate("Object.defineProperty(window, 'innerHeight', {configurable:true, value:844}); window.dispatchEvent(new Event('resize')); true");
  await evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))");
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
  await evaluate("document.querySelector('[name=theme-color]').outerHTML = '<meta name=theme-color content=#000000 data-page-color=#aabbcc>'; document.dispatchEvent(new Event('astro:page-load')); true");
  await scroll(620);
  assert.equal(await evaluate("document.querySelector('[name=theme-color]').content"), "#aabbcc", "navigation uses replacement metadata and current navbar state");
  await scroll(580);
  await settled();
  assert.equal((await geometry()).total, 176, "page load rebinds the coordinator");
  await evaluate("document.documentElement.style.setProperty('--safari-content-offset', '8px'); document.querySelector('.safari-status-bar-tint').style.display = 'block'; true");
  await scroll(0);
  assert.equal(await evaluate("document.body.getBoundingClientRect().top + parseFloat(getComputedStyle(document.body).paddingTop)"), 8, "page content reserves the tint height");
  assert.equal(await evaluate("document.querySelector('.safari-status-bar-tint').getBoundingClientRect().height"), 8, "tint minimum height is restored");
  await scroll(600);
  await scroll(580);
  await settled();
  assert.equal((await geometry()).firstTop, 8, "revealed navigation stays below tint");
  assert.equal((await geometry()).followerTop, (await geometry()).secondBottom, "sticky follower stays aligned with offset navigation");
 }
 await browser("open", String(server.url));
 await evaluate(`(() => {
  const header = document.querySelector('#second');
  header.removeAttribute('data-scroll-reveal');
  header.setAttribute('data-detail-strip-header', '');
  header.insertAdjacentHTML('beforeend', '<div data-detail-strip-compact style="position:fixed;height:40px">Tag title</div>');
  document.dispatchEvent(new Event('astro:page-load'));
  return true;
 })()`);
 await scroll(600);
 assert.equal(await evaluate("document.querySelector('#second').hasAttribute('data-collapsed')"), true);
 assert.equal((await geometry()).total, 40, "compact height is published while navigation is hidden");
 await scroll(580);
 await settled();
 assert.equal((await geometry()).total, 104, "navigation and compact heights are counted once");
 await scroll(100);
 assert.equal(await evaluate("document.querySelector('#second').hasAttribute('data-collapsed')"), false, "expanded title returns as its in-flow bounds enter view");
 await evaluate("document.dispatchEvent(new Event('astro:before-swap')); true");
 assert.equal(await evaluate("document.querySelector('#second').hasAttribute('data-collapsed')"), false);
 console.log("Reusable strips stack, preserve flow height, follow focus/resize, dock, opt out of masking and clean up across navigation.");
} finally { await browser("close"); server.stop(true); }
