import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import process from "node:process";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { fetchDJ } from "../src/utils/fetch-dj";
import { fetchDJs } from "../src/utils/fetch-djs";
import { fetchShows } from "../src/utils/fetch-shows";
import { fetchSpecials } from "../src/utils/fetch-specials";
import { fetchTags } from "../src/utils/fetch-tags";

const escapeAttribute = (value: string) =>
	value
		.replaceAll("&", "&amp;")
		.replaceAll('"', "&quot;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;");

test("built show and DJ detail pages render large artwork with alt text and page-specific tag sizes", {
	timeout: 30_000,
}, async () => {
	execFileSync("bun", ["run", "build"], {
		stdio: "pipe",
		timeout: 30_000,
		env: { ...process.env, NODE_ENV: "production" },
	});
	const shows = await fetchShows(pathToFileURL("public/resources/shows.json"));
	const djs = await fetchDJs(pathToFileURL("public/resources/djs_brief.json"));
	const profiles = await Promise.all(
		djs.map((dj) =>
			fetchDJ(pathToFileURL(`public/resources/djs/${dj.id}.json`)),
		),
	);
	for (const [category, records] of [
		["shows", shows],
		["djs", profiles],
	] as const) {
		for (const record of records) {
			const html = await readFile(
				`dist/${category}/${record.id}/index.html`,
				"utf8",
			);
			if (category === "djs") {
				assert.match(
					html,
					/data-dj-header[^>]*data-scroll-reveal[^>]*data-scroll-reveal-mask/,
				);
			}
			const tagClass = "tag tag-large";
			const tags =
				html.match(new RegExp(`<a\\b[^>]*class="${tagClass}"[^>]*>`, "g")) ??
				[];
			assert.equal(
				tags.length,
				record.tagIds.length,
				`${category}/${record.id} should render large tags`,
			);
			if (!record.image_large) {
				assert.doesNotMatch(html, /src="[^"]*undefined/);
				continue;
			}
			const imageLarge = record.image_large;
			const image = (html.match(/<img\b[^>]*>/g) ?? []).find((tag) =>
				tag.includes(
					`src="${category === "djs" ? "/" : ""}${escapeAttribute(imageLarge)}"`,
				),
			);
			assert.ok(image, `${category}/${record.id} should render large artwork`);
			assert.doesNotMatch(image, /loading="lazy"/);
			assert.match(image, /decoding="async"/);
			assert.ok(
				image
					.replaceAll("&#x27;", "'")
					.includes(`alt="${escapeAttribute(record.title)}"`),
				`${category}/${record.id}: ${image}`,
			);
		}
	}
	const specials = await fetchSpecials(
		pathToFileURL("public/resources/specials.json"),
	);
	for (const special of specials) {
		const html = await readFile(
			`dist/specials/${special.id}/index.html`,
			"utf8",
		);
		assert.ok(
			html.includes(
				`<title>${escapeAttribute(special.title)} | Other Desert Radio</title>`,
			),
		);
		assert.match(html, /data-background="explore"/);
		assert.match(html, /data-kind="special"/);
		assert.match(
			html,
			/data-explore-header[^>]*data-scroll-reveal[^>]*data-scroll-reveal-mask/,
		);
		assert.doesNotMatch(html, /data-scroll-reveal-sticky/);
		assert.match(html, />special<\/span>/);
		assert.match(html, /aria-label="Return to EXPLORE"/);
		const related = special.showIds.filter((id) =>
			shows.some((show) => show.id === id),
		);
		const links = [...html.matchAll(/href="[^"?]*\/shows\/(\d+)"/g)];
		assert.deepEqual(
			links.map((match) => Number(match[1])),
			related,
		);
		assert.doesNotMatch(html, /fromTag=|fromSpecial=/);
	}
	const tags = await fetchTags(pathToFileURL("public/resources/tags.json"));
	const tag = tags.values().next().value;
	assert.ok(tag);
	const tagHtml = await readFile(`dist/tags/${tag.id}/index.html`, "utf8");
	assert.match(tagHtml, /data-kind="tag"/);
	assert.match(
		tagHtml,
		/data-explore-header[^>]*data-scroll-reveal[^>]*data-scroll-reveal-mask/,
	);
	assert.doesNotMatch(tagHtml, /data-scroll-reveal-sticky/);
	assert.doesNotMatch(tagHtml, />special<\/span>|fromSpecial=/);
});
