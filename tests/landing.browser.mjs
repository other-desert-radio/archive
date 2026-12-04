// Build first, then run: bun tests/landing.browser.mjs
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { URL } from "node:url";
import { promisify } from "node:util";
import { file, serve } from "bun";

const { Response } = globalThis;
const exec = promisify(execFile);
async function browser(...args) {
	const { stdout } = await exec("agent-browser", ["--session", "landing-check", ...args]);
	return stdout.trim();
}
async function evaluate(script) {
	return JSON.parse(await browser("eval", script));
}
const server = serve({
	hostname: "127.0.0.1",
	port: 0,
	async fetch(request) {
		const path = new URL(request.url).pathname.replace(/^\//, "");
		const assetPath = path && !path.split("/").at(-1).includes(".")
			? `${path.replace(/\/$/, "")}/index.html` : path || "index.html";
		const asset = file(`dist/${assetPath}`);
		return await asset.exists() ? new Response(asset) : new Response("Missing", { status: 404 });
	},
});
try {
	for (const [width, height] of [[320, 568], [390, 844], [750, 900], [1440, 900]]) {
		await browser("set", "viewport", String(width), String(height));
		await browser("open", `http://127.0.0.1:${server.port}/`);
		await browser("wait", "--fn", "[...document.querySelectorAll('iframe')].every(f => f.contentDocument?.getElementById('landing-preview-style'))");
		const layout = await evaluate(`(() => ({
			overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight,
			tiles: [...document.querySelectorAll('[data-category]')].map(c => {
				const title = c.querySelector('h1'), preview = c.querySelector('.preview');
				const t = title.getBoundingClientRect(), p = preview.getBoundingClientRect();
				const doc = c.querySelector('iframe').contentDocument;
				return { fits: p.bottom <= innerHeight && p.right <= innerWidth && t.bottom <= p.top && title.scrollWidth <= title.clientWidth,
					uppercase: title.textContent === 'DJs' ? getComputedStyle(title).textTransform === 'none' : getComputedStyle(title).textTransform === 'uppercase',
					hidden: [...doc.querySelectorAll('[data-site-header], search')].every(el => !el.getClientRects().length),
					background: doc.defaultView.getComputedStyle(doc.querySelector('.site-background')).opacity === '0' };
			})
		}))()`);
		assert.equal(layout.overflow, false, `${width}: viewport overflow`);
		assert.equal(layout.tiles.length, 4);
		assert.ok(layout.tiles.every(t => t.fits && t.uppercase && t.hidden && t.background), JSON.stringify(layout));
	}
	await browser("eval", "window.previewDocument = document.querySelector('[data-category=shows] iframe').contentDocument; true");
	await browser("click", '[aria-label="Open Shows"]');
	await browser("wait", "--fn", "document.getAnimations().length === 0 && document.querySelector('[data-open] iframe').contentDocument.activeElement?.getAttribute('aria-label') === 'Back to overview'");
	assert.equal(await evaluate(`(() => {
		const frame = document.querySelector('[data-open] iframe'), rect = frame.getBoundingClientRect(), doc = frame.contentDocument;
		return doc.defaultView.getComputedStyle(doc.querySelector('.site-background')).opacity === '1' && doc === window.previewDocument && Math.abs(rect.width - innerWidth) < 1 && !doc.querySelector('[data-category-tabs]').getClientRects().length && !!doc.querySelector('search').getClientRects().length;
	})()`), true);
	await browser("eval", "document.querySelector('[data-open] iframe').contentDocument.querySelector('main article a[href*=\"/shows/\"]').click(); true");
	await browser("wait", "--fn", "document.querySelector('[data-open] iframe').contentDocument.querySelector('.leading-box')?.getAttribute('aria-label') === 'Back to category'");
	assert.equal(await evaluate("(() => { const d = document.querySelector('[data-open] iframe').contentDocument; return d.defaultView.getComputedStyle(d.querySelector('[data-site-header] nav')).position === 'fixed'; })()"), true);
	await browser("eval", "document.querySelector('[data-open] iframe').contentDocument.querySelector('.leading-box').click(); true");
	await browser("wait", "--fn", "document.querySelector('[data-open] iframe').contentDocument.querySelector('.leading-box')?.getAttribute('aria-label') === 'Back to overview'");
	await browser("eval", "document.querySelector('[data-open] iframe').contentDocument.querySelector('button[aria-label^=\"Play \"]').click(); true");
	await browser("wait", "[data-miniplayer]");
	assert.equal(await evaluate("[...document.querySelectorAll('iframe[data-archive-frame]')].every(f => !f.contentDocument.querySelector('[data-miniplayer]'))"), true);
	await browser("eval", "document.querySelector('[data-open] iframe').contentDocument.querySelector('.leading-box').click(); true");
	await browser("wait", "--fn", "!document.querySelector('[data-open]')");
	assert.equal(await evaluate("document.querySelector('[data-category=shows] iframe').contentDocument === window.previewDocument"), true);
	assert.equal(await evaluate("!!document.querySelector('[data-miniplayer]')"), true);
	assert.equal(await evaluate("(() => { const style = getComputedStyle(document.querySelector('.overview-miniplayer')); return style.color === 'rgb(255, 255, 255)' && !!style.getPropertyValue('--nav-inline-padding'); })()"), true);
	await browser("eval", "window.widget = document.querySelector('.overview-miniplayer iframe'); [...document.querySelectorAll('button[aria-label=\"Expand player\"]')].at(-1).click(); true");
	await browser("wait", "--fn", "document.querySelector('[data-miniplayer]')?.dataset.presentation === 'fullscreen' && document.getAnimations().length === 0");
	assert.equal(await evaluate("document.querySelector('[data-miniplayer]').getBoundingClientRect().height === innerHeight"), true);
	await browser("eval", "document.querySelector('button[aria-label=\"Close player\"]').click(); true");
	await browser("wait", "--fn", "document.querySelector('[data-miniplayer]')?.dataset.presentation === 'compact'");
	assert.equal(await evaluate("document.querySelector('.overview-miniplayer iframe') === window.widget"), true);
	assert.equal(await evaluate("[...document.querySelectorAll('.category h1')].every(h => getComputedStyle(h).opacity === '1')"), true);
	assert.equal(await evaluate("document.activeElement.getAttribute('aria-label')"), "Open Shows");
	await browser("click", '[aria-label="Open DJs"]');
	await browser("back");
	await browser("wait", "--fn", "!document.querySelector('[data-open]')");
	console.log("Landing: four viewport previews, backgrounds, hidden controls, expansion, Back, focus and frame preservation passed.");
} finally {
	await browser("close").catch(() => {});
	server.stop(true);
}
