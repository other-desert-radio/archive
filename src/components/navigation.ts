import type { NavigationStackStore } from "../stores/navigation-stack-store";
import { isRootPage, rootPages } from "../types/root-page";

export function handleHistoryClick(
	event: MouseEvent,
	navigationStack: NavigationStackStore,
): void {
	// Keep new-tab/window clicks and other browser link behavior intact.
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
	const link =
		event.target instanceof Element ? event.target.closest("a") : null;
	// Category tabs and ordinary page links still start a fresh visit.
	if (
		!(link instanceof HTMLAnchorElement) ||
		!link.matches(".leading-box, .archive-link, [data-root-page]") ||
		(link.target && link.target !== "_self") ||
		link.hasAttribute("download")
	) {
		return;
	}
	// Match the saved visit, including query strings such as playlist IDs.
	const destination = navigationStack.stack.find(
		(entry) => entry.href === link.pathname + link.search,
	);
	const currentIndex: unknown = history.state?.index;
	if (
		typeof currentIndex === "number" &&
		destination?.historyIndex !== undefined &&
		destination.historyIndex < currentIndex
	) {
		// Traverse instead of pushing a new visit so Astro restores its saved state.
		// Use history indices: the breadcrumb trail can omit intermediate visits.
		event.preventDefault();
		history.go(destination.historyIndex - currentIndex);
	}
}

export function updateReturnLinks(
	header: HTMLElement,
	navigationStack: NavigationStackStore,
): void {
	const previous = navigationStack.stack.at(-2);
	const back = header.querySelector<HTMLAnchorElement>(".leading-box");
	const backTitle = back?.querySelector("b");
	const archive = header.querySelector(".archive-link");
	if (archive) {
		archive.toggleAttribute(
			"data-mobile-archive",
			!!previous && !isRootPage(previous.name),
		);
	}
	if (previous && back && backTitle) {
		const previousTitle = isRootPage(previous.name)
			? rootPages[previous.name].label
			: previous.pageTitle;
		back.href = previous.href;
		back.title = `Return to ${previousTitle}`;
		back.setAttribute("aria-label", back.title);
		backTitle.textContent = previousTitle;
	}

	const root = navigationStack.stack[0];
	const rootPage = root && (isRootPage(root.name) ? root.name : root.rootPage);
	if (rootPage) {
		for (const link of header.querySelectorAll("[data-root-page]")) {
			if (link.getAttribute("data-root-page") === rootPage) {
				link.setAttribute("aria-current", "location");
			} else {
				link.removeAttribute("aria-current");
			}
		}
	}
	if (archive instanceof HTMLAnchorElement && root && isRootPage(root.name)) {
		archive.href = root.href;
	}
}
