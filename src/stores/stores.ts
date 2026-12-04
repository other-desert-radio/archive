import { createIndexedDB } from "../database/indexed-db";
import type { Database } from "../database/types";
import { AudioStore } from "./audio/audio-store";
import { PlaybackStore } from "./playback/playback-store";
import { PlaylistStore } from "./playlists/playlist-store";
import { SearchHistoryStore } from "./search-history-store";
import { ShowDetailStore } from "./show-details/show-detail-store";
import { ShowStore } from "./shows/show-store";
import { SpecialStore } from "./specials/special-store";
import { TagStore } from "./tags/tag-store";
import { VersionsStore } from "./versions/versions-store";

export type Stores = {
	searchHistoryStore: SearchHistoryStore;
	audioStore: AudioStore;
	playbackStore: PlaybackStore;
	playlistStore: PlaylistStore;
	showStore: ShowStore;
	showDetailStore: ShowDetailStore;
	tagStore: TagStore;
	specialStore: SpecialStore;
	versionsStore: VersionsStore;
	initialize(): Promise<void>;
};

export function createStores(database: Database = createIndexedDB()): Stores {
	const versionsStore = new VersionsStore(database);
	const showStore = new ShowStore(database, versionsStore);
	const tagStore = new TagStore(database, versionsStore);
	const specialStore = new SpecialStore(database, versionsStore);
	let initialization: Promise<void> | undefined;
	return {
		searchHistoryStore: new SearchHistoryStore(database),
		audioStore: new AudioStore(),
		playbackStore: new PlaybackStore(database),
		playlistStore: new PlaylistStore({ database }),
		showStore,
		showDetailStore: new ShowDetailStore(database, versionsStore),
		tagStore,
		specialStore,
		versionsStore,
		initialize() {
			initialization ??= versionsStore
				.initialize()
				.then(() => showStore.initialize())
				.then(() => tagStore.initialize())
				.then(() => specialStore.initialize())
				.catch((error: unknown) => {
					initialization = undefined;
					versionsStore.invalidatePublished();
					throw error;
				});
			return initialization;
		},
	};
}

// Construction is safe during SSR; browser effects initialize the shared stores.
// The demo frames share the overview's stores so one player owns playback.
type StoreWindow = Window & { __odrArchiveStores?: Stores };
function browserStores(): Stores {
	const owner: StoreWindow = window.frameElement?.hasAttribute(
		"data-archive-frame",
	)
		? window.parent
		: window;
	owner.__odrArchiveStores ??= createStores();
	return owner.__odrArchiveStores;
}
export const stores =
	typeof window === "undefined" ? createStores() : browserStores();
