/** Accumulate movement in one direction so trackpad jitter cannot toggle the bar. */
export function scrollDirectionDistance(
	distance: number,
	delta: number,
): number {
	return Math.sign(distance) === Math.sign(delta) ? distance + delta : delta;
}

export function setupCategoryTabsScrollBehavior(): void {
	let dispose: (() => void) | undefined;
	function initialize() {
		dispose?.();
		const root = document.documentElement;
		root.style.removeProperty("--revealed-tabs-height");
		root.style.removeProperty("--search-mask-height");
		const tabs = document.querySelector<HTMLElement>("[data-category-tabs]");
		const strip = tabs?.querySelector<HTMLElement>(".tabs-strip");
		if (!tabs || !strip) {
			return;
		}
		let lastY = Math.max(0, window.scrollY);
		let distance = 0;
		let revealed = false;
		let frame = 0;
		let threshold = 0;
		const update = () => {
			frame = 0;
			const y = Math.max(0, window.scrollY);
			const delta = y - lastY;
			if (delta) {
				distance = scrollDirectionDistance(distance, delta);
			}
			lastY = y;
			const floating = y >= threshold;
			const search = document.querySelector<HTMLElement>(
				"[data-archive-search]",
			);
			const anchor = document.querySelector<HTMLElement>(
				"[data-search-anchor]",
			);
			const searchThreshold = anchor
				? anchor.getBoundingClientRect().top + y
				: undefined;
			search?.toggleAttribute(
				"data-stuck",
				searchThreshold !== undefined && y > searchThreshold + 1,
			);

			root.style.setProperty(
				"--search-mask-height",
				`${search?.hasAttribute("data-stuck") ? search.offsetHeight : 0}px`,
			);
			if (!floating || distance >= 8) {
				revealed = false;
			} else if (distance <= -8) {
				revealed = true;
			}
			const focused = strip.contains(document.activeElement);
			tabs.toggleAttribute(
				"data-animated",
				floating && (tabs.hasAttribute("data-animated") || revealed || focused),
			);
			tabs.toggleAttribute("data-floating", floating);
			tabs.toggleAttribute("data-revealed", revealed || focused);
			strip.inert = floating && !revealed && !focused;
			root.style.setProperty(
				"--revealed-tabs-height",
				floating && (revealed || focused) ? `${strip.offsetHeight}px` : "0px",
			);
		};
		function schedule() {
			if (!frame) {
				frame = requestAnimationFrame(update);
			}
		}
		const observer = new ResizeObserver(() => {
			tabs.style.setProperty("--tabs-height", `${strip.offsetHeight}px`);
			threshold =
				tabs.getBoundingClientRect().top + window.scrollY + strip.offsetHeight;
			schedule();
		});
		observer.observe(strip);
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("pageshow", schedule);
		strip.addEventListener("focusout", schedule);
		dispose = () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("pageshow", schedule);
			strip.removeEventListener("focusout", schedule);
		};
	}
	initialize();
	document.addEventListener("astro:page-load", initialize);
	document.addEventListener("astro:before-swap", () => dispose?.());
}
