import assert from "node:assert/strict";
import test from "node:test";
import {
	getShowCountComparator,
	type ShowCountSort,
} from "../src/utils/sort-by-show-count";

const items = [
	{ id: 4, title: "Zulu", count: 3 },
	{ id: 3, title: "Alpha", count: 3 },
	{ id: 2, title: "Alpha", count: 3 },
	{ id: 1, title: "Beta", count: 0 },
	{ id: 5, title: "Echo", count: 1 },
];

const cases: [Exclude<ShowCountSort, "relevance">, number[]][] = [
	["az", [2, 3, 1, 5, 4]],
	["za", [4, 5, 1, 2, 3]],
	["most", [2, 3, 4, 5, 1]],
	["least", [1, 5, 2, 3, 4]],
];

for (const [sort, expected] of cases) {
	test(`${sort} orders counts/titles with consistent title and ID tie-breaks`, () => {
		const source = structuredClone(items);
		assert.deepEqual(
			[...items].sort(getShowCountComparator(sort)).map(({ id }) => id),
			expected,
		);
		assert.deepEqual(items, source);
	});
}
