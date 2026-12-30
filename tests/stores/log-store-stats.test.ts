import { expect, spyOn, test } from "bun:test";
import { logStoreStats } from "../../src/stores/log-store-stats";

test("prints cached, updated, first-load, and empty catalogs as styled trees", () => {
	const log = spyOn(console, "log").mockImplementation(() => {});
	try {
		for (const sample of [
			{ localVersion: 4, entries: 24, changes: undefined, lines: [] },
			{
				localVersion: 3,
				entries: 24,
				changes: {
					cachedIds: new Set([1, 2, 3]),
					storeIds: [3, 4, 5, 6, 7].values(),
				},
				lines: ["├─ +4 added · −2 removed"],
			},
			{
				localVersion: undefined,
				entries: 6,
				changes: {
					cachedIds: new Set<number>(),
					storeIds: [1, 2, 3, 4, 5, 6].values(),
				},
				lines: ["├─ +6 added"],
			},
			{
				localVersion: 3,
				entries: 0,
				changes: { cachedIds: new Set<number>(), storeIds: [] },
				lines: [],
			},
		]) {
			logStoreStats({ name: "TagStore", remoteVersion: 4, ...sample });
			const call = log.mock.calls.at(-1);
			expect(call).toBeDefined();
			const [output, ...styles] = call ?? [];
			expect(String(output).replaceAll("%c", "")).toBe(
				[
					"TagStore",
					`├─ remote: v4.0 · local: ${sample.localVersion === undefined ? "none" : `v${sample.localVersion}.0`}`,
					...sample.lines,
					`└─ ${sample.entries} entries`,
				].join("\n"),
			);
			expect(String(output).match(/%c/g)?.length).toBe(styles.length);
			expect(styles).toContain("color: #888; font-weight: normal");
			if (sample.lines.some((line) => line.includes("added"))) {
				expect(styles).toContain("color: #278044; font-weight: normal");
			}
		}
	} finally {
		log.mockRestore();
	}
});
