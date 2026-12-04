import { getBasePath } from "./get-base-path";

type Visit = { href: string; title: string };
const archive: Visit = { href: `${getBasePath()}/`, title: "ARCHIVE" };
const trail: Visit[] = [];
const categoryTitles: Record<string, string> = {
	shows: "Shows",
	djs: "DJs",
	explore: "Explore",
	history: "Saved",
};

document.addEventListener("astro:page-load", () =>
	queueMicrotask(() => {
		const href = location.pathname + location.search;
		const existing = trail.findIndex((visit) => visit.href === href);
		if (existing >= 0) {
			trail.splice(existing);
		}
		const heading = document.querySelector("main h1")?.textContent?.trim();
		const route = location.pathname.split("/").filter(Boolean).at(-1) ?? "";
		const title =
			location.pathname === archive.href
				? "ARCHIVE"
				: (categoryTitles[route] ??
					heading ??
					document.title.split(" | ")[0] ??
					"ARCHIVE");
		const back = document.querySelector<HTMLAnchorElement>(".leading-box");
		const hierarchy = document.querySelector<HTMLElement>(
			"[data-back-hierarchy]",
		);
		if (back && hierarchy) {
			const fallback = {
				href: back.href,
				title: back.querySelector("b")?.textContent?.trim() || "ARCHIVE",
			};
			const ancestors = trail.length ? [...trail].reverse() : [fallback];
			if (
				!ancestors.some(
					(visit) =>
						new URL(visit.href, location.href).pathname === archive.href,
				)
			) {
				ancestors.push(archive);
			}
			const previous = ancestors.shift();
			if (previous) {
				back.href = previous.href;
				const label = back.querySelector("b");
				if (label) {
					label.textContent = previous.title;
				}
				back.setAttribute("aria-label", `Return to ${previous.title}`);
				back.title = `Return to ${previous.title}`;
			}
			hierarchy.replaceChildren();
			for (const ancestor of ancestors) {
				const link = document.createElement("a");
				link.href = ancestor.href;
				link.textContent = ancestor.title;
				link.setAttribute("aria-label", `Return to ${ancestor.title}`);
				hierarchy.append(link);
			}
			const publishSize = () => {
				document.documentElement.style.setProperty(
					"--back-button-width",
					`${back.offsetWidth}px`,
				);
				document.documentElement.style.setProperty(
					"--back-button-height",
					`${back.offsetHeight}px`,
				);
			};
			publishSize();
			const observer = new ResizeObserver(publishSize);
			observer.observe(back);
			document.addEventListener(
				"astro:before-swap",
				() => observer.disconnect(),
				{ once: true },
			);
		}
		trail.push({ href, title });
	}),
);
