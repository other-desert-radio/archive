import assert from "node:assert/strict";
import { test } from "node:test";
import {
	djRanking,
	djSearchFields,
} from "../src/components/dj/dj-search-fields";
import { filterSearch } from "../src/components/search/filterSearch";
import {
	matchSearch,
	type SearchField,
} from "../src/components/search/matchSearch";
import {
	showRanking,
	showSearchFields,
} from "../src/components/shows/utils/show-search-fields";

test("DJ search includes hidden tags and profile and episode titles, excluding socials", () => {
	const dj = {
		id: 1,
		title: "Desert DJ",
		tagIds: [1, 2, 3, 4, 5, 6, 7, 8, 9],
		showTitle: "Night Shift",
		socials: '<a href="https://example.com/profile">@handle</a>',
	};
	const tags = new Map([[9, { id: 9, title: "Ambient", color: "#fff" }]]);
	const fields = djSearchFields(dj, tags, ["Episode One"]);
	for (const query of ["desert dj", "night shift", "episode one"]) {
		assert.equal(matchSearch([dj], query, () => fields).length, 1);
	}
	for (const query of ["@handle", "example.com"]) {
		assert.deepEqual(
			matchSearch([dj], query, () => fields),
			[],
		);
	}
	assert.deepEqual(matchSearch([dj], "ambient", () => fields)[0]?.matches[0], {
		field: "tagName",
		text: "Ambient",
		tagId: 9,
		ranges: [{ start: 0, end: 7 }],
	});
	assert.deepEqual(
		matchSearch([dj], "night episode", () => fields),
		[],
	);
});

test("show search distinguishes billed DJs from artists and keeps track context", () => {
	const show = {
		id: 1,
		title: "Night Drive",
		date: "2026-12-01T00:00:00Z",
		duration: 100,
		image_small: "small.jpg",
		image_large: "large.jpg",
		djs: [{ id: 1, title: "DJ Desert" }],
		tagIds: [1],
		url: "https://example.com/show",
	};
	const tags = new Map([[1, { id: 1, title: "Ambient", color: "#fff" }]]);
	const detail = {
		id: 1,
		tracklist: [
			{ artist: "Harold Budd", song: "The Pearl" },
			{ chapter: "Intro" },
		],
	};
	const search = (query: string) =>
		matchSearch([show], query, (item) =>
			showSearchFields(item, tags, detail, "Late night broadcast"),
		)[0]?.matches;
	assert.deepEqual(
		search("DJ Desert")?.map(({ field }) => field),
		["djName"],
	);
	assert.deepEqual(
		search("Harold")?.map(({ field }) => field),
		["tracklist", "trackArtist"],
	);
	assert.deepEqual(search("pearl")?.[0], {
		field: "tracklist",
		text: "Harold Budd — The Pearl",
		entryIndex: 0,
		entryText: "Harold Budd — The Pearl",
		ranges: [{ start: 18, end: 23 }],
	});
	assert.equal(search("intro")?.[0]?.field, "tracklist");
	assert.equal(search("2026-12-01")?.[0]?.field, "isoDate");
	assert.equal(search("December 1")?.[0]?.field, "date");
	assert.equal(search("ambient")?.[0]?.field, "tagName");
	assert.equal(search("broadcast")?.[0]?.field, "description");
});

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

test("ranked search uses the best field and preserves ties, highlights, and blank order", () => {
	const checkRanking = <Key extends string>(
		ranking: readonly Key[],
		expected: Key[],
	) => {
		const fields = ranking;
		const items = [...fields, fields[0]]
			.filter((field): field is Key => field !== undefined)
			.map((field) => ({
				field,
				text: "match",
			}))
			.reverse();

		const results = matchSearch(items, "match", (item) => [item], ranking);
		assert.deepEqual(
			results.map(({ item }) => item.field),
			[expected[0], ...expected],
		);
		assert.deepEqual(
			matchSearch(items, " ", (item) => [item], ranking).map(
				({ item }) => item,
			),
			items,
		);
		assert.deepEqual(
			matchSearch(items, "match", (item) => [item]).map(({ item }) => item),
			items,
		);
	};
	checkRanking(showRanking, [
		"title",
		"date",
		"isoDate",
		"djName",
		"djAltName",
		"description",
		"tagName",
		"tracklist",
		"trackArtist",
	]);
	checkRanking(djRanking, ["name", "altName", "showTitle", "tagName"]);
	const items: SearchField<(typeof showRanking)[number]>[][] = [
		[
			{ field: "description", text: "match" },
			{ field: "title", text: "match" },
		],
		[{ field: "djName", text: "match" }],
	];
	const results = matchSearch(items, "match", (fields) => fields, showRanking);
	assert.equal(results[0]?.item, items[0]);
	assert.deepEqual(
		results[0]?.matches.map(({ field }) => field),
		["description", "title"],
	);
	assert.deepEqual(results[0]?.matches[0]?.ranges, [{ start: 0, end: 5 }]);
	assert.deepEqual(
		matchSearch(items, "missing", (fields) => fields, showRanking),
		[],
	);
});
