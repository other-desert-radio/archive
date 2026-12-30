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
try {
	await browser("set", "viewport", "1440", "900");
	await browser("open", new URL("tags/61/", server.url).href);
	await browser("wait", "[data-site-header] nav");
	assert.equal(await browser("eval", "getComputedStyle(document.querySelector('[data-navigation-path]')).visibility"), '"hidden"');
	await browser("hover", "[data-site-header] nav");
	await browser("wait", "[data-navigation-path] a[aria-current=page]");
	assert.deepEqual(JSON.parse(await browser("eval", `(() => {
		const link = document.querySelector('[data-navigation-path] a');
		return {title: link.textContent, href: link.pathname, transform: getComputedStyle(link).textTransform};
	})()`)), {title: "ambient", href: "/tags/61/", transform: "uppercase"});
	const { data: djs } = await file("public/resources/djs_brief.json").json();
	const destination = `/djs/${djs[0].id}/`;
	await browser("eval", `(() => {
		const link = document.createElement('a');
		link.href = ${JSON.stringify(destination)};
		document.body.append(link);
		link.click();
	})()`);
	await browser("wait", "--fn", "document.querySelectorAll('[data-navigation-path] a').length === 2");
	await browser("hover", "[data-site-header] nav");
	await browser("click", "[data-navigation-path] a:first-of-type");
	await browser("wait", "--fn", "location.pathname === '/tags/61/' && document.querySelectorAll('[data-navigation-path] a').length === 1");
	await browser("set", "viewport", "320", "900");
	await browser("hover", "[data-site-header] nav");
	assert.equal(await browser("eval", "document.documentElement.scrollWidth <= innerWidth"), "true");
	await browser("eval", `(() => {
		const link = document.querySelector('[data-navigation-path] a');
		link.textContent = 'A very long navigation title '.repeat(12);
	})()`);
	assert.equal(await browser("eval", "document.documentElement.scrollWidth <= innerWidth"), "true");
	assert.equal(await browser("eval", `(() => {
		const range = document.createRange();
		range.selectNodeContents(document.querySelector('[data-navigation-path] a'));
		return range.getClientRects().length > 1;
	})()`), "true");
	console.log("Navigation path links, revisit trimming and narrow wrapping passed.");
} finally {
	await browser("close");
	server.stop(true);
}
