// Build first, then run: bun tests/navigation-trail.browser.mjs
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { URL } from "node:url";
import { promisify } from "node:util";
import { file, serve } from "bun";

const { Response } = globalThis;
const exec = promisify(execFile);
async function browser(...args) {
	return (await exec("agent-browser", ["--session", "navigation-trail", ...args])).stdout.trim();
}
async function evaluate(expression) {
	return JSON.parse(await browser("eval", expression));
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

async function expectTrail(labels) {
	const expected = ["ARCHIVE", ...labels].join(" / ");
	await browser("wait", "--fn", `document.querySelector('[data-navigation-trail]')?.textContent.replace(/\\s+/g, ' ').trim() === ${JSON.stringify(expected)} && JSON.stringify(history.state?.odrNavigationTrail?.map(entry => entry.label)) === ${JSON.stringify(JSON.stringify(labels))}`);
	assert.equal(await evaluate("document.querySelector('[data-navigation-trail]').textContent.replace(/\\s+/g, ' ').trim()"), expected);
	assert.equal(await evaluate("!!document.querySelector('[data-back], [data-navigation-trail] [aria-label=\"Visit Other Desert Radio\"]')"), false);
	assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('[data-navigation-trail] a'), link => link.textContent)"), ["ARCHIVE", ...labels]);
	assert.deepEqual(await evaluate("Array.from(document.querySelectorAll('[data-navigation-entry]'), link => link.href)"), await evaluate("history.state.odrNavigationTrail.map(entry => entry.href)"));
}

async function follow(path, replace = false) {
	// Exercise Astro's normal link interception, including links back to root views.
	await evaluate(`(() => {
		const link = document.createElement('a');
		link.href = ${JSON.stringify(path)};
		link.dataset.astroHistory = ${JSON.stringify(replace ? "replace" : "auto")};
		document.body.append(link);
		link.click();
		return true;
	})()`);
	await browser("wait", "--fn", `location.pathname === ${JSON.stringify(path)} && document.documentElement.hasAttribute('data-client-navigation')`);
}

try {
	const dj = (await file("public/resources/djs/13.json").json()).data;
	const tag = (await file("public/resources/tags.json").json()).data.find((tag) => tag.title === "reggae");
	const show = (await file("public/resources/shows.json").json()).data.find((show) => show.djs.some((item) => item.id === dj.id));
	assert.ok(tag && show);
	const djPath = `/djs/${dj.id}`;
	const tagPath = `/tags/${tag.id}`;
	const showPath = `/shows/${show.id}`;
	await browser("open", `http://127.0.0.1:${server.port}${djPath}`);
	await expectTrail([dj.title]);
	await evaluate("history.replaceState({...history.state, testMarker: 'preserved'}, ''); true");
	const routerState = await evaluate("({index: history.state.index, scrollX: history.state.scrollX, scrollY: history.state.scrollY})");
	await browser("reload");
	await expectTrail([dj.title]);
	assert.equal(await evaluate("history.state.testMarker"), "preserved");
	assert.deepEqual(await evaluate("({index: history.state.index, scrollX: history.state.scrollX, scrollY: history.state.scrollY})"), routerState);
	await browser("click", `a[aria-label="Explore ${tag.title}"]`);
	await expectTrail([dj.title, tag.title]);
	await browser("reload");
	await expectTrail([dj.title, tag.title]);
	await evaluate(`(() => {
		Object.defineProperty(document.documentElement, 'moveBefore', {value: undefined, configurable: true});
		window.trailPlayerFrame = document.createElement('iframe');
		document.querySelector('[data-miniplayer-bar]').append(window.trailPlayerFrame);
		return true;
	})()`);
	await browser("back");
	await expectTrail([dj.title]);
	await browser("forward");
	await expectTrail([dj.title, tag.title]);
	await follow(djPath);
	await expectTrail([dj.title, tag.title, dj.title]);
	await browser("back");
	await expectTrail([dj.title, tag.title]);
	await follow(showPath);
	await expectTrail([dj.title, tag.title, show.title]);
	await browser("click", '[data-navigation-entry="0"]');
	await expectTrail([dj.title]);
	await browser("back");
	await expectTrail([dj.title, tag.title, show.title]);
	await browser("forward");
	await expectTrail([dj.title]);
	await follow(tagPath);
	await expectTrail([dj.title, tag.title]);
	await browser("click", '[data-navigation-entry="0"]');
	await expectTrail([dj.title]);
	await browser("set", "viewport", "320", "844");
	assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true);
	await browser("set", "viewport", "1440", "900");
	await browser("click", '[data-navigation-trail] a[aria-label="Browse archive"]');
	await expectTrail([]);

	for (const root of ["/explore", "/", "/djs", "/history"]) {
		await follow(root);
		await expectTrail([]);
		assert.equal(await evaluate("document.querySelector('[data-category-tabs] h1').textContent.replace(/\\s+/g, ' ').trim()"), "OTHER DESERT RADIO / ARCHIVE");
		await follow(djPath);
		await expectTrail([dj.title]);
		await browser("back");
		await expectTrail([]);
		await browser("forward");
		await expectTrail([dj.title]);
	}
	assert.equal(await evaluate("document.querySelector('[data-miniplayer-bar] iframe') === window.trailPlayerFrame"), true);

	await evaluate("history.replaceState({...history.state, odrNavigationTrail: [42]}, ''); true");
	await browser("reload");
	await expectTrail([dj.title]);
	const index = await evaluate("history.state.index");
	await follow(tagPath, true);
	await expectTrail([tag.title]);
	assert.equal(await evaluate("history.state.index"), index);
	await evaluate("history.replaceState({...history.state, odrNavigationTrail: [{label: 'Unsafe', href: 'javascript:alert(1)'}]}, ''); true");
	await browser("reload");
	await expectTrail([tag.title]);
	console.log("Navigation trails append actual labels, survive refresh and Back/Forward, reset on every root view, and preserve Astro history fields.");
} finally {
	await browser("close");
	server.stop(true);
}
