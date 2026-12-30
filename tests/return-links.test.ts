import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import process from "node:process";
import test from "node:test";

test("detail pages render fixed category return links without context tracking", {
	timeout: 30_000,
}, async () => {
	execFileSync("bun", ["run", "build"], {
		stdio: "pipe",
		timeout: 30_000,
		env: { ...process.env, NODE_ENV: "production" },
	});
	await assert.rejects(readFile("dist/history/index.html"), { code: "ENOENT" });
	const saved = await readFile("dist/saved/index.html", "utf8");
	assert.match(saved, /<title>Saved \| Other Desert Radio<\/title>/);
	assert.match(saved, /name="robots" content="noindex"/);
	assert.ok(saved.includes('href="/saved"'));
	const pages = (await readdir("dist", { recursive: true })).filter((file) =>
		file.endsWith(".html"),
	);
	for (const page of [
		"index.html",
		"djs/index.html",
		"explore/index.html",
		"saved/index.html",
	]) {
		const html = await readFile(`dist/${page}`, "utf8");
		assert.doesNotMatch(
			html,
			/class="leading-box"|aria-label="Navigation title"/,
		);
		assert.match(html, /data-category-tabs/);
	}
	for (const [category, href, label] of [
		["tags", "/explore", "Explore"],
		["specials", "/explore", "Explore"],
		["shows", "/", "Shows"],
		["djs", "/djs", "DJs"],
		["playlists", "/saved", "Saved"],
	]) {
		const details = pages.filter(
			(file) =>
				file.startsWith(`${category}/`) &&
				(category === "playlists" || file !== `${category}/index.html`),
		);
		assert.ok(details.length > 0, `${category}: missing detail pages`);
		for (const page of details) {
			const html = await readFile(`dist/${page}`, "utf8");
			const link = html.match(
				/<a\b[^>]*class="leading-box"[^>]*>[\s\S]*?<\/a>/,
			)?.[0];
			assert.ok(link, `${page}: missing return link`);
			assert.match(html, /data-detail-nav[^>]*data-scroll-reveal/);
			assert.doesNotMatch(html, /data-playlist-nav/);
			const navigation = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0];
			assert.ok(navigation);
			assert.match(navigation, /<span\b[^>]*>Other Desert Radio<\/span>/);
			const archiveLink = navigation.match(
				/<a\b[^>]*class="archive-link"[^>]*>[\s\S]*?<\/a>/,
			)?.[0];
			assert.ok(archiveLink, `${page}: missing archive link`);
			assert.ok(
				archiveLink.includes(`href="${href}"`),
				`${page}: wrong archive destination`,
			);
			assert.match(archiveLink, /ARCHIVE/);
			assert.ok(link.includes(`href="${href}"`), `${page}: wrong destination`);
			assert.equal(
				link.match(/<b\b[^>]*>([^<]*)<\/b>/)?.[1],
				label,
				`${page}: wrong label`,
			);
			assert.ok(
				link.includes(`aria-label="Return to ${label}"`),
				`${page}: wrong accessible label`,
			);
			assert.doesNotMatch(
				html,
				/data-tag-return|data-return-tags|data-return-specials|fromTag=|fromSpecial=/,
			);
		}
	}
});
