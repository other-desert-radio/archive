const cacheName = "odr-backgrounds-v1";
const backgroundDirectory = new globalThis.URL(
	"backgrounds/",
	globalThis.registration.scope,
);

globalThis.addEventListener("install", (event) => {
	event.waitUntil(globalThis.skipWaiting());
});

globalThis.addEventListener("activate", (event) => {
	event.waitUntil(globalThis.clients.claim());
});

globalThis.addEventListener("fetch", (event) => {
	const url = new globalThis.URL(event.request.url);
	if (
		event.request.method !== "GET" ||
		url.origin !== backgroundDirectory.origin ||
		!url.pathname.startsWith(backgroundDirectory.pathname)
	) {
		return;
	}

	event.respondWith(
		(async () => {
			let cache;
			try {
				cache = await globalThis.caches.open(cacheName);
				const cached = await cache.match(event.request);
				if (cached) {
					return cached;
				}
			} catch (error) {
				globalThis.console.warn("Background cache unavailable", error);
			}

			const response = await globalThis.fetch(event.request);
			if (response.ok && cache) {
				try {
					await cache.put(event.request, response.clone());
				} catch (error) {
					globalThis.console.warn("Background could not be cached", error);
				}
			}
			return response;
		})(),
	);
});
