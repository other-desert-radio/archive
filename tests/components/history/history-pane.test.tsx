import { spyOn } from "bun:test";
import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import HistoryPane, {
	historyPlaylists,
	recentlyPlayed,
} from "../../../src/components/history/HistoryPane";
import * as initialization from "../../../src/hooks/useInitialization";
import { createStores, StoresProvider } from "../../../src/stores";
import type { PlaybackRecord } from "../../../src/stores/playback/types";
import type { Playlist } from "../../../src/stores/playlists/types";

test("history puts Liked Shows first without changing user order or the snapshot", () => {
	const playlists: readonly Playlist[] = Object.freeze(
		["user", "liked", "user"].map<Playlist>((type, index) => ({
			id: String(index),
			type: type === "liked" ? "liked" : "user",
			title: "Playlist",
			createdAt: "2026-01-01T00:00:00Z",
			updatedAt: "2026-01-01T00:00:00Z",
			shows: [],
		})),
	);
	assert.deepEqual(
		historyPlaylists(playlists).map(({ id }) => id),
		["1", "0", "2"],
	);
	assert.deepEqual(
		playlists.map(({ id }) => id),
		["0", "1", "2"],
	);
	assert.deepEqual(historyPlaylists([]), []);
	assert.deepEqual(
		historyPlaylists(playlists.slice(1, 2)),
		playlists.slice(1, 2),
	);
});

test("history waits for catalog initialization before looking up shows", () => {
	const stores = createStores();
	const getShow = spyOn(stores.showStore, "get");
	const initialize = spyOn(stores, "initialize");
	const html = renderToStaticMarkup(
		<StoresProvider stores={stores}>
			<HistoryPane />
		</StoresProvider>,
	);
	assert.ok(html.includes('role="status"'));
	assert.ok(html.includes("Loading shows..."));
	assert.ok(html.includes("Loading playlists..."));
	assert.ok(html.includes(">Recently Played</h1>"));
	assert.ok(html.includes(">Playlists</h1>"));
	assert.equal((html.match(/aria-busy="true"/g) ?? []).length, 2);
	assert.equal((html.match(/aria-hidden="true"/g) ?? []).length, 13);
	assert.equal((html.match(/role="status"/g) ?? []).length, 2);
	assert.ok(!html.includes("<a "));
	assert.ok(!html.includes("<button"));
	assert.ok(!html.includes("missing show id"));
	assert.equal(getShow.mock.calls.length, 0);
	assert.equal(initialize.mock.calls.length, 0);
});

test("empty loaded history hides Recently Played and keeps playlists", () => {
	const initialize = spyOn(initialization, "useInitialization").mockReturnValue(
		{
			status: "ready",
			retry: () => {},
		},
	);
	try {
		const html = renderToStaticMarkup(
			<StoresProvider stores={createStores()}>
				<HistoryPane />
			</StoresProvider>,
		);
		assert.ok(!html.includes("Recently Played"));
		assert.ok(!html.includes('aria-label="Recently played shows"'));
		assert.ok(html.includes('aria-label="Playlists"'));
	} finally {
		initialize.mockRestore();
	}
});

test("recently played includes completed shows, newest first, with at most ten", () => {
	const records: PlaybackRecord[] = [2, 7, 1, 12, 4, 6, 11, 3, 9, 5, 10, 8].map(
		(showId) => ({
			showId,
			inProgress: showId !== 7,
			positionInSeconds: 10,
			history: [
				{
					startedAt: 1,
					updatedAt: showId * 100,
					startPosition: 0,
					endPosition: 10,
				},
			],
		}),
	);
	const originalOrder = records.map((record) => record.showId);
	assert.deepEqual(
		recentlyPlayed(records).map((record) => record.showId),
		[12, 11, 10, 9, 8, 7, 6, 5, 4, 3],
	);
	assert.deepEqual(
		records.map((record) => record.showId),
		originalOrder,
	);
	assert.deepEqual(recentlyPlayed([]), []);
	assert.deepEqual(
		recentlyPlayed([
			{ showId: 8, inProgress: false, positionInSeconds: 0, history: [] },
		]),
		[],
	);
	assert.equal(recentlyPlayed(records.slice(0, 2)).length, 2);
});
