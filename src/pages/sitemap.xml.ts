import { readFile } from "node:fs/promises";
import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ site }) => {
	// History and playlists contain visitor-local data and use noindex.
	const routes = ["/", "/djs/", "/explore/"];
	// Use the same archive exports as the detail pages so new entries appear at build time.
	for (const [resource, route] of [
		["shows", "shows"],
		["djs_brief", "djs"],
		["tags", "tags"],
		["specials", "specials"],
	]) {
		const { data } = JSON.parse(
			await readFile(`public/resources/${resource}.json`, "utf8"),
		) as { data: { id: number }[] };
		routes.push(...data.map(({ id }) => `/${route}/${id}/`));
	}
	// Resolve canonical URLs against Astro's configured production site, never the request host.
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map((route) => `<url><loc>${new URL(route, site).href}</loc></url>`).join("")}</urlset>`,
		{ headers: { "Content-Type": "application/xml" } },
	);
};
