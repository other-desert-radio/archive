import { getBasePath } from "./get-base-path";

type Visit = { href: string; title: string };
const trail: Visit[] = [];
let dispose: (() => void) | undefined;

function initialize() {
	dispose?.();
	const href = location.pathname + location.search;
	const existing = trail.findIndex((visit) => visit.href === href);
	if (existing >= 0) {
		trail.splice(existing);
	}
	const titles: Record<string, string> = {
		"": "Shows",
		explore: "Explore",
		djs: "DJs",
		history: "Saved",
	};
	const route = location.pathname.slice(`${getBasePath()}/`.length);
	const title =
		titles[route] ??
		document.querySelector("main h1")?.textContent?.trim() ??
		document.title.split(" | ")[0] ??
		"Archive";
	const menu = document.querySelector<HTMLElement>("[data-back-menu]");
	const hierarchy = menu?.querySelector<HTMLElement>("[data-back-hierarchy]");
	const back = menu?.querySelector<HTMLAnchorElement>(".leading-box");
	if (menu && hierarchy && back) {
		const seen = new Set([href]);
		hierarchy.replaceChildren();
		for (const visit of [...trail]
			.reverse()
			.concat({ href: `${getBasePath()}/`, title: "Shows" })) {
			if (seen.has(visit.href)) {
				continue;
			}
			seen.add(visit.href);
			const link = document.createElement("a");
			link.href = visit.href;
			link.textContent = visit.title;
			link.setAttribute("aria-label", `Return to ${visit.title}`);
			hierarchy.append(link);
		}
		function setOpen(open: boolean) {
			menu?.toggleAttribute("data-open", open);
			if (hierarchy) {
				hierarchy.inert = !open;
			}
		}
		function click(event: MouseEvent) {
			if (
				matchMedia("(hover: none)").matches &&
				!menu?.hasAttribute("data-open")
			) {
				event.preventDefault();
				setOpen(true);
			}
		}
		function enter() {
			if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
				setOpen(true);
			}
		}
		function leave() {
			if (!menu?.contains(document.activeElement)) {
				setOpen(false);
			}
		}
		function focus(event: FocusEvent) {
			if (
				!menu?.contains(
					event.relatedTarget instanceof Node ? event.relatedTarget : null,
				)
			) {
				setOpen(false);
			}
		}
		function outside(event: PointerEvent) {
			if (event.target instanceof Node && !menu?.contains(event.target)) {
				setOpen(false);
			}
		}
		function key(event: KeyboardEvent) {
			if (event.key === "Escape" && menu?.hasAttribute("data-open")) {
				back?.focus();
				setOpen(false);
			}
		}
		function focusIn() {
			if (back?.matches(":focus-visible")) {
				setOpen(true);
			}
		}
		back.addEventListener("click", click);
		menu.addEventListener("pointerenter", enter);
		menu.addEventListener("pointerleave", leave);
		back.addEventListener("focus", focusIn);
		menu.addEventListener("focusout", focus);
		document.addEventListener("pointerdown", outside);
		document.addEventListener("keydown", key);
		dispose = () => {
			back.removeEventListener("click", click);
			menu.removeEventListener("pointerenter", enter);
			menu.removeEventListener("pointerleave", leave);
			back.removeEventListener("focus", focusIn);
			menu.removeEventListener("focusout", focus);
			document.removeEventListener("pointerdown", outside);
			document.removeEventListener("keydown", key);
		};
	}
	trail.push({ href, title });
}
// Let the contextual tag-return handler publish its destination first.
document.addEventListener("astro:page-load", () => queueMicrotask(initialize));
