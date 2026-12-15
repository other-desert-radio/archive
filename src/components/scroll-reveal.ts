/** Accumulate movement in one direction so trackpad jitter cannot toggle the bar. */
export function scrollDirectionDistance(
	distance: number,
	delta: number,
): number {
	return Math.sign(distance) === Math.sign(delta) ? distance + delta : delta;
}

export function setupScrollRevealBehavior(): void {
	let dispose: (() => void) | undefined;
	function initialize() {
		dispose?.();
		const root = document.documentElement;
		root.style.removeProperty("--revealed-header-height");
		root.style.removeProperty("--search-mask-height");
		const header = document.querySelector<HTMLElement>("[data-scroll-reveal]");
		const strip = header?.querySelector<HTMLElement>(
			"[data-scroll-reveal-strip]",
		);
		if (!header || !strip) {
			return;
		}
		function scrollPosition() {
			// Ignore mobile rubber-band movement beyond either end of the document.
			return Math.min(
				Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
				Math.max(0, window.scrollY),
			);
		}
		let lastY = scrollPosition();
		let distance = 0;
		let revealed = false;
		let frame = 0;
		let threshold = 0;
		const update = () => {
			frame = 0;
			const y = scrollPosition();
			const delta = y - lastY;
			if (delta) {
				distance = scrollDirectionDistance(distance, delta);
			}
			lastY = y;
			const search = document.querySelector<HTMLElement>(
				"[data-archive-search]",
			);
			const anchor = document.querySelector<HTMLElement>(
				"[data-search-anchor]",
			);
			const searchThreshold = anchor
				? anchor.getBoundingClientRect().top + y
				: undefined;
			if (
				header.hasAttribute("data-category-tabs") &&
				window.matchMedia("(min-width: 1023px)").matches
			) {
				for (const attribute of [
					"data-floating",
					"data-revealed",
					"data-animated",
					"data-docking",
				]) {
					header.removeAttribute(attribute);
				}
				strip.inert = false;
				root.style.setProperty("--revealed-header-height", "0px");
				root.style.setProperty("--search-mask-height", "0px");
				search?.style.setProperty("--search-reveal-offset", "0px");
				search?.toggleAttribute(
					"data-stuck",
					searchThreshold !== undefined &&
						y >
							searchThreshold -
								(search ? Number.parseFloat(getComputedStyle(search).top) : 0) +
								1,
				);
				return;
			}
			const focused =
				strip.contains(document.activeElement) ||
				(window.matchMedia("(max-width: 600px)").matches &&
					!!search?.contains(document.activeElement));
			const returning =
				y < threshold &&
				header.hasAttribute("data-floating") &&
				(revealed || focused);
			const floating =
				y >= threshold || (returning && y > threshold - strip.offsetHeight);
			// Hand the revealed strip back to flow when its natural top reaches the viewport.
			header.toggleAttribute("data-docking", y < threshold);
			search?.toggleAttribute(
				"data-stuck",
				(floating && (revealed || focused)) ||
					(searchThreshold !== undefined && y > searchThreshold + 1),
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
			header.toggleAttribute(
				"data-animated",
				floating &&
					(header.hasAttribute("data-animated") || revealed || focused),
			);
			header.toggleAttribute("data-floating", floating);
			header.toggleAttribute("data-revealed", revealed || focused);
			strip.inert = floating && !revealed && !focused;
			root.style.setProperty(
				"--revealed-header-height",
				floating && (revealed || focused) ? `${strip.offsetHeight}px` : "0px",
			);
			search?.style.setProperty(
				"--search-reveal-offset",
				floating && (revealed || focused)
					? `${Math.max(0, strip.offsetHeight - Math.max(0, (searchThreshold ?? threshold) - y))}px`
					: "0px",
			);
		};
		function schedule() {
			if (!frame) {
				frame = requestAnimationFrame(update);
			}
		}
		function revealFromSearch(event: PointerEvent) {
			if (
				revealed ||
				event.pointerType !== "mouse" ||
				!window.matchMedia("(hover: hover) and (pointer: fine)").matches ||
				!header?.hasAttribute("data-floating")
			) {
				return;
			}
			const bounds = document
				.querySelector<HTMLElement>("[data-archive-search]")
				?.getBoundingClientRect();
			const proximity = 24;
			if (
				bounds &&
				event.clientX >= bounds.left - proximity &&
				event.clientX <= bounds.right + proximity &&
				event.clientY >= bounds.top - proximity &&
				event.clientY <= bounds.bottom + proximity
			) {
				revealed = true;
				distance = 0;
				schedule();
			}
		}
		function revealFromMobileSearch(event: MouseEvent) {
			if (
				window.matchMedia("(max-width: 600px)").matches &&
				header?.hasAttribute("data-floating") &&
				event.target instanceof HTMLInputElement &&
				event.target.closest("[data-archive-search]")
			) {
				revealed = true;
				distance = 0;
				schedule();
			}
		}
		const observer = new ResizeObserver(() => {
			header.style.setProperty("--reveal-height", `${strip.offsetHeight}px`);
			threshold =
				header.getBoundingClientRect().top +
				window.scrollY +
				strip.offsetHeight;
			schedule();
		});
		observer.observe(strip);
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("pageshow", schedule);
		document.addEventListener("focusin", schedule);
		document.addEventListener("focusout", schedule);
		document.addEventListener("pointermove", revealFromSearch);
		document.addEventListener("click", revealFromMobileSearch);
		dispose = () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("pageshow", schedule);
			document.removeEventListener("focusin", schedule);
			document.removeEventListener("focusout", schedule);
			document.removeEventListener("pointermove", revealFromSearch);
			document.removeEventListener("click", revealFromMobileSearch);
		};
	}
	initialize();
	document.addEventListener("astro:page-load", initialize);
	document.addEventListener("astro:before-swap", () => dispose?.());
}
