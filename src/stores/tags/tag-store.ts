import type {
	Database,
	DBStore,
	TransactionOperation,
} from "../../database/types";
import type { Tag, TagMap } from "../../utils/fetch-tags";
import { logStoreStats } from "../log-store-stats";
import type { VersionsStore } from "../versions/versions-store";

type TagsExport = {
	version: number;
	updatedAt: string;
	data: Tag[];
};

export class TagStore {
	private tags: Map<number, Tag> = new Map();
	private tagObjectStore: DBStore<Tag, number>;

	constructor(
		private readonly database: Database,
		private readonly versionsStore: VersionsStore,
	) {
		this.tagObjectStore = database.getObjectStore("tags");
	}

	async initialize(base = import.meta.env.BASE_URL): Promise<void> {
		const cached = await this.tagObjectStore.getAll();
		this.tags = new Map(cached.map((tag) => [tag.id, tag]));

		const localVersion = this.versionsStore.getCached("tags");
		const cachedIds = new Set(cached.map((entry) => entry.id));
		const updated = await this.fetchUpdatedTags(base);
		if (updated) {
			await this.saveTags(updated);
			this.tags = new Map(updated.data.map((tag) => [tag.id, tag]));
		}
		logStoreStats({
			name: "TagStore",
			remoteVersion: updated?.version ?? localVersion ?? 0,
			localVersion,
			entries: this.tags.size,
			changes: updated
				? {
						added: [...this.tags.keys()].filter((id) => !cachedIds.has(id))
							.length,
						removed: [...cachedIds].filter((id) => !this.tags.has(id)).length,
					}
				: undefined,
		});
	}

	get(id: number): Tag | undefined {
		return this.tags.get(id);
	}

	getAll(): Tag[] {
		return [...this.tags.values()];
	}

	getMap(): TagMap {
		return this.tags;
	}

	async fetchTags(base = import.meta.env.BASE_URL): Promise<TagsExport> {
		const response = await fetch(
			`${base.replace(/\/?$/, "/")}resources/tags.json`,
			{ cache: "no-cache" },
		);
		if (!response.ok) {
			throw new Error(`Cannot fetch tags: ${response.status}`);
		}
		// CI validates export structure before publishing, so browser loads skip record validation.
		return (await response.json()) as TagsExport;
	}

	async fetchUpdatedTags(
		base = import.meta.env.BASE_URL,
	): Promise<TagsExport | undefined> {
		const published = this.versionsStore.getPublished("tags");
		if (published === undefined) {
			throw new Error("Initialize versions before checking for tag updates");
		}
		if (published === this.versionsStore.getCached("tags")) {
			return undefined;
		}
		const exported = await this.fetchTags(base);
		if (exported.version !== published) {
			throw new Error(
				`Tag revision mismatch: expected ${published}, received ${exported.version}`,
			);
		}
		return exported;
	}

	async saveTags(exported: TagsExport): Promise<void> {
		await this.database.transaction([
			{ store: "tags", action: "clear" },
			...exported.data.map<TransactionOperation>((tag) => ({
				store: "tags",
				action: "set",
				value: tag,
			})),
			{
				store: "metadata",
				action: "set",
				value: { key: "tags", revision: exported.version },
			},
		]);
		await this.versionsStore.refreshCached();
	}
}
