import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync("public/background-cache.js", "utf8");

function worker({
	storageFails = false,
	writeFails = false,
	status = 200,
} = {}) {
	const entries = new Map<string, Response>();
	const downloads: string[] = [];
	const handlers = new Map<string, (event: unknown) => void>();
	let claimed = false;
	let skippedWaiting = false;
	runInNewContext(source, {
		URL,
		registration: { scope: "https://radio.test/archive/" },
		addEventListener: (name: string, handler: (event: unknown) => void) =>
			handlers.set(name, handler),
		skipWaiting: async () => {
			skippedWaiting = true;
		},
		clients: {
			claim: async () => {
				claimed = true;
			},
		},
		console: { warn: () => {} },
		caches: {
			open: async () => {
				if (storageFails) {
					throw new Error("Storage disabled");
				}
				return {
					match: async (request: Request) => entries.get(request.url)?.clone(),
					put: async (request: Request, response: Response) => {
						if (writeFails) {
							throw new Error("Quota exceeded");
						}
						entries.set(request.url, response);
					},
				};
			},
		},
		fetch: async (request: Request) => {
			downloads.push(request.url);
			return new Response("image", { status });
		},
	});
	return {
		downloads,
		entries,
		async lifecycle(name: string) {
			let pending: Promise<void> | undefined;
			handlers.get(name)?.({
				waitUntil: (promise: Promise<void>) => {
					pending = promise;
				},
			});
			await pending;
		},
		get claimed() {
			return claimed;
		},
		get skippedWaiting() {
			return skippedWaiting;
		},
		request(path: string, method = "GET") {
			let response: Promise<Response> | undefined;
			handlers.get("fetch")?.({
				request: new Request(new URL(path, "https://radio.test"), { method }),
				respondWith: (promise: Promise<Response>) => {
					response = promise;
				},
			});
			return response;
		},
	};
}

test("worker activates and claims the current page", async () => {
	const sw = worker();
	await sw.lifecycle("install");
	await sw.lifecycle("activate");
	expect(sw.skippedWaiting).toBe(true);
	expect(sw.claimed).toBe(true);
});

test("background URLs are downloaded once; renamed assets download separately", async () => {
	const sw = worker();
	expect(
		await (await sw.request("/archive/backgrounds/white.webp"))?.text(),
	).toBe("image");
	expect(
		await (await sw.request("/archive/backgrounds/white.webp"))?.text(),
	).toBe("image");
	await sw.request("/archive/backgrounds/white-v2.webp");
	expect(sw.downloads).toHaveLength(2);
});

test("other origins, paths and methods bypass the worker", () => {
	const sw = worker();
	for (const path of [
		"/archive/",
		"/archive/resources/shows.json",
		"/backgrounds/white.webp",
		"https://other.test/archive/backgrounds/white.webp",
	]) {
		expect(sw.request(path)).toBeUndefined();
	}
	expect(sw.request("/archive/backgrounds/white.webp", "POST")).toBeUndefined();
	expect(sw.downloads).toHaveLength(0);
});

test("failed responses are retried rather than cached", async () => {
	const sw = worker({ status: 404 });
	await sw.request("/archive/backgrounds/missing.webp");
	await sw.request("/archive/backgrounds/missing.webp");
	expect(sw.downloads).toHaveLength(2);
	expect(sw.entries.size).toBe(0);
});

test("storage and quota failures still return the network image", async () => {
	for (const options of [{ storageFails: true }, { writeFails: true }]) {
		const sw = worker(options);
		expect(
			await (await sw.request("/archive/backgrounds/white.webp"))?.text(),
		).toBe("image");
	}
});
