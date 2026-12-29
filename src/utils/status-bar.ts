export function updateStatusBar(): void {
	const meta = document.querySelector<HTMLMetaElement>(
		'meta[name="theme-color"]',
	);
	if (!meta) {
		return;
	}
	const nav = document.querySelector<HTMLElement>("[data-detail-nav]");
	const navVisible =
		nav &&
		(nav.hasAttribute("data-floating")
			? nav.hasAttribute("data-revealed")
			: nav.getBoundingClientRect().bottom > 0);
	const black = Boolean(
		navVisible ||
			document.querySelector(
				'[data-miniplayer][data-presentation="fullscreen"]',
			),
	);
	document.documentElement.toggleAttribute("data-black-status-bar", black);
	const color = black ? "#000000" : (meta.dataset["pageColor"] ?? "#000000");
	if (meta.content !== color) {
		meta.content = color;
	}
}
