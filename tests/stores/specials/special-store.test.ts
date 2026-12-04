import { mock, spyOn } from "bun:test";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import fixtureSpecials from "../../../public/resources/specials.json";
import { createIndexedDB } from "../../../src/database/indexed-db";
import { SpecialStore } from "../../../src/stores/specials/special-store";
import { VersionsStore } from "../../../src/stores/versions/versions-store";

const originalFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = originalFetch;
});

test("construction does not open browser storage", () => {
	const database = createIndexedDB();
	new SpecialStore(database, new VersionsStore(database));
});

test("lookups use memory without opening storage before initialization", () => {
	const database = createIndexedDB();
	const store = new SpecialStore(database, new VersionsStore(database));
	assert.equal(store.get(42), undefined);
	assert.deepEqual(store.getAll(), []);
	assert.equal(store.getMap().size, 0);
	assert.equal(store.getMap(), store.getMap());
});

test("fetches the specials export and its revision under the configured base", async () => {
	const exported = {
		version: 4,
		updatedAt: "2026-11-02T19:09:00.560Z",
		data: [],
	};
	const fetchMock = mock(async () => Response.json(exported));
	globalThis.fetch = fetchMock as unknown as typeof fetch;
	const database = createIndexedDB();
	const store = new SpecialStore(database, new VersionsStore(database));
	for (const base of ["/archive", "/archive/"]) {
		assert.deepEqual(await store.fetchSpecials(base), exported);
	}
	assert.deepEqual(fetchMock.mock.calls, [
		["/archive/resources/specials.json", { cache: "no-cache" }],
		["/archive/resources/specials.json", { cache: "no-cache" }],
	]);
});

test("special fetch propagates HTTP, network, and JSON failures without database writes", async () => {
	const database = createIndexedDB();
	const writes = spyOn(database, "transaction").mockImplementation(
		async () => {},
	);
	const store = new SpecialStore(database, new VersionsStore(database));
	globalThis.fetch = mock(
		async () => new Response(null, { status: 404 }),
	) as unknown as typeof fetch;
	await assert.rejects(store.fetchSpecials("/archive/"), /404/);
	globalThis.fetch = mock(async () => {
		throw new Error("Offline");
	}) as unknown as typeof fetch;
	await assert.rejects(store.fetchSpecials("/archive/"), /Offline/);
	globalThis.fetch = mock(
		async () => new Response("invalid JSON"),
	) as unknown as typeof fetch;
	await assert.rejects(store.fetchSpecials("/archive/"), SyntaxError);
	assert.equal(writes.mock.calls.length, 0);
});

test("matching revisions skip downloads and uninitialized versions reject", async () => {
	const database = createIndexedDB();
	const versions = new VersionsStore(database);
	const store = new SpecialStore(database, versions);
	const fetchMock = mock(async () => {
		throw new Error("Unexpected fetch");
	});
	globalThis.fetch = fetchMock as unknown as typeof fetch;
	await assert.rejects(
		store.fetchUpdatedSpecials("/archive/"),
		/Initialize versions/,
	);
	spyOn(versions, "getPublished").mockImplementation(() => 4);
	spyOn(versions, "getCached").mockImplementation(() => 4);
	assert.equal(await store.fetchUpdatedSpecials("/archive/"), undefined);
	assert.equal(fetchMock.mock.calls.length, 0);
});

test("missing, older, and newer cached revisions fetch the published export", async () => {
	const exported = {
		version: 4,
		updatedAt: "2026-11-02T19:09:00.560Z",
		data: [],
	};
	for (const cached of [undefined, 3, 5]) {
		const database = createIndexedDB();
		const versions = new VersionsStore(database);
		spyOn(versions, "getPublished").mockImplementation(() => 4);
		spyOn(versions, "getCached").mockImplementation(() => cached);
		const fetchMock = mock(async () => Response.json(exported));
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		const store = new SpecialStore(database, versions);
		assert.deepEqual(await store.fetchUpdatedSpecials("/archive/"), exported);
		assert.equal(fetchMock.mock.calls.length, 1);
	}
});

test("a manifest/export mismatch rejects without changing cached revisions or writing", async () => {
	const database = createIndexedDB();
	const writes = spyOn(database, "transaction").mockImplementation(
		async () => {},
	);
	const versions = new VersionsStore(database);
	spyOn(versions, "getPublished").mockImplementation(() => 4);
	spyOn(versions, "getCached").mockImplementation(() => 3);
	globalThis.fetch = mock(async () =>
		Response.json({
			version: 5,
			updatedAt: fixtureSpecials.updatedAt,
			data: [],
		}),
	) as unknown as typeof fetch;
	const store = new SpecialStore(database, versions);
	await assert.rejects(
		store.fetchUpdatedSpecials("/archive/"),
		/expected 4, received 5/,
	);
	assert.equal(versions.getCached("specials"), 3);
	assert.equal(writes.mock.calls.length, 0);
});

test("saves the complete catalog and revision in one batch, including empty catalogs", async () => {
	for (const data of [fixtureSpecials.data, []]) {
		const database = createIndexedDB();
		const versions = new VersionsStore(database);
		const writes = spyOn(database, "transaction").mockImplementation(
			async () => {},
		);
		const refresh = spyOn(versions, "refreshCached").mockImplementation(
			async () => {},
		);
		const store = new SpecialStore(database, versions);
		await store.saveSpecials({
			version: 4,
			updatedAt: "2026-11-02T19:09:00.560Z",
			data,
		});
		assert.deepEqual(writes.mock.calls, [
			[
				[
					{ store: "specials", action: "clear" },
					...data.map((special) => ({
						store: "specials",
						action: "set",
						value: special,
					})),
					{
						store: "metadata",
						action: "set",
						value: { key: "specials", revision: 4 },
					},
				],
			],
		]);
		assert.equal(refresh.mock.calls.length, 1);
	}
});

test("cached revisions refresh only after the database transaction commits", async () => {
	const database = createIndexedDB();
	const versions = new VersionsStore(database);
	const commit = Promise.withResolvers<void>();
	spyOn(database, "transaction").mockImplementation(() => commit.promise);
	const refresh = spyOn(versions, "refreshCached").mockImplementation(
		async () => {},
	);
	const store = new SpecialStore(database, versions);
	const save = store.saveSpecials({
		version: 4,
		updatedAt: "2026-11-02T19:09:00.560Z",
		data: [],
	});
	assert.equal(refresh.mock.calls.length, 0);
	commit.resolve();
	await save;
	assert.equal(refresh.mock.calls.length, 1);
});

test("a failed catalog transaction rejects without refreshing cached revisions", async () => {
	const database = createIndexedDB();
	const versions = new VersionsStore(database);
	spyOn(database, "transaction").mockImplementation(async () => {
		throw new Error("Write failed");
	});
	const refresh = spyOn(versions, "refreshCached").mockImplementation(
		async () => {},
	);
	const store = new SpecialStore(database, versions);
	await assert.rejects(
		store.saveSpecials({
			version: 4,
			updatedAt: "2026-11-02T19:09:00.560Z",
			data: [],
		}),
		/Write failed/,
	);
	assert.equal(refresh.mock.calls.length, 0);
});

function setupInitialization(cachedRevision: number | undefined) {
	const database = createIndexedDB();
	const versions = new VersionsStore(database);
	spyOn(versions, "getPublished").mockImplementation(() => 4);
	spyOn(versions, "getCached").mockImplementation(() => cachedRevision);
	spyOn(versions, "refreshCached").mockImplementation(async () => {});
	const objectStore = database.getObjectStore("specials");
	const read = spyOn(objectStore, "getAll").mockImplementation(
		async () => fixtureSpecials.data,
	);
	spyOn(database, "getObjectStore").mockImplementation(() => objectStore);
	const write = spyOn(database, "transaction").mockImplementation(
		async () => {},
	);
	return { store: new SpecialStore(database, versions), read, write };
}

test("matching revisions load cached specials once and serve synchronous memory lookups", async () => {
	const fetchMock = mock(async () => {
		throw new Error("Unexpected fetch");
	});
	globalThis.fetch = fetchMock as unknown as typeof fetch;
	const { store, read, write } = setupInitialization(4);
	const emptyMap = store.getMap();
	await store.initialize("/archive/");
	assert.deepEqual(store.getAll(), fixtureSpecials.data);
	const specials = store.getMap();
	assert.notEqual(specials, emptyMap);
	assert.equal(store.getMap(), specials);
	assert.deepEqual([...specials.values()], fixtureSpecials.data);
	for (const special of fixtureSpecials.data) {
		assert.deepEqual(store.get(special.id), special);
		assert.equal(specials.get(special.id), store.get(special.id));
	}
	store.getAll().pop();
	assert.equal(store.getAll().length, fixtureSpecials.data.length);
	assert.equal(read.mock.calls.length, 1);
	assert.equal(write.mock.calls.length, 0);
	assert.equal(fetchMock.mock.calls.length, 0);
});

test("updated catalog replaces memory only after the save commits", async () => {
	const updated = {
		version: 4,
		updatedAt: "2026-11-02T19:09:00.560Z",
		data: [],
	};
	globalThis.fetch = mock(async () =>
		Response.json(updated),
	) as unknown as typeof fetch;
	const { store, write } = setupInitialization(3);
	const commit = Promise.withResolvers<void>();
	const started = Promise.withResolvers<void>();
	write.mockImplementation(() => {
		started.resolve();
		return commit.promise;
	});
	const loading = store.initialize("/archive/");
	await started.promise;
	assert.deepEqual(store.getAll(), fixtureSpecials.data);
	commit.resolve();
	await loading;
	assert.deepEqual(store.getAll(), []);
	assert.equal(write.mock.calls.length, 1);
});

test("failed downloads and writes retain cached specials in memory and allow retry", async () => {
	const { store, write } = setupInitialization(3);
	globalThis.fetch = mock(async () => {
		throw new Error("Offline");
	}) as unknown as typeof fetch;
	await assert.rejects(store.initialize("/archive/"), /Offline/);
	assert.deepEqual(store.getAll(), fixtureSpecials.data);
	assert.equal(write.mock.calls.length, 0);
	globalThis.fetch = mock(async () =>
		Response.json({
			version: 4,
			updatedAt: fixtureSpecials.updatedAt,
			data: [],
		}),
	) as unknown as typeof fetch;
	write.mockImplementation(async () => {
		throw new Error("Write failed");
	});
	await assert.rejects(store.initialize("/archive/"), /Write failed/);
	assert.deepEqual(store.getAll(), fixtureSpecials.data);
	write.mockImplementation(async () => {});
	await store.initialize("/archive/");
	assert.deepEqual(store.getAll(), []);
});

test("rejects malformed specials before saving", async () => {
	const database = createIndexedDB();
	const store = new SpecialStore(database, new VersionsStore(database));
	globalThis.fetch = mock(async () =>
		Response.json({
			...fixtureSpecials,
			data: [{ ...fixtureSpecials.data[0], showIds: ["invalid"] }],
		}),
	) as unknown as typeof fetch;
	await assert.rejects(store.fetchSpecials("/archive/"), /unexpected format/);
});
