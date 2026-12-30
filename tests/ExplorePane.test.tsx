import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import ExplorePane from "../src/components/explore/ExplorePane";
import ExploreSearch from "../src/components/explore/ExploreSearch";
import type { ShowCountSort } from "../src/utils/sort-by-show-count";

const showCounts = new Map([
	[3, 3],
	[1, 1],
	[2, 0],
]);

const tags = [
	{ id: 3, title: "Ambient", color: "#ffffff" },
	{ id: 1, title: "Jazz", color: "#ffffff" },
	{ id: 2, title: "Dark Ambient", color: "#ffffff" },
];

test("Explore renders all tag links statically with Most shows first", () => {
	const html = renderToStaticMarkup(
		<ExplorePane showCounts={showCounts} tags={tags} specials={[]} />,
	);
	assert.equal((html.match(/aria-label="Explore /g) ?? []).length, tags.length);
	assert.ok(html.indexOf("Explore Ambient") < html.indexOf("Explore Jazz"));
	assert.ok(
		html.indexOf("Explore Jazz") < html.indexOf("Explore Dark Ambient"),
	);
	assert.match(html, /data-explore-empty[^>]*hidden/);
	assert.doesNotMatch(html, /<input/);
});

test("Explore control defaults to Most shows without exposing Relevance", () => {
	const html = renderToStaticMarkup(
		<ExploreSearch showCounts={showCounts} tags={tags} specials={[]} />,
	);
	assert.match(html, /aria-label="Sort Explore"/);
	assert.match(html, /value="most" selected=""/);
	assert.doesNotMatch(html, /value="relevance"/);
});

const orders: [ShowCountSort, string[]][] = [
	["az", ["Ambient", "Dark Ambient", "Jazz", "Modular Monday"]],
	["za", ["Modular Monday", "Jazz", "Dark Ambient", "Ambient"]],
	["most", ["Ambient", "Modular Monday", "Jazz", "Dark Ambient"]],
	["least", ["Dark Ambient", "Jazz", "Modular Monday", "Ambient"]],
	["relevance", ["Ambient", "Modular Monday", "Jazz", "Dark Ambient"]],
];
for (const [sort, expected] of orders) {
	test(`Explore ${sort} orders tags and specials using their existing counts`, () => {
		const html = renderToStaticMarkup(
			<ExplorePane
				showCounts={showCounts}
				tags={tags}
				sort={sort}
				specials={[
					{
						id: 1,
						title: "Modular Monday",
						createdAt: "2026-12-01T00:00:00Z",
						showIds: [1, 2],
					},
				]}
			/>,
		);
		assert.deepEqual(
			Array.from(
				html.matchAll(/aria-label="Explore ([^"]+)"/g),
				(match) => match[1],
			),
			expected,
		);
	});
}

test("Explore applies the chosen order to matching titles only", () => {
	const html = renderToStaticMarkup(
		<ExplorePane
			showCounts={showCounts}
			tags={tags}
			specials={[]}
			query="ambient"
			sort="za"
		/>,
	);
	assert.deepEqual(
		Array.from(
			html.matchAll(/aria-label="Explore ([^"]+)"/g),
			(match) => match[1],
		),
		["Dark Ambient", "Ambient"],
	);
});

test("Explore shows an empty message for an empty catalog", () => {
	const html = renderToStaticMarkup(
		<ExplorePane showCounts={showCounts} tags={[]} specials={[]} />,
	);
	assert.match(html, /No tags or specials found/);
	assert.doesNotMatch(html, /hidden|aria-label="Explore /);
});

test("Explore renders specials alongside tags with distinct destinations", () => {
	const specials = [
		{
			id: 1,
			title: "Modular Monday",
			createdAt: "2026-12-01T00:00:00Z",
			showIds: [1, 2],
		},
	];
	const html = renderToStaticMarkup(
		<ExplorePane showCounts={showCounts} tags={tags} specials={specials} />,
	);
	assert.match(html, /href="[^"]*\/specials\/1"/);
	assert.match(html, /href="[^"]*\/tags\/1"/);
	assert.match(html, /Explore Modular Monday/);
	assert.ok(
		html.indexOf("Explore Ambient") < html.indexOf("Explore Modular Monday"),
	);
	assert.ok(
		html.indexOf("Explore Modular Monday") < html.indexOf("Explore Jazz"),
	);
	const specialsOnly = renderToStaticMarkup(
		<ExplorePane showCounts={showCounts} tags={[]} specials={specials} />,
	);
	assert.match(specialsOnly, /data-explore-empty[^>]*hidden/);

	const matching = renderToStaticMarkup(
		<ExplorePane
			showCounts={showCounts}
			tags={tags}
			specials={specials}
			query=" MONDAY "
		/>,
	);
	assert.match(matching, /Explore Modular Monday/);
	assert.doesNotMatch(matching, /\/tags\//);

	const empty = renderToStaticMarkup(
		<ExplorePane
			showCounts={showCounts}
			tags={tags}
			specials={specials}
			query="special"
		/>,
	);
	assert.doesNotMatch(empty, /hidden|aria-label="Explore /);
});
