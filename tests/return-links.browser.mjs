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
	const tag = (await file("public/resources/tags.json").json()).data[0];
	const special = (await file("public/resources/specials.json").json()).data[0];
	const show = (await file("public/resources/shows.json").json()).data[0];
	const dj = (await file("public/resources/djs_brief.json").json()).data[0];
	for (const storageUnavailable of [false, true]) {
		denyStorage = storageUnavailable;
		for (const [path, href, label] of [
			[`shows/${show.id}`, "/", "Shows"],
			[`djs/${dj.id}`, "/djs", "DJs"],
			[`tags/${tag.id}`, "/explore", "Explore"],
			[`specials/${special.id}`, "/explore", "Explore"],
			["playlists/?id=liked", "/saved", "Saved"],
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
		}
	}
	console.log("Fixed detail return links ignore legacy context and work without catalogs or IndexedDB.");
} finally {
	await browser("close");
	server.stop(true);
}
