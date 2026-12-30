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
		!link.matches(".leading-box, .archive-link, [data-navigation-path] a") ||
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
	if (archive instanceof HTMLAnchorElement && root && isRootPage(root.name)) {
		archive.href = root.href;
	}
}

export function renderBreadcrumbs(
	header: HTMLElement,
	navigationStack: NavigationStackStore,
): ResizeObserver | undefined {
	const path = header.querySelector("[data-navigation-path]");
	if (path) {
		const content = document.createElement("span");
		content.className = "navigation-path-content";
		path.replaceChildren(content);
		const collapsed = document.createElement("span");
		collapsed.textContent = "/ …";
		collapsed.setAttribute("aria-hidden", "true");
		collapsed.hidden = true;
		content.append(collapsed);
		const breadcrumbs: { separator: HTMLElement; link: HTMLAnchorElement }[] =
			[];
		for (const [index, entry] of navigationStack.stack.entries()) {
			if (isRootPage(entry.name)) {
				continue;
			}
			const separator = document.createElement("span");
			separator.textContent = "/";
			separator.setAttribute("aria-hidden", "true");
			const link = document.createElement("a");
			link.href = entry.href;
			link.title = entry.pageTitle;
			link.setAttribute("aria-label", entry.pageTitle);
			// Keep both ends of a title visible when its link has to shrink.
			const characters = Array.from(entry.pageTitle);
			const middle = Math.ceil(characters.length / 2);
			const start = document.createElement("span");
			start.className = "navigation-title-start";
			start.textContent = characters.slice(0, middle).join("");
			const end = document.createElement("span");
			end.className = "navigation-title-end";
			const suffix = document.createElement("span");
			suffix.textContent = characters.slice(middle).join("");
			end.append(suffix);
			link.append(start, end);
			link.dataset["pageName"] = entry.name;
			if (index === navigationStack.stack.length - 1) {
				link.setAttribute("aria-current", "page");
			}
			content.append(separator, link);
			breadcrumbs.push({ separator, link });
		}
		if (path instanceof HTMLElement) {
			return observeBreadcrumbWidth(
				header,
				path,
				content,
				collapsed,
				breadcrumbs,
			);
		}
	}

	return undefined;
}

function observeBreadcrumbWidth(
	header: HTMLElement,
	path: HTMLElement,
	content: HTMLElement,
	collapsed: HTMLElement,
	breadcrumbs: { separator: HTMLElement; link: HTMLAnchorElement }[],
): ResizeObserver | undefined {
	const strip = header.querySelector<HTMLElement>(".navigation-strip");
	const nav = path.parentElement;
	const measurePath = () => {
		if (!strip || !nav) {
			return;
		}
		path.style.removeProperty("--navigation-path-width");
		collapsed.hidden = true;
		for (const { separator, link } of breadcrumbs) {
			separator.hidden = false;
			link.hidden = false;
		}
		const stripStyle = getComputedStyle(strip);
		const navStyle = getComputedStyle(nav);
		const siblings = Array.from(nav.children).filter((child) => child !== path);
		const available = Math.max(
			0,
			strip.clientWidth -
				parseFloat(stripStyle.paddingLeft) -
				parseFloat(stripStyle.paddingRight) -
				parseFloat(navStyle.paddingLeft) -
				parseFloat(navStyle.paddingRight) -
				siblings.reduce(
					(width, child) => width + child.getBoundingClientRect().width,
					0,
				) -
				parseFloat(navStyle.columnGap) * siblings.length,
		);
		// Drop oldest visits before shortening the current page title.
		for (const { separator, link } of breadcrumbs.slice(0, -1)) {
			if (content.getBoundingClientRect().width <= available) {
				break;
			}
			collapsed.hidden = false;
			separator.hidden = true;
			link.hidden = true;
		}
		path.style.setProperty(
			"--navigation-path-width",
			`${Math.min(content.getBoundingClientRect().width, available)}px`,
		);
	};
	measurePath();
	if (!strip) {
		return undefined;
	}
	const observer = new ResizeObserver(measurePath);
	observer.observe(strip);
	return observer;
}
