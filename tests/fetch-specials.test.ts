import assert from "node:assert/strict";
import test from "node:test";
import { pathToFileURL } from "node:url";
import { fetchSpecials } from "../src/utils/fetch-specials";

test("loads validated specials from an export", async () => {
	const specials = await fetchSpecials(
		pathToFileURL("tests/res/specials.json"),
	);

	assert.deepEqual(specials, [
		{
			id: 1,
			title: "Test Special",
			createdAt: "2026-05-25",
			showIds: [2, 3],
		},
	]);
});

test("rejects malformed special records", async () => {
	await assert.rejects(
		fetchSpecials(pathToFileURL("tests/res/invalid-specials.json")),
		/Specials data has an unexpected format/,
	);
});
