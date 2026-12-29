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
 const { stdout } = await exec("agent-browser", ["--session", "playlist-scroll", ...args]);
 return stdout.trim();
}
async function evaluate(code) { return JSON.parse(await browser("eval", code)); }
const input = "main input[type=search]";
try {
 await browser("open", new URL("saved", server.url).href);
 await browser("wait", 'a[aria-label="View playlist Liked Shows"]');
 const ids = (await file("public/resources/shows.json").json()).data.slice(0, 30).map(show => show.id);
 await evaluate(`(async () => {
  const db = await new Promise((resolve, reject) => {
   const request = indexedDB.open('odr-archive');
   request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error);
  });
  try { await new Promise((resolve, reject) => {
   const tx = db.transaction('playlists', 'readwrite');
   const now = new Date().toISOString();
   tx.objectStore('playlists').put({id:'scroll-fixture', type:'user', title:'A long playlist title with rename and delete controls', createdAt:now, updatedAt:now,
    shows:${JSON.stringify(ids)}.map(showId => ({showId, addedAt:now, updatedAt:now}))});
   tx.oncomplete = resolve; tx.onabort = () => reject(tx.error);
  }); } finally { db.close(); }
  return true;
 })()`);
 await browser("reload");
 await browser("wait", 'a[href="/playlists/?id=scroll-fixture"]');
 await evaluate(`(() => {
  Object.defineProperty(document.documentElement, 'moveBefore', {value:undefined, configurable:true});
  window.retainedPlaylistHeader = document.querySelector('[data-site-header]');
  window.playlistPlayerProbe = document.createElement('iframe');
  window.playlistPlayerProbe.srcdoc = '<p>Retained playlist player</p>';
  window.playlistPlayerProbe.style.cssText = 'display:block;width:1px;height:1px';
  document.querySelector('[data-miniplayer-bar]').append(window.playlistPlayerProbe);
  return true;
 })()`);
 await browser("wait", "--fn", "window.playlistPlayerProbe.contentDocument?.body.textContent.includes('Retained playlist player')");
 await evaluate("window.playlistPlayerProbe.contentWindow.playbackMarker = 123; true");
 await browser("click", 'a[href="/playlists/?id=scroll-fixture"]');
 await browser("wait", 'section[aria-label="Playlist shows"]');
 assert.equal(await evaluate("document.querySelector('[data-site-header]') === window.retainedPlaylistHeader"), false);
 assert.equal(await evaluate("getComputedStyle(document.querySelector('[data-site-header]')).position"), "relative");
 assert.equal(await evaluate("window.playlistPlayerProbe.contentWindow.playbackMarker"), 123);

 for (const width of [320, 750, 1440, 2560]) {
  await browser("set", "viewport", String(width), "844");
  await evaluate("document.activeElement?.blur(); window.scrollTo(0,0); true");
  await browser("wait", "--fn", "!document.querySelector('[data-playlist-header]').hasAttribute('data-floating')");
  assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
  const initial = await evaluate(`(() => {
   const search = document.querySelector('${input}').getBoundingClientRect();
   const grid = document.querySelector('section[aria-label="Playlist shows"]').getBoundingClientRect();
   return {left:grid.left-search.left, right:search.right-grid.right,
    width:search.width, height:document.querySelector('[data-playlist-header]').offsetHeight};
  })()`);
  assert.ok(initial.left > 0 && Math.abs(initial.left-initial.right) < 1, JSON.stringify(initial));
  await evaluate("window.scrollTo(0,600); true");
  await browser("wait", "[data-playlist-header][data-floating]:not([data-revealed])");
  assert.equal(await evaluate("document.querySelector('[data-detail-nav] > [data-scroll-reveal-strip]').inert"), true, "navbar hides with playlist title");
  await evaluate("window.scrollTo(0,580); true");
  await browser("wait", "[data-playlist-header][data-revealed]");
  await browser("wait", "--fn", "[...document.querySelectorAll('[data-scroll-reveal-strip], [data-archive-search]')].every(el => el.getAnimations().length === 0)");
  const floating = await evaluate(`(() => {
   const header = document.querySelector('[data-playlist-header]');
   const strip = header.querySelector('[data-scroll-reveal-strip]');
   const search = document.querySelector('[data-archive-search]');
   return {height:header.offsetHeight, top:search.getBoundingClientRect().top,
    bottom:strip.getBoundingClientRect().bottom, width:search.getBoundingClientRect().width,
    titleTop:strip.getBoundingClientRect().top,
    navbarBottom:document.querySelector('[data-detail-nav] > [data-scroll-reveal-strip]').getBoundingClientRect().bottom};
  })()`);
  assert.equal(floating.height, initial.height, "header flow height is stable");
  assert.equal(floating.width, initial.width, "floating search retains width");
  assert.ok(Math.abs(floating.top-floating.bottom) < 2, JSON.stringify(floating));
  assert.ok(Math.abs(floating.titleTop-floating.navbarBottom) < 2, "playlist title stacks below navbar");
  await browser("click", 'button[aria-label="Rename playlist"]');
  await browser("wait", 'textarea[aria-label="Playlist title"]');
  await evaluate("window.scrollTo(0,650); true");
  await browser("wait", "[data-playlist-header][data-revealed]");
  assert.equal(await evaluate("document.activeElement.getAttribute('aria-label')"), "Playlist title");
  await browser("press", "Escape");
  if (width <= 600) {
   await browser("click", input);
   await evaluate("window.scrollTo(0,700); true");
   await browser("wait", "[data-playlist-header][data-revealed]");
   assert.equal(await evaluate(`document.activeElement === document.querySelector('${input}')`), true);
  }
 }
 await evaluate("document.activeElement?.blur(); window.scrollTo(0,0); true");
 await browser("click", 'main a[href*="/shows/"]');
 await browser("wait", 'a[aria-label="Return to SHOWS"]');
 assert.equal(await evaluate("document.querySelector('[data-site-header]') === window.retainedPlaylistHeader"), false);
 assert.equal(await evaluate("getComputedStyle(document.querySelector('[data-site-header]')).position"), "relative");
 assert.equal(await evaluate("window.playlistPlayerProbe.contentWindow.playbackMarker"), 123);
 await browser("back");
 await browser("wait", "[data-playlist-header]");
 await evaluate("window.scrollTo(0,0); true");
 await browser("click", 'a[aria-label="Return to SAVED"]');
 await browser("wait", "[data-category-tabs]");
 await browser("back");
 await browser("wait", "[data-playlist-header]");
 await evaluate("document.activeElement?.blur(); window.scrollTo(0,600); true");
 await browser("wait", "[data-playlist-header][data-floating]:not([data-revealed])");
 await evaluate("window.scrollTo(0,580); true");
 await browser("wait", "[data-playlist-header][data-revealed]");
 console.log("Playlist insets, floating search, title/actions reveal, rename focus, mobile focus and navigation rebinding pass.");
} finally { await browser("close"); server.stop(true); }
