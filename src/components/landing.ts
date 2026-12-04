import { getBasePath } from "../utils/get-base-path";

export function setupLanding(): void {
	const categories = document.querySelectorAll<HTMLElement>("[data-category]");
	let active: HTMLElement | undefined;
	let busy = false;
	const previewStyles = `
		html, body { background: transparent !important; }
		.site-background { transition: opacity 650ms cubic-bezier(.22, 1, .36, 1); }
		html[data-archive-preview] .site-background { opacity: 0; }
		@media (prefers-reduced-motion: reduce) { .site-background { transition: none; } }
		[data-category-tabs], [data-site-header] nav > span { display: none !important; }
		[data-site-header] nav { position: fixed; top: 0; left: 0; right: 0; background: transparent; color: black; min-height: 0; }
		[data-site-header] .leading-box { background: black; color: white; padding: .65rem 1rem; margin-block: 1rem; }

		[data-site-header] { height: 5rem; }
		html[data-archive-preview] [data-site-header],
		html[data-archive-preview] search,
		html[data-archive-preview] [data-search-bar] { display: none !important; }
	`;
	const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
		? 0
		: 650;

	function sizePreviews(): void {
		for (const category of categories) {
			if (category !== active) {
				const preview = category.querySelector<HTMLElement>(".preview");
				if (preview) {
					const scale = preview.clientWidth / innerWidth;
					category.style.setProperty("--preview-scale", String(scale));
					category.style.setProperty(
						"--preview-height",
						`${preview.clientHeight / scale}px`,
					);
				}
			}
		}
	}

	async function setExpanded(
		category: HTMLElement,
		expanded: boolean,
	): Promise<void> {
		const surface = category.querySelector<HTMLElement>(".preview-surface");
		const frame = category.querySelector("iframe");
		const preview = category.querySelector<HTMLElement>(".preview");
		if (!surface || !frame || !preview || busy) {
			return;
		}
		busy = true;
		const bounds = preview.getBoundingClientRect();
		const small = {
			left: `${bounds.left}px`,
			top: `${bounds.top}px`,
			width: `${bounds.width}px`,
			height: `${bounds.height}px`,
		};
		const large = {
			left: "0px",
			top: "0px",
			width: `${innerWidth}px`,
			height: `${innerHeight}px`,
		};
		const scale = bounds.width / innerWidth;
		const previewHeight = `${bounds.height / scale}px`;
		active = category;
		category.setAttribute("data-open", "");
		Object.assign(surface.style, expanded ? large : small);
		frame.style.height = expanded ? "100dvh" : previewHeight;
		frame.style.transform = `scale(${expanded ? 1 : scale})`;
		frame.inert = !expanded;
		frame.contentDocument?.documentElement.toggleAttribute(
			"data-archive-preview",
			!expanded,
		);
		for (const other of categories) {
			if (other !== category) {
				other.inert = expanded;
			}
		}
		const heading = document.querySelector<HTMLElement>(".landing-heading");
		if (heading) {
			heading.inert = expanded;
		}
		document.body.style.overflow = "hidden";
		const options = { duration, easing: "cubic-bezier(.22, 1, .36, 1)" };
		await Promise.all([
			surface.animate(expanded ? [small, large] : [large, small], options)
				.finished,
			frame.animate(
				[
					{
						transform: `scale(${expanded ? scale : 1})`,
						height: expanded ? previewHeight : `${innerHeight}px`,
					},
					{
						transform: `scale(${expanded ? 1 : scale})`,
						height: expanded ? `${innerHeight}px` : previewHeight,
					},
				],
				options,
			).finished,
		]);
		if (expanded) {
			frame.contentDocument
				?.querySelector<HTMLElement>(".leading-box")
				?.focus();
		} else {
			category.removeAttribute("data-open");
			surface.removeAttribute("style");
			frame.style.removeProperty("transform");
			frame.style.removeProperty("height");
			document.body.style.removeProperty("overflow");
			active = undefined;
			sizePreviews();
			category
				.querySelector<HTMLElement>(".open-category")
				?.focus({ preventScroll: true });
		}
		busy = false;
		syncFromHash();
	}

	function close(): void {
		if (active && !busy) {
			const back = active
				.querySelector("iframe")
				?.contentDocument?.querySelector<HTMLAnchorElement>(".leading-box");
			if (back && new URL(back.href).pathname !== `${getBasePath()}/`) {
				back.click();
				return;
			}
			history.replaceState(null, "", location.pathname);
			syncFromHash();
		}
	}

	for (const category of categories) {
		category
			.querySelector(".open-category")
			?.addEventListener("click", (event) => {
				event.preventDefault();
				if (busy || active) {
					return;
				}
				history.pushState(
					{ category: category.dataset["category"] },
					"",
					`#${category.dataset["category"]}`,
				);
				void setExpanded(category, true);
			});
		const frame = category.querySelector("iframe");
		frame?.addEventListener("load", () => {
			const doc = frame.contentDocument;
			if (!doc) {
				return;
			}
			function updatePreview(): void {
				if (!doc) {
					return;
				}
				doc.documentElement.toggleAttribute(
					"data-archive-preview",
					!category.hasAttribute("data-open"),
				);
				const back = doc.querySelector<HTMLAnchorElement>(".leading-box");
				if (back) {
					const path = new URL(doc.URL).pathname.replace(/\/$/, "");
					const topLevel = ["explore", "shows", "history", "djs"].some(
						(route) => path === `${getBasePath()}/${route}`,
					);
					if (topLevel) {
						back.href = `${getBasePath()}/`;
						back.setAttribute("aria-label", "Back to overview");
					} else {
						back.setAttribute("aria-label", "Back to category");
					}
					back.title = back.getAttribute("aria-label") ?? "Back";
					const label = back.querySelector("b");
					if (label) {
						label.textContent = "BACK";
					}
				}
				if (!doc.getElementById("landing-preview-style")) {
					const style = doc.createElement("style");
					style.id = "landing-preview-style";
					style.textContent = previewStyles;
					doc.head.append(style);
				}
			}
			updatePreview();
			doc.addEventListener("astro:after-swap", updatePreview);
			doc.addEventListener("astro:page-load", updatePreview);

			doc.addEventListener(
				"click",
				(event) => {
					const link = [...doc.querySelectorAll("a")].find((anchor) =>
						event.composedPath().includes(anchor),
					);
					if (link && new URL(link.href).pathname === `${getBasePath()}/`) {
						event.preventDefault();
						event.stopImmediatePropagation();
						close();
					}
				},
				true,
			);
			doc.addEventListener("keydown", (event) => {
				if (event.key === "Escape" && !doc.querySelector('[role="dialog"]')) {
					doc.querySelector<HTMLAnchorElement>(".leading-box")?.click();
				}
			});
		});
	}
	function syncFromHash(): void {
		if (busy) {
			return;
		}
		const category = [...categories].find(
			(item) => `#${item.dataset["category"]}` === location.hash,
		);
		if (active && active !== category) {
			void setExpanded(active, false);
		} else if (!active && category) {
			void setExpanded(category, true);
		}
	}
	window.addEventListener("popstate", syncFromHash);

	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape") {
			close();
		}
	});
	const playerBar = document.querySelector<HTMLElement>(".overview-miniplayer");
	if (playerBar) {
		playerBar.addEventListener("click", (event) => {
			const link = [...playerBar.querySelectorAll("a")].find((anchor) =>
				event.composedPath().includes(anchor),
			);
			if (!link || new URL(link.href).origin !== location.origin) {
				return;
			}
			const path = new URL(link.href).pathname.slice(getBasePath().length);
			const route = path.startsWith("/djs/")
				? "djs"
				: path.startsWith("/tags/")
					? "explore"
					: "shows";
			const category = [...categories].find(
				(item) => item.dataset["category"] === route,
			);
			const frame = category?.querySelector("iframe");
			if (category && frame) {
				event.preventDefault();
				frame.src = link.href;
				history.pushState(null, "", `#${route}`);
				syncFromHash();
			}
		});
		new ResizeObserver(() => {
			const height = `${playerBar.getBoundingClientRect().height}px`;
			document.documentElement.style.setProperty("--miniplayer-height", height);
			for (const category of categories) {
				category
					.querySelector("iframe")
					?.contentDocument?.documentElement.style.setProperty(
						"--miniplayer-height",
						height,
					);
			}
			sizePreviews();
		}).observe(playerBar);
	}
	window.addEventListener("resize", sizePreviews);
	sizePreviews();
	syncFromHash();
}
