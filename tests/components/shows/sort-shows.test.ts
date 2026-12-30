import assert from "node:assert/strict";
import test from "node:test";
import { matchSearch } from "../../../src/components/search/matchSearch";
import { getShowComparator } from "../../../src/components/shows/utils/sort-shows";
import type { Show } from "../../../src/patterns";
import fixture from "../../res/shows.json";

const base = fixture.data[0];
assert.ok(base);
const shows = [
	{ ...base, id: 4, title: "Zulu", date: "2026-01-01T00:00:00Z" },
	{ ...base, id: 3, title: "Alpha", date: "2026-02-01T00:00:00Z" },
	{ ...base, id: 2, title: "Alpha", date: "2026-02-01T00:00:00Z" },
	{ ...base, id: 1, title: "Beta", date: "2026-03-01T00:00:00Z" },
] as const satisfies readonly Show[];

test("A–Z compares titles and breaks ties by ID without changing source order", () => {
	assert.deepEqual(
		[...shows].sort(getShowComparator("az")).map(({ id }) => id),
		[2, 3, 1, 4],
	);
	assert.deepEqual(
		shows.map(({ id }) => id),
		[4, 3, 2, 1],
	);
});

test("newest compares dates, then titles and IDs", () => {
	const tiedDate = { ...shows[0], id: 5, date: shows[1].date };
	assert.deepEqual(
		[...shows, tiedDate].sort(getShowComparator("newest")).map(({ id }) => id),
		[1, 2, 3, 5, 4],
	);
});

test("Z–A reverses titles while breaking ties by ascending ID", () => {
	assert.deepEqual(
		[...shows].sort(getShowComparator("za")).map(({ id }) => id),
		[4, 1, 2, 3],
	);
});

test("oldest compares dates, then titles and IDs", () => {
	const tiedDate = { ...shows[0], id: 5, date: shows[1].date };
	assert.deepEqual(
		[...shows, tiedDate].sort(getShowComparator("oldest")).map(({ id }) => id),
		[4, 2, 3, 5, 1],
	);
});

test("sort the full search results before pagination while preserving highlights", () => {
	const catalog = Array.from({ length: 45 }, (_, index) => ({
		...shows[0],
		id: index,
		title: `Show ${String(44 - index).padStart(2, "0")}`,
	}));
	const results = matchSearch(catalog, "Show", (show) => [
		{ field: "title", text: show.title },
	]);
	const compare = getShowComparator("az");
	const sorted = [...results].sort((a, b) => compare(a.item, b.item));
	assert.deepEqual(
		sorted.slice(0, 20).map(({ item }) => item.id),
		Array.from({ length: 20 }, (_, index) => 44 - index),
	);
	assert.equal(sorted[20]?.item.title, "Show 20");
	assert.deepEqual(sorted[0]?.matches, [
		{ field: "title", text: "Show 00", ranges: [{ start: 0, end: 4 }] },
	]);
	assert.equal(results[0]?.item.id, 0);
});
