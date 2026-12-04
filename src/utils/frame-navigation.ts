import { navigate } from "astro:transitions/client";

// Frame navigation uses the overview's history instead of adding joint iframe entries.
if (window.frameElement?.hasAttribute("data-archive-frame")) {
	document.addEventListener("archive:navigate", (event) => {
		if (event instanceof CustomEvent && typeof event.detail === "string") {
			void navigate(event.detail, { history: "replace" });
		}
	});
	document.addEventListener(
		"click",
		(event) => {
			if (
				event.defaultPrevented ||
				event.button !== 0 ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey
			) {
				return;
			}
			const link = event
				.composedPath()
				.find(
					(node): node is HTMLAnchorElement =>
						node instanceof HTMLAnchorElement,
				);
			if (
				!link ||
				link.target ||
				link.hasAttribute("download") ||
				link.hasAttribute("data-astro-reload")
			) {
				return;
			}
			const url = new URL(link.href);
			if (
				url.origin !== location.origin ||
				(url.pathname === location.pathname &&
					url.search === location.search &&
					url.hash)
			) {
				return;
			}
			event.preventDefault();
			event.stopImmediatePropagation();
			void navigate(link.href, { history: "replace" });
		},
		true,
	);
}
