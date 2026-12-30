import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import process from "node:process";
import test from "node:test";

test("every built page hosts one hydrated, persisted miniplayer outside its header", {
	timeout: 30_000,
}, async () => {
	execFileSync("bun", ["run", "build"], {
		stdio: "pipe",
		timeout: 30_000,
		env: { ...process.env, NODE_ENV: "production" },
	});
	const files = await readdir("dist", { recursive: true });
	const pages = files.filter((file) => file.endsWith(".html"));
	assert.ok(pages.length > 0);
	for (const page of pages) {
		const html = await readFile(`dist/${page}`, "utf8");
		assert.ok(
			html.includes('name="astro-view-transitions-enabled"'),
			`${page}: client routing must preserve playback on every page`,
		);
		assert.ok(
			!html.includes("data-astro-reload"),
			`${page}: internal links must use the router`,
		);
		const navigation = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0];
		assert.ok(navigation, `${page}: missing navigation`);
		const header = html.match(/<header\b[^>]*>[\s\S]*?<\/header>/)?.[0];
		assert.ok(header, `${page}: missing shared header`);
		assert.ok(
			!navigation.includes("<astro-island"),
			`${page}: player must be outside navigation`,
		);
		assert.ok(
			!header.includes("data-miniplayer-bar"),
			`${page}: player must be outside header`,
		);
		assert.ok(
			html.includes("data-miniplayer-bar"),
			`${page}: missing player bar`,
		);
		const islands = html.match(/<astro-island\b[^>]*>/g) ?? [];
		const players = islands.filter((island) =>
			island.includes('data-astro-transition-persist="miniplayer"'),
		);
		assert.equal(players.length, 1, `${page}: expected one persisted player`);
		assert.ok(
			players[0]?.includes('client="load"'),
			`${page}: missing hydration`,
		);
		assert.ok(
			!html.includes('data-miniplayer="'),
			`${page}: idle player should have no visible container`,
		);
	}
});
