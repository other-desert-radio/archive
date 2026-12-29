// Build first, then run: bun tests/return-links.browser.mjs
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { URL } from "node:url";
import { promisify } from "node:util";
import { file, serve } from "bun";

const { Response } = globalThis;
const exec = promisify(execFile);
async function browser(...args) {
	return (await exec("agent-browser", ["--session", "return-links", ...args])).stdout.trim();
}
let denyStorage = false;
const server = serve({
	hostname: "127.0.0.1",
	port: 0,
	async fetch(request) {
		const path = new URL(request.url).pathname.replace(/^\//, "");
		if (path.startsWith("resources/")) {
			return new Response("Catalog unavailable", { status: 503 });
		}
		const assetPath = path && !path.split("/").at(-1).includes(".")
			? `${path.replace(/\/$/, "")}/index.html` : path || "index.html";
		const asset = file(`dist/${assetPath}`);
		if (!await asset.exists()) return new Response("Missing", { status: 404 });
		if (denyStorage && assetPath.endsWith(".html")) {
			return new Response((await asset.text()).replace("<head>", `<head><script>Object.defineProperty(window, 'indexedDB', {get() { throw new Error('Storage unavailable'); }});</script>`), {
				headers: { "Content-Type": "text/html" },
			});
		}
		return new Response(asset);
	},
});
try {
	const tags = (await file("public/resources/tags.json").json()).data;
	const special = (await file("public/resources/specials.json").json()).data[0];
	const show = (await file("public/resources/shows.json").json()).data[0];
	const dj = (await file("public/resources/djs_brief.json").json()).data[0];
	const profile = (await file(`public/resources/djs/${dj.id}.json`).json()).data;
	const tag = tags.find(tag => profile.tagIds.includes(tag.id));
	assert.ok(tag, "Explore fixture must include a DJ row");
	for (const storageUnavailable of [false, true]) {
		denyStorage = storageUnavailable;
		for (const [path, href, label] of [
			[`shows/${show.id}`, "/", "SHOWS"],
			[`djs/${dj.id}`, "/djs", "DJs"],
			[`tags/${tag.id}`, "/explore", "EXPLORE"],
			[`specials/${special.id}`, "/explore", "EXPLORE"],
			["playlists/?id=liked", "/saved", "SAVED"],
		]) {
			const url = new URL(path, server.url);
			url.searchParams.set("fromTag", String(tag.id));
			url.searchParams.set("fromSpecial", String(special.id));
			await browser("open", url.href);
			await browser("wait", "--fn", `(() => {
				const link = document.querySelector('nav a.leading-box');
				return link?.pathname === ${JSON.stringify(href)} && link.querySelector('b').textContent === ${JSON.stringify(label)};
			})()`);
			assert.equal(await browser("eval", "document.querySelector('nav a.leading-box').getAttribute('aria-label')"), JSON.stringify(`Return to ${label}`));
			if (!storageUnavailable) {
				for (const width of [320, 332, 600, 601, 750, 1440, 1920]) {
					await browser("set", "viewport", String(width), "900");
					await browser("eval", "window.scrollTo(0,0); true");
					await browser("wait", "--fn", "!document.querySelector('[data-detail-nav]').hasAttribute('data-floating') && [...document.querySelectorAll('[data-scroll-reveal-strip]')].every(el => el.getAnimations({subtree:true}).length === 0)");
					const layout = JSON.parse(await browser("eval", `(() => {
						window.scrollTo(0, 0);
						const nav = document.querySelector('[data-site-header] nav');
						const rect = nav.getBoundingClientRect();
						const tagTitle = document.querySelector('.large-explore-header h1');
						return {exploreFont:tagTitle ? parseFloat(getComputedStyle(tagTitle).fontSize) : null, top:rect.top, left:rect.left, right:rect.right, width:rect.width,
							label:nav.lastElementChild.textContent, inset:parseFloat(getComputedStyle(nav).paddingLeft),
							overflow:document.documentElement.scrollWidth > innerWidth};
					})()`));
					assert.ok(Math.abs(layout.top - layout.left) < 1, `${path} at ${width}px: equal top/left inset`);
					if (width <= 600) {
						assert.equal(layout.top, 0, "mobile navbar has no top inset");
						assert.equal(layout.left, 0, "mobile navbar has no side inset");
						assert.ok(Math.abs(layout.right - width) < 1, "mobile navbar fills the viewport");
					} else {
						assert.ok(Math.abs(layout.left - layout.inset) < 1, "outer inset uses space-md");
						assert.ok(layout.left > 0 && layout.right <= width, `${path} at ${width}px: bounded floating navbar`);
					}
					assert.equal(layout.label, "OTHER DESERT RADIO / ARCHIVE");
					assert.equal(layout.overflow, false, `${path} at ${width}px: no overflow`);
					if (width >= 750) assert.ok(layout.width < width / 2, "navbar fits its contents");
					if (width === 320 || width === 1440) {
						await browser("eval", "(() => { document.querySelector('main').style.minHeight = '2400px'; document.activeElement?.blur(); const row = document.querySelector('.horizontal-scroll'); window.revealTestY = Math.max(600, row ? row.previousElementSibling.getBoundingClientRect().top + scrollY + 200 : 0); window.scrollTo(0,window.revealTestY); return true; })()");
						await browser("wait", "[data-detail-nav][data-floating]:not([data-revealed])");
						await browser("wait", "--fn", "[...document.querySelectorAll('[data-scroll-reveal-strip], .horizontal-scroll')].every(el => el.getAnimations({subtree:true}).length === 0)");
						if (path.startsWith("tags/")) {
							const compact = JSON.parse(await browser("eval", `(() => {
								const slot = document.querySelector('[data-explore-header]');
								const block = slot.querySelector('.large-explore-header');
								const rect = block.getBoundingClientRect();
								return {top:rect.top,left:rect.left,right:rect.right,bottom:rect.bottom,
									font:parseFloat(getComputedStyle(slot.querySelector('h1')).fontSize),
									rowTop:document.querySelector('.dj-row').getBoundingClientRect().top,
									rowBackground:getComputedStyle(document.querySelector('.dj-row')).backgroundColor};
							})()`));
							assert.ok(Math.abs(compact.font-layout.exploreFont/4) < 0.1, "downscroll compacts the tag font");
							assert.equal(compact.top, 0, "compact tag touches viewport top");
							assert.equal(compact.left, 0);
							assert.ok(Math.abs(compact.right-width) < 1);
							assert.ok(Math.abs(compact.rowTop-compact.bottom) < 2, "DJs touch the compact tag");
							assert.equal(compact.rowBackground, "rgb(255, 255, 255)");
						}
						const hidden = JSON.parse(await browser("eval", `(() => {
							const slot = document.querySelector('[data-detail-nav]');
							const title = document.querySelector('[data-dj-header], [data-explore-header]');
							return {inert:slot.firstElementChild.inert, height:slot.offsetHeight,
								titleHeight:title?.offsetHeight, titleHidden:title?.firstElementChild.inert};
						})()`));
						assert.equal(hidden.inert, true, "hidden navbar cannot receive focus");
						if (path.startsWith("djs/")) assert.equal(hidden.titleHidden, true, "DJ name scrolls away with navbar");
						const motion = JSON.parse(await browser("eval", `(async () => {
							window.scrollTo(0, window.revealTestY - 20);
							const row = document.querySelector('.horizontal-scroll');
							if (!row) return [];
							const frames = []; const start = performance.now();
							while (performance.now() - start < 500) {
								await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
								const strips = [...document.querySelectorAll('[data-scroll-reveal][data-floating][data-revealed] > [data-scroll-reveal-strip]')];
								if (!strips.length) continue;
								const mask = getComputedStyle(document.querySelector('main'), '::before');
								frames.push({gap:row.getBoundingClientRect().top-strips.at(-1).getBoundingClientRect().bottom,
									aboveMask:mask.content === 'none' || Number(getComputedStyle(row).zIndex) > Number(mask.zIndex)});
							}
							return frames;
						})()`));
						if (motion.length) {
							assert.ok(motion.every(frame => Math.abs(frame.gap + 1) < 2), `${path}: sticky row moves with the reveal stack throughout animation`);
							assert.ok(motion.every(frame => frame.aboveMask), `${path}: sticky row background stays above the reveal mask`);
						}
						await browser("wait", "[data-detail-nav][data-revealed]");
						await browser("wait", "--fn", "[...document.querySelectorAll('[data-scroll-reveal-strip]')].every(el => el.getAnimations({subtree:true}).length === 0)");
						const revealed = JSON.parse(await browser("eval", `(() => {
							const slot = document.querySelector('[data-detail-nav]');
							const nav = slot.querySelector('nav');
							return {inert:slot.firstElementChild.inert, height:slot.offsetHeight,
								top:nav.getBoundingClientRect().top, left:nav.getBoundingClientRect().left};
						})()`));
						assert.equal(revealed.inert, false);
						assert.equal(revealed.height, hidden.height, "navbar reserves its flow height");
						assert.ok(Math.abs(revealed.top - revealed.left) < 1, "revealed navbar retains its insets");
						if (path.startsWith("djs/")) {
							const title = JSON.parse(await browser("eval", `(() => {
								const slot = document.querySelector('[data-dj-header]');
								const rect = slot.firstElementChild.getBoundingClientRect();
								return {text:slot.querySelector('h1').textContent, height:slot.offsetHeight,
									revealed:slot.hasAttribute('data-revealed'), top:rect.top, bottom:rect.bottom,
									navbarBottom:document.querySelector('[data-detail-nav]').firstElementChild.getBoundingClientRect().bottom,
									tagOffset:parseFloat(document.querySelector('.dj-tags').style.getPropertyValue('--scroll-sticky-top')),
									tagBackground:getComputedStyle(document.querySelector('.dj-tags')).backgroundColor,
									tagHeight:document.querySelector('.dj-tags').offsetHeight,
									maskFollowHeight:parseFloat(document.documentElement.style.getPropertyValue('--scroll-reveal-follow-height'))};
							})()`));
							assert.equal(title.text, dj.title);
							assert.equal(title.revealed, true);
							assert.equal(title.tagBackground, "rgba(0, 0, 0, 0)", "DJ tags are transparent beside the revealed name");
							assert.ok(title.maskFollowHeight >= title.tagHeight, "page background mask extends through the transparent tag row");
							assert.equal(title.height, hidden.titleHeight, "DJ name reserves its flow height");
							assert.ok(Math.abs(title.top-title.navbarBottom) < 1, "DJ name reveals below navbar");
							assert.ok(Math.abs(title.tagOffset-title.bottom) < 1, "DJ tags follow the navbar and name");
						}
						if (path.startsWith("tags/") || path.startsWith("specials/")) {
							const block = JSON.parse(await browser("eval", `(() => {
								const slot = document.querySelector('[data-explore-header]');
								const rect = slot.firstElementChild.getBoundingClientRect();
								const colored = slot.querySelector('.large-explore-header').getBoundingClientRect();
								return {text:slot.querySelector('h1').textContent, height:slot.offsetHeight,
									revealed:slot.hasAttribute('data-revealed'), top:rect.top,
									topGap:colored.top-rect.top, bottomGap:rect.bottom-colored.bottom,
									font:parseFloat(getComputedStyle(slot.querySelector('h1')).fontSize),
									left:colored.left, right:colored.right,
									rowTop:document.querySelector('.dj-row')?.getBoundingClientRect().top,
									bottom:colored.bottom,
									rowBackground:document.querySelector('.dj-row') ? getComputedStyle(document.querySelector('.dj-row')).backgroundColor : null,
									navbarBottom:document.querySelector('[data-detail-nav]').firstElementChild.getBoundingClientRect().bottom};
							})()`));
							assert.equal(block.text, path.startsWith("tags/") ? tag.title : special.title);
							assert.equal(block.revealed, true, "large Explore block returns on upscroll");
							assert.equal(block.height, hidden.titleHeight, "Explore block reserves its flow height");
							assert.ok(Math.abs(block.top-block.navbarBottom) < 1, "Explore block reveals below navbar");
							assert.ok(block.topGap > 0, "gap separates navbar and colored Explore block");
							if (path.startsWith("tags/")) {
								assert.ok(Math.abs(block.font-layout.exploreFont) < 0.1, "upscroll restores the large font");
								assert.ok(Math.abs(block.topGap-block.bottomGap) < 1, "expanded tag retains its normal gaps");
								assert.equal(block.rowBackground, "rgba(0, 0, 0, 0)", "DJs are transparent during expanded reveal");
							} else {
								assert.ok(Math.abs(block.topGap-block.bottomGap) < 1, "special block retains both gaps");
							}
						}
						await browser("eval", "window.scrollTo(0,0); true");
						await browser("wait", "--fn", "!document.querySelector('[data-detail-nav]').hasAttribute('data-floating')");
					}
				}
			}
		}
	}
	console.log("Fixed detail return links ignore legacy context and work without catalogs or IndexedDB.");
} finally {
	await browser("close");
	server.stop(true);
}
