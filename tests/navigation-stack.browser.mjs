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
	await browser("mouse", "move", "1400", "850");
	await browser("open", new URL("tags/61/", server.url).href);
	await browser("wait", "[data-site-header] nav");
	assert.equal(await browser("eval", "document.querySelector('.leading-box').pathname"), '"/explore"', "direct visits retain the category fallback");
	assert.equal(await browser("eval", "getComputedStyle(document.querySelector('[data-navigation-path]')).visibility"), '"hidden"');
	await browser("eval", `(() => {
		const nav = document.querySelector('[data-site-header] nav');
		const path = document.querySelector('[data-navigation-path]');
		window.navigationFrames = [];
		nav.parentElement.addEventListener('pointerenter', () => {
			const start = performance.now();
			function sample() {
				const elapsed = performance.now() - start;
				window.navigationFrames.push({elapsed, width: nav.getBoundingClientRect().width,
					opacity: Number(getComputedStyle(path).opacity)});
				if (elapsed < 320) requestAnimationFrame(sample);
			}
			requestAnimationFrame(sample);
		}, {once: true});
	})()`);
	await browser("hover", "[data-site-header] nav");
	await browser("wait", "--fn", "window.navigationFrames.at(-1)?.elapsed >= 320");
	const frames = JSON.parse(await browser("eval", "window.navigationFrames"));
	assert.ok(frames.some(frame => frame.width > frames[0].width + 1 && frame.width < frames.at(-1).width - 1), `background width animates through intermediate sizes: ${JSON.stringify(frames)}`);
	assert.ok(frames.filter(frame => frame.width < frames.at(-1).width - 1).every(frame => frame.opacity === 0), "text remains hidden while the background expands");
	assert.equal(frames.at(-1).opacity, 1, "text fades in after expansion");
	await browser("wait", "[data-navigation-path] a[aria-current=page]");
	assert.deepEqual(JSON.parse(await browser("eval", `(() => {
		const link = document.querySelector('[data-navigation-path] a');
		return {title: link.textContent, href: link.pathname, transform: getComputedStyle(link).textTransform};
	})()`)), {title: "ambient", href: "/tags/61/", transform: "none"});
	await browser("eval", "scrollTo(0, 300); true");
	await browser("wait", "--fn", "history.state.scrollY === scrollY");
	const tagVisit = JSON.parse(await browser("eval", "({index: history.state.index, y: scrollY})"));
	assert.ok(tagVisit.y > 0, "tag fixture has a scroll position to restore");
	const { data: djs } = await file("public/resources/djs_brief.json").json();
	const destination = `/djs/${djs[0].id}/`;
	await browser("eval", `(() => {
		const link = document.createElement('a');
		link.href = ${JSON.stringify(destination)};
		document.body.append(link);
		link.click();
	})()`);
	await browser("wait", "--fn", "document.querySelectorAll('[data-navigation-path] a').length === 2");
	assert.equal(await browser("eval", "document.querySelector('.leading-box').pathname"), '"/tags/61/"');
	assert.equal(await browser("eval", "document.querySelector('.back-label b').textContent"), '"ambient"');
	const { data: shows } = await file("public/resources/shows.json").json();
	const show = shows.find(show => Array.from(show.title).length > 20 && show.title !== show.title.toUpperCase());
	assert.ok(show, "fixture includes a long mixed-case show title");
	let showTitle;
	let showVisit;
	for (const [path, count] of [[`/shows/${show.id}/`, 3], ["/tags/30/", 4]]) {
		await browser("eval", `(() => {
			const link = document.createElement('a');
			link.href = ${JSON.stringify(path)};
			document.body.append(link);
			link.click();
		})()`);
		await browser("wait", "--fn", `document.querySelectorAll('[data-navigation-path] a').length === ${count}`);
		if (count === 3) {
			showTitle = show.title;
			assert.equal(JSON.parse(await browser("eval", "document.querySelector('[data-navigation-path] a[aria-current=page]').textContent")), showTitle);
			assert.ok(JSON.parse(await browser("eval", "document.title")).startsWith(`${showTitle}${show.djs.length ? " - " : " | "}`));
			assert.equal(JSON.parse(await browser("eval", "getComputedStyle(document.querySelector('.navigation-title-start')).whiteSpace")), "pre");
			await browser("eval", "scrollTo(0, 200); true");
			await browser("wait", "--fn", "history.state.scrollY === scrollY");
			showVisit = JSON.parse(await browser("eval", "({index: history.state.index, y: scrollY})"));
		}
	}
	assert.deepEqual(JSON.parse(await browser("eval", `(() => {
		const back = document.querySelector('.leading-box');
		const show = document.querySelector('[data-navigation-path] a[data-page-name="show_page"]');
		return {href: back.pathname, label: back.querySelector('b').textContent,
			title: back.title, accessible: back.getAttribute('aria-label'), transform: getComputedStyle(show).textTransform};
	})()`)), {href: `/shows/${show.id}/`, label: showTitle,
		title: `Return to ${showTitle}`, accessible: `Return to ${showTitle}`, transform: "none"});
	await browser("mouse", "move", "1400", "850");
	await browser("eval", "document.querySelector('.back-label b').textContent = 'ODR LIVE from UP ON THE SUN RECORDS'");
	await browser("wait", "--fn", "getComputedStyle(document.querySelector('[data-navigation-path]')).visibility === 'hidden'");
	assert.equal(await browser("eval", `(() => {
		const label = document.querySelector('.back-label b');
		return label.scrollWidth <= label.clientWidth;
	})()`), "true", "desktop shows the whole back title when it fits");
	for (const width of [320, 332, 600]) {
		await browser("set", "viewport", String(width), "900");
		assert.equal(await browser("eval", `(() => {
			const back = document.querySelector('.leading-box');
			const label = back.querySelector('b');
			const nav = back.closest('nav');
			return label.scrollWidth > label.clientWidth
				&& getComputedStyle(label).textOverflow === 'ellipsis'
				&& back.getBoundingClientRect().width <= nav.clientWidth * 0.4
				&& document.documentElement.scrollWidth <= innerWidth;
		})()`), "true", `mobile truncates with breathing room at ${width}px`);
	}
	await browser("eval", `document.querySelector('.back-label b').textContent = ${JSON.stringify(showTitle)}`);
	await browser("set", "viewport", "1000", "900");
	await browser("wait", "--fn", "document.querySelector('[data-navigation-path] a[hidden]') !== null");
	assert.equal(await browser("eval", `(() => {
		const content = document.querySelector('.navigation-path-content');
		const current = content.querySelector('[aria-current=page]');
		return !content.firstElementChild.hidden && content.firstElementChild.textContent === '/ …'
			&& !current.hidden && current.getBoundingClientRect().right <= innerWidth;
	})()`), "true", "older visits collapse before the current page shrinks");
	await browser("set", "viewport", "8000", "900");
	await browser("wait", "--fn", "document.querySelector('[data-navigation-path] a[hidden]') === null");
	assert.equal(await browser("eval", "document.querySelector('.navigation-path-content').firstElementChild.hidden"), "true", "wide layouts restore the full trail");
	await browser("click", ".leading-box");
	await browser("wait", "--fn", `location.pathname === ${JSON.stringify(`/shows/${show.id}/`)} && document.querySelectorAll('[data-navigation-path] a').length === 3`);
	await browser("wait", "--fn", `history.state.index === ${showVisit.index} && Math.abs(scrollY - ${showVisit.y}) < 2`);
	await browser("hover", "[data-site-header] nav");
	await browser("click", "[data-navigation-path] a:first-of-type");
	await browser("wait", "--fn", "location.pathname === '/tags/61/' && document.querySelectorAll('[data-navigation-path] a').length === 1");
	await browser("wait", "--fn", `history.state.index === ${tagVisit.index} && Math.abs(scrollY - ${tagVisit.y}) < 2`);
	await browser("set", "viewport", "320", "900");
	await browser("hover", "[data-site-header] nav");
	assert.equal(await browser("eval", "document.documentElement.scrollWidth <= innerWidth"), "true");
	assert.equal(await browser("eval", "getComputedStyle(document.querySelector('.archive-link')).display"), '"none"', "mobile direct visits hide the archive link");
	for (const [root, label] of [["/", "SHOWS"], ["/djs", "DJs"], ["/explore", "EXPLORE"], ["/saved", "SAVED"]]) {
		await browser("open", new URL(root, server.url).href);
		for (const [destination, visible] of [["/tags/61/", false], ["/tags/30/", true]]) {
			await browser("eval", `(() => {
				const link = document.createElement('a');
				link.href = ${JSON.stringify(destination)};
				document.body.append(link);
				link.click();
			})()`);
			await browser("wait", "--fn", `location.pathname === ${JSON.stringify(destination)} && document.querySelector('[data-navigation-path] a[aria-current=page]')?.pathname === location.pathname`);
			assert.equal(await browser("eval", "document.querySelector('.back-label b').textContent"), JSON.stringify(visible ? "ambient" : label));
			assert.equal(await browser("eval", "getComputedStyle(document.querySelector('.leading-box')).display !== 'none'"), "true", "mobile back button remains visible");
			assert.equal(await browser("eval", "getComputedStyle(document.querySelector('.archive-link')).display !== 'none'"), String(visible), `mobile archive visibility after ${visible ? "detail" : root}`);
		}
	}
	await browser("set", "viewport", "750", "900");
	await browser("hover", "[data-site-header] nav");
	await browser("eval", `(() => {
		const link = document.querySelector('[data-navigation-path] a[aria-current=page]');
		link.querySelector('.navigation-title-start').textContent = 'A very long navigation title '.repeat(6);
		link.querySelector('.navigation-title-end > span').textContent = 'Ending of the navigation title '.repeat(6);
	})()`);
	assert.equal(await browser("eval", "document.documentElement.scrollWidth <= innerWidth"), "true");
	assert.equal(await browser("eval", `(() => {
		const link = document.querySelector('[data-navigation-path] a[aria-current=page]');
		const start = link.querySelector('.navigation-title-start');
		return start.scrollWidth > start.clientWidth && getComputedStyle(start).textOverflow === 'ellipsis'
			&& link.getBoundingClientRect().height <= parseFloat(getComputedStyle(link).lineHeight) + 1;
	})()`), "true");
	await browser("open", new URL("/", server.url).href);
	const listingIndex = JSON.parse(await browser("eval", "history.state.index"));
	for (const path of [`/shows/${show.id}/`, "/"]) {
		await browser("eval", `(() => {
			const link = document.createElement('a');
			link.href = ${JSON.stringify(path)};
			document.body.append(link);
			link.click();
		})()`);
		await browser("wait", "--fn", `location.pathname === ${JSON.stringify(path)} && document.querySelector('[data-site-header]')?.dataset.pageName === ${JSON.stringify(path === "/" ? "shows" : "show_page")}`);
	}
	await browser("back");
	await browser("wait", "--fn", `location.pathname === '/shows/${show.id}/' && document.querySelector('.leading-box')?.pathname === '/'`);
	await browser("click", ".leading-box");
	await browser("wait", "--fn", `location.pathname === '/' && history.state.index === ${listingIndex}`);
	await browser("open", new URL("/playlists/?id=missing", server.url).href);
	await browser("wait", "[data-site-header]");
	for (const title of ["Evening", "Late Evening"]) {
		await browser("eval", `document.title = ${JSON.stringify(`${title} | Other Desert Radio`)}`);
		await browser("wait", "--fn", `document.querySelector('[data-navigation-path] a[aria-current=page]')?.textContent === ${JSON.stringify(title)}`);
	}
	await browser("eval", `(() => {
		const link = document.createElement('a');
		link.href = '/shows/${show.id}/';
		document.body.append(link);
		link.click();
	})()`);
	await browser("wait", "--fn", "document.querySelector('.back-label b')?.textContent === 'Late Evening'");
	console.log("Navigation path links, scroll restoration and single-line middle truncation passed.");
} finally {
	await browser("close");
	server.stop(true);
}
