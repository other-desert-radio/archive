import type { Page } from "../types/page";

export const statusBarColors = {
	shows: "#ffffff",
	djs: "#ffffff",
	saved: "#ffffff",
	explore: "#cdc2bb",
	show_page: "#000000",
	dj_page: "#000000",
	tag_page: "#000000",
	special_page: "#000000",
	playlist_page: "#000000",
} satisfies Record<Page["name"], string>;

export function updateStatusBar(): void {
	const meta = document.querySelector<HTMLMetaElement>(
		'meta[name="theme-color"]',
	);
	if (!meta) {
		return;
	}
	const fullscreen = document.querySelector(
		'[data-miniplayer][data-presentation="fullscreen"]',
	);
	const color = fullscreen
		? "#000000"
		: (meta.dataset["pageColor"] ?? "#ffffff");
	const tint = document.querySelector<HTMLElement>(".safari-status-bar-tint");
	if (tint && tint.style.getPropertyValue("--status-bar-color") !== color) {
		tint.style.setProperty("--status-bar-color", color);
	}
	if (meta.content !== color) {
		meta.content = color;
	}
}
