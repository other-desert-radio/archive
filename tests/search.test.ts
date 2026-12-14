import assert from "node:assert/strict";
import { test } from "node:test";
import { filterSearch } from "../src/components/search/filterSearch";
import { matchSearch } from "../src/components/search/matchSearch";

test("field search preserves original text and literal match ranges", () => {
	const items = ["İ + Jazz + JAZZ", "Jazz"];
	assert.deepEqual(
		matchSearch(items, "  + jazz ", (text) => [{ field: "tagName", text }]),
		[
			{
				item: items[0],
				matches: [
					{
						field: "tagName",
						text: items[0],
						ranges: [
							{ start: 2, end: 8 },
							{ start: 9, end: 15 },
						],
					},
				],
			},
		],
	);
});

test("field search keeps repeated fields separate and does not join values", () => {
	const items = ["archive"];
	const fields = () => [
		{ field: "tagName", text: "Desert" },
		{ field: "tagName", text: "Radio" },
		{ field: "specialName", text: "Desert Radio" },
	];
	assert.deepEqual(
		matchSearch(items, "desert radio", fields)[0]?.matches.map(
			({ field }) => field,
		),
		["specialName"],
	);
	assert.deepEqual(matchSearch(items, "missing", fields), []);
	assert.deepEqual(matchSearch(items, " ", fields), [
		{ item: "archive", matches: [] },
	]);
});

const items = Object.freeze([
	Object.freeze({ id: 1, title: "Desert Nights", note: "Jazz" }),
	Object.freeze({ id: 2, title: "Morning Jazz", note: "Desert" }),
	Object.freeze({ id: 3, title: "Desert Dawn", note: "Ambient" }),
]);
const stringify = (item: (typeof items)[number]) => item.title;

test("empty and whitespace queries return the original dataset", () => {
	for (const query of ["", " \t\n "]) {
		assert.equal(filterSearch(items, query, stringify), items);
	}
});

test("matching trims the query, ignores case, and finds substrings in order", () => {
	const results = filterSearch(items, "  sErT  ", stringify);
	assert.equal(results.length, 2);
	assert.equal(results[0], items[0]);
	assert.equal(results[1], items[2]);
});

test("search uses only caller-selected fields", () => {
	assert.deepEqual(filterSearch(items, "jazz", stringify), [items[1]]);
	assert.deepEqual(
		filterSearch(items, "jazz", (item) => item.note),
		[items[0]],
	);
});

test("unmatched queries and empty datasets return no results", () => {
	assert.deepEqual(filterSearch(items, "ocean", stringify), []);
	assert.deepEqual(filterSearch([], "desert", stringify), []);
});
