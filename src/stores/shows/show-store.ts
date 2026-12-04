import type {
	Database,
	DBStore,
	TransactionOperation,
} from "../../database/types";
import type { Show } from "../../utils/fetch-shows";
import { logStoreStats } from "../log-store-stats";
import type { VersionsStore } from "../versions/versions-store";

type ShowsExport = {
	version: number;
	updatedAt: string;
	data: Show[];
};

export class ShowStore {
	private shows: Map<number, Show> = new Map();
	private showObjectStore: DBStore<Show, number>;

	constructor(
		private readonly database: Database,
		private readonly versionsStore: VersionsStore,
	) {
		this.showObjectStore = database.getObjectStore("shows");
	}

	async initialize(base = import.meta.env.BASE_URL): Promise<void> {
		const cached = await this.showObjectStore.getAll();
		this.shows = new Map(cached.map((show) => [show.id, show]));

		const localVersion = this.versionsStore.getCached("shows");
		const cachedIds = new Set(cached.map((entry) => entry.id));
		const updated = await this.fetchUpdatedShows(base);
		if (updated) {
			await this.saveShows(updated);
			this.shows = new Map(updated.data.map((show) => [show.id, show]));
		}
		logStoreStats({
			name: "ShowStore",
			remoteVersion: updated?.version ?? localVersion ?? 0,
			localVersion,
			entries: this.shows.size,
			changes: updated
				? {
						added: [...this.shows.keys()].filter((id) => !cachedIds.has(id))
							.length,
						removed: [...cachedIds].filter((id) => !this.shows.has(id)).length,
					}
				: undefined,
		});
	}

	get(id: number): Show | undefined {
		return this.shows.get(id);
	}

	getAll(): Show[] {
		return [...this.shows.values()];
	}

	getPage(ids: readonly number[], offset: number, limit: number): Show[] {
		return ids.slice(offset, offset + limit).flatMap((id) => {
			const show = this.get(id);
			return show ? [show] : [];
		});
	}

	async fetchShows(base = import.meta.env.BASE_URL): Promise<ShowsExport> {
		const response = await fetch(
			`${base.replace(/\/?$/, "/")}resources/shows.json`,
			{ cache: "no-cache" },
		);
		if (!response.ok) {
			throw new Error(`Cannot fetch shows: ${response.status}`);
		}
		// CI validates export structure before publishing, so browser loads skip record validation.
		return (await response.json()) as ShowsExport;
	}

	async fetchUpdatedShows(
		base = import.meta.env.BASE_URL,
	): Promise<ShowsExport | undefined> {
		const published = this.versionsStore.getPublished("shows");
		if (published === undefined) {
			throw new Error("Initialize versions before checking for show updates");
		}
		if (published === this.versionsStore.getCached("shows")) {
			return undefined;
		}
		const exported = await this.fetchShows(base);
		if (exported.version !== published) {
			throw new Error(
				`Show revision mismatch: expected ${published}, received ${exported.version}`,
			);
		}
		return exported;
	}

	async saveShows(exported: ShowsExport): Promise<void> {
		// TODO: investigate incremental upserts and deletions if mobile import timings justify them.
		await this.database.transaction([
			{ store: "shows", action: "clear" },
			...exported.data.map<TransactionOperation>((show) => ({
				store: "shows",
				action: "set",
				value: show,
			})),
			{
				store: "metadata",
				action: "set",
				value: { key: "shows", revision: exported.version },
			},
		]);
		await this.versionsStore.refreshCached();
	}
}
