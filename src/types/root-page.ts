import type { Page } from "./page";

export const rootPages = {
	shows: { label: "SHOWS", path: "/" },
	djs: { label: "DJs", path: "/djs" },
	saved: { label: "SAVED", path: "/saved" },
	explore: { label: "EXPLORE", path: "/explore" },
};

export type RootPage = keyof typeof rootPages;

export function isRootPage(name: Page["name"]): name is RootPage {
	return Object.hasOwn(rootPages, name);
}
