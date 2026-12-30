// Build first, then run: bun tests/navigation-stack.browser.mjs
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import { URL } from "node:url";
import { promisify } from "node:util";
import { file, serve } from "bun";

const { Response } = globalThis;

const exec = promisify(execFile);
async function browser(...args) {
	return (await exec("agent-browser", ["--session", "navigation-stack", ...args])).stdout.trim();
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
async function navigate(path) {
	await browser("eval", `(() => {
		const link = document.createElement('a');
		link.href = ${JSON.stringify(path)};
		document.body.append(link);
		link.click();
	})()`);
	await browser("wait", "--fn", `location.pathname === ${JSON.stringify(path)} && document.querySelector('[data-site-header]') !== null`);
}
async function activeRoot() {
	return JSON.parse(await browser("eval", "document.querySelector('[data-root-page][aria-current=location]')?.dataset.rootPage"));
}
try {
	await browser("set", "viewport", "1440", "900");
	await browser("open", new URL("tags/61/", server.url).href);
	await browser("wait", ".root-navigation");
	assert.equal(await activeRoot(), "explore", "direct visits use the return category");
	assert.equal(await browser("eval", "document.querySelector('[data-navigation-path]') === null"), "true");
	const { data: shows } = await file("public/resources/shows.json").json();
	const showPath = `/shows/${shows[0].id}/`;
	await navigate(showPath);
	assert.equal(await activeRoot(), "explore", "a direct Explore detail retains its entry category on shows");
	await browser("back");
	await browser("wait", "--fn", "location.pathname === '/tags/61/' && document.querySelector('.root-navigation') !== null");
	const appearance = `(() => {
		const nav = document.querySelector('.root-navigation');
		const leading = document.querySelector('[aria-label="Navigation title"]');
		return {height: nav.getBoundingClientRect().height,
			leadingHeight: leading.getBoundingClientRect().height,
			font: getComputedStyle(nav).fontSize,
			leadingFont: getComputedStyle(leading).fontSize,
			background: getComputedStyle(nav, '::before').backgroundColor,
			color: getComputedStyle(nav).color,
			width: nav.getBoundingClientRect().width};
	})()`;
	const before = JSON.parse(await browser("eval", appearance));
	assert.equal(before.height, before.leadingHeight);
	assert.equal(before.font, before.leadingFont);
	assert.equal(before.background, "rgba(0, 0, 0, 0)");
	assert.equal(before.color, "rgb(0, 0, 0)");
	await browser("hover", ".root-navigation");
	await browser("wait", "--fn", "getComputedStyle(document.querySelector('.root-navigation'), '::before').backgroundColor === 'rgb(255, 255, 255)'");
	assert.equal(await browser("eval", "getComputedStyle(document.querySelector('.root-navigation')).boxShadow !== 'none'"), "true");
	await browser("hover", ".root-navigation a:first-child");
	assert.equal(await browser("eval", "getComputedStyle(document.querySelector('.root-navigation a')).textDecorationLine"), '"underline"');
	assert.deepEqual(JSON.parse(await browser("eval", appearance)), {
		...before, background: "rgb(255, 255, 255)",
	}, "hover preserves the navigation geometry and text");
	for (const [path, root] of [["/", "shows"], ["/djs", "djs"], ["/explore", "explore"], ["/saved", "saved"]]) {
		await browser("open", new URL(path, server.url).href);
		await navigate("/tags/61/");
		await browser("wait", "--fn", `document.querySelector('[data-root-page="${root}"]')?.getAttribute('aria-current') === 'location'`);
		assert.equal(await activeRoot(), root);
		await navigate(showPath);
		assert.equal(await activeRoot(), root, "show details retain the originating root");
		await browser("eval", "document.querySelector('.leading-box').click()");
		await browser("wait", "--fn", "location.pathname === '/tags/61/'");
		await navigate("/tags/30/");
		assert.equal(await activeRoot(), root, "nested details retain their originating root");
		assert.equal(await browser("eval", "document.querySelector('.leading-box').pathname"), '"/tags/61/"');
		await browser("eval", "document.querySelector('.leading-box').click()");
		await browser("wait", "--fn", "location.pathname === '/tags/61/'");
		assert.equal(await activeRoot(), root, "history restoration retains the root");
		for (const width of [320, 332, 600]) {
			await browser("set", "viewport", String(width), "900");
			assert.equal(await browser("eval", "getComputedStyle(document.querySelector('.root-navigation')).display"), '"none"');
			assert.equal(await browser("eval", "document.documentElement.scrollWidth <= innerWidth"), "true");
		}
		await browser("set", "viewport", "1440", "900");
	}
	await browser("open", new URL("/playlists/?id=missing", server.url).href);
	await browser("wait", ".root-navigation");
	assert.equal(await activeRoot(), "saved");
	await browser("eval", "document.title = 'Late Evening | Other Desert Radio'");
	await navigate("/tags/61/");
	await browser("wait", "--fn", "document.querySelector('.back-label b')?.textContent === 'Late Evening'");
	console.log("Root navigation, history restoration, title updates and mobile visibility passed.");
} catch (error) {
	console.error(await browser("eval", "({path: location.pathname, back: document.querySelector('.leading-box')?.pathname, state: history.state})"));
	throw error;
} finally {
	await browser("close");
	server.stop(true);
}
