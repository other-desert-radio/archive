import { isMatching } from "ts-pattern";
import type {
	Database,
	DBStore,
	TransactionOperation,
} from "../../database/types";
import type { VersionsStore } from "../versions/versions-store";
import {
	type Special,
	type SpecialsExport,
	SpecialsExportPattern,
} from "./types";

export class SpecialStore {
	private specials: Map<number, Special> = new Map();
	private specialObjectStore: DBStore<Special, number>;

	constructor(
		private readonly database: Database,
		private readonly versionsStore: VersionsStore,
	) {
		this.specialObjectStore = database.getObjectStore("specials");
	}

	async initialize(base = import.meta.env.BASE_URL): Promise<void> {
		const cached = await this.specialObjectStore.getAll();
		this.specials = new Map(cached.map((special) => [special.id, special]));
		console.log(
			`[SpecialStore] cached revision: ${this.versionsStore.getCached("specials") ?? "none"}`,
		);
		console.log(
			`[SpecialStore] special data_version: ${this.versionsStore.getPublished("specials")}`,
		);

		const updated = await this.fetchUpdatedSpecials(base);
		if (updated) {
			await this.saveSpecials(updated);
			this.specials = new Map(
				updated.data.map((special) => [special.id, special]),
			);
		}
		console.log(
			`[SpecialStore] loaded ${this.specials.size} specials into memory`,
		);
	}

	get(id: number): Special | undefined {
		return this.specials.get(id);
	}

	getAll(): Special[] {
		return [...this.specials.values()];
	}

	getMap(): Map<number, Special> {
		return this.specials;
	}

	async fetchSpecials(
		base = import.meta.env.BASE_URL,
	): Promise<SpecialsExport> {
		const response = await fetch(
			`${base.replace(/\/?$/, "/")}resources/specials.json`,
			{ cache: "no-cache" },
		);
		if (!response.ok) {
			throw new Error(`Cannot fetch specials: ${response.status}`);
		}
		const data: unknown = await response.json();
		if (!isMatching(SpecialsExportPattern, data)) {
			throw new Error("Specials export has an unexpected format");
		}
		return data;
	}

	async fetchUpdatedSpecials(
		base = import.meta.env.BASE_URL,
	): Promise<SpecialsExport | undefined> {
		const published = this.versionsStore.getPublished("specials");
		if (published === undefined) {
			throw new Error(
				"Initialize versions before checking for special updates",
			);
		}
		if (published === this.versionsStore.getCached("specials")) {
			return undefined;
		}
		console.log(
			`%c[SpecialStore] Downloading specials for IndexedDB — revision ${published}`,
			"background: #173b75; color: #fff; font-weight: bold; padding: 4px 8px;",
		);
		const exported = await this.fetchSpecials(base);
		if (exported.version !== published) {
			throw new Error(
				`Special revision mismatch: expected ${published}, received ${exported.version}`,
			);
		}
		return exported;
	}

	async saveSpecials(exported: SpecialsExport): Promise<void> {
		const startedAt = Date.now();
		console.log(
			`%c[SpecialStore] Saving ${exported.data.length} specials to IndexedDB — revision ${exported.version}`,
			"background: #754600; color: #fff; font-weight: bold; padding: 4px 8px;",
		);
		await this.database.transaction([
			{ store: "specials", action: "clear" },
			...exported.data.map<TransactionOperation>((special) => ({
				store: "specials",
				action: "set",
				value: special,
			})),
			{
				store: "metadata",
				action: "set",
				value: { key: "specials", revision: exported.version },
			},
		]);
		await this.versionsStore.refreshCached();
		console.log(
			`%c[SpecialStore] Saved ${exported.data.length} specials to IndexedDB — revision ${exported.version} in ${Date.now() - startedAt}ms`,
			"background: #14532d; color: #fff; font-weight: bold; padding: 4px 8px;",
		);
	}
}
