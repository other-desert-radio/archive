// Build first, then run: bun tests/search-navigation.browser.mjs
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import console from "node:console";
import process from "node:process";
import { URL } from "node:url";
import { promisify } from "node:util";
import { file, serve } from "bun";
import { getShowComparator } from "../src/components/shows/utils/sort-shows.ts";

const { Response } = globalThis;
const exec = promisify(execFile);
async function browser(...args) {
	const { stdout } = await exec("agent-browser", ["--session", "search-navigation", ...args]);
	if (args[0] === "eval") {
		const value = JSON.parse(stdout);
		if (typeof value === "string") return value;
	}
	return stdout.trim();
}
let failCatalog = true;
const server = serve({
	hostname: "127.0.0.1",
	port: 0,
	async fetch(request) {
		const path = new URL(request.url).pathname.replace(/^\//, "");
		if (failCatalog && path === "resources/data_versions.json") {
			return new Response("Catalog unavailable", { status: 503 });
		}
		const assetPath = path && !path.split("/").at(-1).includes(".")
			? `${path.replace(/\/$/, "")}/index.html` : path || "index.html";
		const asset = file(`dist/${assetPath}`);
		return await asset.exists() ? new Response(asset) : new Response("Missing", { status: 404 });
	},
});
const input = 'main input[type="search"]';
async function waitForQuery(query) {
	await browser("wait", "--fn", `document.querySelector(${JSON.stringify(input)})?.value === ${JSON.stringify(query)}`);
}
async function category(label) {
	await browser("click", `a[aria-label="${label}"]`);
	await browser("wait", "--fn", `document.querySelector('[data-category-tabs] a[aria-current="page"]')?.getAttribute('aria-label') === ${JSON.stringify(label)} && !!document.querySelector(${JSON.stringify(input)}) && !document.querySelector(${JSON.stringify(input)}).closest('astro-island').hasAttribute('ssr')`);
}
async function detailAndBack(selector, query) {
	await browser("fill", input, query);
	await browser("press", "Escape");
	await browser("wait", selector);
	await browser("eval", "window.searchDetailReady = false; document.addEventListener('astro:page-load', () => { window.searchDetailReady = true; }, { once: true })");
	await browser("click", selector);
	await browser("wait", "--fn", "window.searchDetailReady && history.state.scrollY === scrollY");
	await browser("back");
	await waitForQuery(query);
}
const historyList = 'ul[aria-label="Previous searches"]';
async function savedQueries(category) {
	return JSON.parse(await browser("eval", `(async () => {
		const db = await new Promise((resolve, reject) => {
			const request = indexedDB.open('odr-archive');
			request.onsuccess = () => resolve(request.result);
			request.onerror = () => reject(request.error);
		});
		try { return await new Promise((resolve, reject) => {
			const tx = db.transaction('search_${category}', 'readonly');
			const request = tx.objectStore('search_${category}').getAll();
			tx.oncomplete = () => resolve(request.result.map(entry => entry.query));
			tx.onabort = () => reject(tx.error);
		}); } finally { db.close(); }
	})()`));
}
async function historyChecks() {
	await browser("fill", input, "history-enter");
	await browser("press", "Enter");
	assert.equal(await browser("eval", `document.activeElement === document.querySelector('${input}')`), "false");
	await browser("click", input);
	await browser("wait", 'button[aria-label="Search for history-enter"]');
	await browser("fill", input, "history-clear");
	await browser("click", 'button[aria-label="Clear search"]');
	await browser("wait", 'button[aria-label="Search for history-clear"]');
	await browser("fill", input, "history-idle");
	assert.equal(await browser("eval", `!!document.querySelector('${historyList}')`), "false");
	await browser("wait", "3100");
	assert.equal(await browser("eval", `!!document.querySelector('${historyList}')`), "false");
	assert.ok((await savedQueries("shows")).includes("history-idle"));
	await browser("click", input);
	await browser("wait", 'button[aria-label="Search for history-idle"]');
	for (let index = 0; index < 4; index++) {
		await browser("fill", input, `history-extra-${index}`);
		await browser("press", "Enter");
		await browser("click", input);
		await browser("wait", `button[aria-label="Search for history-extra-${index}"]`);
	}
	assert.equal(await browser("eval", `(() => {
		const list = document.querySelector('${historyList}');
		return list.children.length === 7 && list.scrollHeight > list.clientHeight && getComputedStyle(document.querySelector('${input}')).backgroundColor === 'rgb(255, 255, 255)';
	})()`), "true");
	await browser("eval", `document.querySelector('button[aria-label="Search for history-enter"]').scrollIntoView({block:'nearest'})`);
	// Model mobile browsers that blur the input without focusing the tapped button.
	await browser("eval", `(() => {
		const button = document.querySelector('button[aria-label="Search for history-enter"]');
		const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' });
		button.dispatchEvent(press);
		if (!press.defaultPrevented) document.querySelector('${input}').blur();
		if (button.isConnected) button.click();
	})()`);
	await waitForQuery("history-enter");
	assert.equal(await browser("eval", `!!document.querySelector('${historyList}')`), "false");
	await browser("click", input);
	await browser("click", 'button[aria-label="Remove search history-enter"]');
	await browser("wait", "--fn", `!document.querySelector('button[aria-label="Remove search history-enter"]')`);
	assert.equal(await browser("eval", `document.activeElement === document.querySelector('${input}') && !!document.querySelector('${historyList}') && getComputedStyle(document.querySelector('${input}')).backgroundColor === 'rgb(255, 255, 255)'`), "true");
	// Removing a focused button must not strand focus on the document body.
	await browser("eval", `document.querySelector('button[aria-label="Remove search history-extra-3"]').focus()`);
	await browser("press", "Enter");
	await browser("wait", "--fn", `!document.querySelector('button[aria-label="Remove search history-extra-3"]')`);
	assert.equal(await browser("eval", `document.activeElement === document.querySelector('${input}') && !!document.querySelector('${historyList}') && getComputedStyle(document.querySelector('${input}')).backgroundColor === 'rgb(255, 255, 255)'`), "true");
	await browser("click", '[data-category-tabs] h1');
	assert.equal(await browser("eval", `!!document.querySelector('${historyList}')`), "false");
	await browser("click", input);
	await browser("wait", historyList);
	await browser("fill", input, "history-blur-unsaved");
	await browser("eval", `document.querySelector('${input}').blur()`);
	await browser("wait", "3100");
	assert.ok(!(await savedQueries("shows")).includes("history-blur-unsaved"));
	await browser("fill", input, "history-navigation-unsaved");
	await category("Browse DJs");
	await browser("wait", "3100");
	const saved = await savedQueries("shows");
	assert.ok(!saved.includes("history-navigation-unsaved"));
	assert.ok(!saved.includes("history-enter"));
	assert.ok(saved.includes("history-idle") && saved.includes("history-clear"));
	assert.deepEqual(await savedQueries("djs"), []);
	await category("Browse shows");
	await browser("reload");
	await browser("wait", "--fn", "!document.querySelector('main astro-island').hasAttribute('ssr') && !document.querySelector('main [role=status]')");
	await browser("click", input);
	await browser("wait", 'button[aria-label="Search for history-idle"]');
	for (const width of [320, 1440]) {
		await browser("set", "viewport", String(width), "900");
		assert.equal(await browser("eval", "document.documentElement.scrollWidth <= innerWidth"), "true");
	}
	await browser("press", "Escape");
	assert.equal(await browser("eval", `!!document.querySelector('${historyList}')`), "false");
	await browser("click", 'button[aria-label="Clear search"]');
	await browser("press", "Escape");
}
async function sortRestorationChecks() {
	for (const [label, select, links, returnLink, defaultSort] of [
		["Browse shows", 'select[aria-label="Sort shows"]', 'main article a[href*="/shows/"]', 'a[data-tag-return]', "newest"],
		["Browse DJs", 'select[aria-label="Sort DJs"]', 'main h2 a[href*="/djs/"]', 'a[data-tag-return]', "most"],
		["Explore archive", 'select[aria-label="Sort Explore"]', '[data-explore-tags] a', 'a[aria-label="Return to explore"]', "most"],
	]) {
		await category(label);
		await browser("wait", "--fn", `!document.querySelector('${select}').disabled`);
		assert.equal(await browser("get", "value", select), defaultSort);
		await browser("fill", input, "a");
		await browser("press", "Escape");
		await browser("wait", links);
		await browser("select", select, "za");
		const rendered = `Array.from(document.querySelectorAll('${links}'), link => link.getAttribute('href'))`;
		const expected = JSON.parse(await browser("eval", rendered));
		for (const viaBack of [true, false]) {
			await browser("click", `${links}[href="${expected[0]}"]`);
			await browser("wait", returnLink);
			if (viaBack) await browser("back");
			else await browser("click", returnLink);
			await waitForQuery("a");
			await browser("wait", "--fn", `document.querySelector('${select}')?.value === 'za' && !document.querySelector('${select}').disabled`);
			assert.deepEqual(JSON.parse(await browser("eval", rendered)), expected);
		}
		await browser("click", 'button[aria-label="Clear search"]');
		assert.equal(await browser("get", "value", select), defaultSort);
		await browser("select", select, "za");
		await category(label === "Browse shows" ? "Explore archive" : "Browse shows");
		await category(label);
		await browser("wait", "--fn", `document.querySelector('${select}')?.value === '${defaultSort}'`);
	}
	await category("Browse shows");
	console.log("All listing sorts survive Back and return links; clearing and category tabs restore defaults.");
}
async function sortChecks(shows) {
	const select = 'select[aria-label="Sort shows"]';
	const links = 'main article a[href*="/shows/"]';
	const idsExpression = `Array.from(document.querySelectorAll('${links}'), link => Number(link.pathname.split('/').filter(Boolean).at(-1)))`;
	const ids = async () => JSON.parse(await browser("eval", idsExpression));
	await browser("set", "viewport", "750", "800");
	await browser("eval", "window.scrollTo(0, 0)");
	await browser("fill", input, "sort-focus-check");
	await browser("press", "Enter");
	await browser("click", 'button[aria-label="Clear search"]');
	await browser("click", input);
	await browser("wait", historyList);
	await browser("focus", select);
	await browser("wait", "--fn", `!document.querySelector('${historyList}')`);
	assert.equal(await browser("eval", `getComputedStyle(document.querySelector('${input}')).backgroundColor`), "rgba(0, 0, 0, 0)");
	await browser("click", input);
	await browser("wait", historyList);
	assert.equal(await browser("eval", `getComputedStyle(document.querySelector('${input}')).backgroundColor`), "rgb(255, 255, 255)");
	await browser("press", "Escape");
	assert.deepEqual(await ids(), [...shows].sort(getShowComparator("newest")).slice(0, 20).map(show => show.id));
	for (const order of ["za", "oldest"]) {
		await browser("select", select, order);
		assert.deepEqual(await ids(), [...shows].sort(getShowComparator(order)).slice(0, 20).map(show => show.id));
	}
	await browser("select", select, "az");
	const alphabetical = [...shows].sort(getShowComparator("az"));
	await browser("wait", "--fn", `${idsExpression}[0] === ${alphabetical[0].id}`);
	assert.deepEqual(await ids(), alphabetical.slice(0, 20).map(show => show.id));
	await browser("eval", `document.querySelectorAll('${links}')[19].scrollIntoView()`);
	await browser("wait", "--fn", `document.querySelectorAll('${links}').length >= 40`);
	const loaded = await ids();
	assert.deepEqual(loaded, alphabetical.slice(0, loaded.length).map(show => show.id));
	await browser("select", select, "newest");
	assert.equal(await browser("eval", "scrollY"), "0");
	assert.deepEqual(await ids(), [...shows].sort(getShowComparator("newest")).slice(0, 20).map(show => show.id));
	await browser("select", select, "az");
	await browser("fill", input, "a");
	await browser("press", "Escape");
	await browser("wait", "main article mark");
	assert.equal(await browser("get", "value", select), "relevance");
	assert.deepEqual(await ids(), shows.filter(show => /a/i.test(show.title)).slice(0, 20).map(show => show.id));
	const relevanceIds = await ids();
	await browser("click", `main article a[href="/shows/${relevanceIds[0]}"]`);
	await browser("wait", 'a[data-tag-return]');
	await browser("click", 'a[data-tag-return]');
	await waitForQuery("a");
	await browser("wait", "--fn", `document.querySelector('${select}')?.value === 'relevance' && !document.querySelector('${select}').disabled`);
	assert.deepEqual(await ids(), relevanceIds);
	await browser("select", select, "az");
	const matches = await ids();
	const byId = new Map(shows.map(show => [show.id, show]));
	assert.deepEqual(matches, matches.map(id => byId.get(id)).sort(getShowComparator("az")).map(show => show.id));
	assert.equal(await browser("get", "value", select), "az");
	await browser("eval", `document.querySelectorAll('${links}')[19].scrollIntoView()`);
	await browser("wait", "--fn", `document.querySelectorAll('${links}').length >= 40`);
	await browser("eval", `document.querySelectorAll('${links}')[25].scrollIntoView({block:'center'})`);
	const before = await ids();
	const destination = await browser("eval", `document.querySelectorAll('${links}')[25].getAttribute('href')`);
	const scroll = Number(await browser("eval", "scrollY"));
	await browser("click", `main article a[href="${destination}"]`);
	await browser("wait", 'a[data-tag-return]');
	await browser("back");
	await waitForQuery("a");
	await browser("wait", "--fn", `document.querySelectorAll('${links}').length >= ${before.length} && Math.abs(scrollY - ${scroll}) < 2`);
	assert.equal(await browser("get", "value", select), "az");
	assert.deepEqual(await ids(), before);
	await browser("fill", input, "the");
	assert.equal(await browser("get", "value", select), "relevance");
	await browser("click", 'button[aria-label="Clear search"]');
	assert.equal(await browser("get", "value", select), "newest");
	assert.equal(await browser("eval", `!!document.querySelector('${select} option[value="relevance"]')`), "false");
	await browser("select", select, "newest");
	await browser("press", "Escape");
	console.log("Shows sort full catalog before pagination, reset to 20/top, retain search highlights, and restore sort/query/cards/scroll on Back.");
}
try {
	const shows = (await file("public/resources/shows.json").json()).data;
	const djs = (await file("public/resources/djs_brief.json").json()).data;
	const tags = (await file("public/resources/tags.json").json()).data;
	await browser("open", `http://127.0.0.1:${server.port}/`);
	await browser("wait", 'button[aria-label="Retry loading shows"]');
	assert.equal(await browser("is", "enabled", 'select[aria-label="Sort shows"]'), "false");
	failCatalog = false;
	await browser("click", 'button[aria-label="Retry loading shows"]');
	await browser("wait", "--fn", "!document.querySelector('main astro-island').hasAttribute('ssr') && !document.querySelector('main [role=status]')");
	await browser("wait", "--fn", '!document.querySelector(\'select[aria-label="Sort shows"]\').disabled');
	await sortChecks(shows);
	await historyChecks();
	await sortRestorationChecks();
	console.log("Search history saves, deletion focus, white background, and outside dismissal pass.");
	if (!process.argv.includes("--history-only")) {
		await browser("eval", "window.searchNavigationDocument = true");
		await detailAndBack('main article a[href*="/shows/"]', shows[0].title);
		await browser("click", 'main article a[href*="/shows/"]');
		await browser("wait", 'a[data-tag-return]');
		await browser("click", 'a[data-tag-return]');
		await waitForQuery(shows[0].title);
		assert.equal(await browser("get", "value", 'select[aria-label="Sort shows"]'), "relevance");
		await category("Browse DJs");
		await waitForQuery("");
		await detailAndBack('main h2 a[href*="/djs/"]', djs[0].title);
		await category("Explore archive");
		await waitForQuery("");
		const exploreLinks = "Array.from(document.querySelectorAll('[data-explore-tags] a'))";
		const exploreTitles = `${exploreLinks}.map(link => link.getAttribute('aria-label').slice('Explore '.length))`;
		const allTitles = JSON.parse(await browser("eval", exploreTitles));
		await browser("select", 'select[aria-label="Sort Explore"]', "az");
		assert.equal(await browser("eval", "window.searchNavigationDocument"), "true");
		await browser("reload");
		await browser("wait", "--fn", `document.querySelector('select[aria-label="Sort Explore"]')?.value === 'most' && !document.querySelector('main astro-island').hasAttribute('ssr')`);
		await browser("eval", "window.searchNavigationDocument = true");
		assert.deepEqual(JSON.parse(await browser("eval", exploreTitles)), allTitles);
		const expectedTitles = allTitles.filter((title) => title.toLowerCase().includes(tags[0].title.toLowerCase()));
		await detailAndBack('main a[aria-label^="Explore "]', tags[0].title);
		await browser("wait", "--fn", `JSON.stringify(${exploreTitles}) === ${JSON.stringify(JSON.stringify(expectedTitles))}`);
		await browser("fill", input, "no-matching-tag-92873");
		await browser("wait", "--fn", "!document.querySelector('[data-explore-empty]').hidden && document.querySelectorAll('[data-explore-tags] a:not([hidden])').length === 0");
		await browser("click", 'button[aria-label="Clear search"]');
		await browser("wait", "--fn", `JSON.stringify(${exploreTitles}) === ${JSON.stringify(JSON.stringify(allTitles))}`);
		await browser("fill", input, tags[0].title);
		await category("Browse shows");
		await waitForQuery("");
		await category("Browse DJs");
		await waitForQuery("");
		await category("Explore archive");
		await waitForQuery("");
		await browser("click", 'a[aria-label="View listening history"]');
		const likedPlaylist = 'a[aria-label="View playlist Liked Shows"]';
		await browser("wait", likedPlaylist);
		await browser("eval", `document.querySelector(${JSON.stringify(likedPlaylist)}).focus()`);
		await browser("press", "Enter");
		await browser("wait", input);
		await browser("fill", input, "retained-playlist-query");
		await browser("click", 'a[aria-label="Return to history"]');
		await browser("wait", likedPlaylist);
		await browser("back");
		await waitForQuery("retained-playlist-query");
		await browser("click", 'button[aria-label="Clear search"]');
		await waitForQuery("");
		assert.equal(await browser("eval", "window.searchNavigationDocument"), "true");
		console.log("Detail Back restores each page's query; category navigation clears it; playlist Back restores its own query.");
	}
	await browser("eval", `(() => {
		const matchMedia = window.matchMedia.bind(window);
		window.matchMedia = (query) => query === '(pointer: coarse)' ? { matches: true } : matchMedia(query);
	})()`);
	await browser("fill", input, "mobile-clear");
	await browser("press", "Enter");
	await browser("click", 'button[aria-label="Clear search"]');
	await waitForQuery("");
	assert.equal(await browser("eval", `document.activeElement === document.querySelector('${input}')`), "false");
} catch (error) {
	console.error(await browser("eval", "JSON.stringify({url: location.href, main: document.querySelector('main')?.textContent.slice(0, 500)})"));
	throw error;
} finally {
	await browser("close");
	server.stop(true);
}
