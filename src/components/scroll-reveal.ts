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
		const entries = Array.from(
			document.querySelectorAll<HTMLElement>("[data-scroll-reveal]"),
		).flatMap((header) => {
			const strip = header.querySelector<HTMLElement>(
				":scope > [data-scroll-reveal-strip]",
			);
			return strip
				? [{ header, strip, floating: false, height: strip.offsetHeight }]
				: [];
		});
		if (!entries.length) {
			return;
		}
		const followers = Array.from(
			document.querySelectorAll<HTMLElement>(
				"[data-scroll-reveal-follow], [data-scroll-reveal-mask-follow]",
			),
		).flatMap((element) => {
			const anchor = element.previousElementSibling;
			return anchor instanceof HTMLElement &&
				anchor.matches("[data-scroll-reveal-anchor]")
				? [{ element, anchor }]
				: [];
		});
		function scrollPosition() {
			// Ignore mobile rubber-band movement beyond either end of the document.
			return Math.min(
				Math.max(0, root.scrollHeight - window.innerHeight),
				Math.max(0, window.scrollY),
			);
		}
		let lastY = scrollPosition();
		let distance = 0;
		let revealed = false;
		let frame = 0;
		const update = () => {
			frame = 0;
			const y = scrollPosition();
			const delta = y - lastY;
			const layout = entries.map((entry) => ({
				state: entry,
				top: entry.header.getBoundingClientRect().top + y,
				height: entry.strip.offsetHeight,
			}));
			const resized = layout.some(
				({ state, height }) => state.height !== height,
			);
			if (delta && !resized) {
				distance = scrollDirectionDistance(distance, delta);
			}
			lastY = y;
			if (distance >= 8) {
				revealed = false;
			} else if (distance <= -8) {
				revealed = true;
			}
			const focused =
				entries.some(({ strip }) => strip.contains(document.activeElement)) ||
				(window.matchMedia("(max-width: 600px)").matches &&
					followers.some(
						({ element }) =>
							element.hasAttribute("data-scroll-reveal-follow") &&
							element.contains(document.activeElement),
					));
			const visible = revealed || focused;
			const followerLayout = followers.map((entry) => ({
				...entry,
				top: entry.anchor.getBoundingClientRect().top + y,
				height: entry.element.offsetHeight,
			}));
			let stackHeight = 0;
			let floatingHeight = 0;
			let docking = false;
			let floating = false;
			for (const { state, top, height } of layout) {
				const { header, strip } = state;
				const threshold = top + height - stackHeight;
				const returning = state.floating && visible && y > top - stackHeight;
				const isFloating = y >= threshold || returning;
				const isDocking = y < threshold;
				const isRevealed = isFloating && visible;
				header.style.setProperty("--reveal-height", `${height}px`);
				header.style.setProperty(
					"--reveal-offset",
					`${isFloating ? floatingHeight : 0}px`,
				);
				if (isFloating) {
					floatingHeight += height;
				}
				header.toggleAttribute("data-docking", isDocking);
				header.toggleAttribute(
					"data-animated",
					isFloating && (header.hasAttribute("data-animated") || visible),
				);
				header.toggleAttribute("data-floating", isFloating);
				header.toggleAttribute("data-revealed", isRevealed || focused);
				strip.inert = isFloating && !visible;
				if (isRevealed) {
					stackHeight += height;
				}
				state.floating = isFloating;
				state.height = height;
				floating ||= isFloating;
				docking ||= isDocking;
			}
			// Keep every strip on the same trajectory, including while hidden.
			for (const { header } of entries) {
				header.style.setProperty("--reveal-travel", `${floatingHeight}px`);
			}
			if (!floating) {
				revealed = false;
			}
			let followerHeight = 0;
			for (const { element, top, height } of followerLayout) {
				const follows = element.hasAttribute("data-scroll-reveal-follow");
				const stuck = follows
					? stackHeight > 0 || y > top + 1
					: y + stackHeight > top + 1;
				if (follows) {
					element.toggleAttribute("data-stuck", stuck);
					element.toggleAttribute("data-revealed", stackHeight > 0);
					element.toggleAttribute("data-docking", docking);
					element.style.setProperty(
						"--reveal-follow-offset",
						`${Math.max(0, stackHeight - Math.max(0, top - y))}px`,
					);
				}
				if (stuck) {
					followerHeight += height;
				}
			}
			if (
				root.style.getPropertyValue("--scroll-reveal-height") !==
				`${stackHeight}px`
			) {
				root.style.setProperty("--scroll-reveal-height", `${stackHeight}px`);
				document.dispatchEvent(new Event("scroll-reveal:change"));
			}
			root.style.setProperty(
				"--scroll-reveal-follow-height",
				`${followerHeight}px`,
			);
		};
		function schedule() {
			if (!frame) {
				frame = requestAnimationFrame(update);
			}
		}
		function revealFromMobileInput(event: MouseEvent) {
			const target = event.target;
			if (
				window.matchMedia("(max-width: 600px)").matches &&
				entries.some(({ floating }) => floating) &&
				target instanceof HTMLInputElement &&
				followers.some(
					({ element }) =>
						element.hasAttribute("data-scroll-reveal-follow") &&
						element.contains(target),
				)
			) {
				revealed = true;
				distance = 0;
				schedule();
			}
		}
		const observer = new ResizeObserver(() => {
			// Resizing placeholders can move scrollY through browser scroll anchoring.
			lastY = scrollPosition();
			schedule();
		});
		for (const { header, strip } of entries) {
			observer.observe(header);
			observer.observe(strip);
		}
		for (const { element } of followers) {
			observer.observe(element);
		}
		window.addEventListener("scroll", schedule, { passive: true });
		window.addEventListener("resize", schedule);
		window.addEventListener("pageshow", schedule);
		document.addEventListener("focusin", schedule);
		document.addEventListener("focusout", schedule);
		document.addEventListener("click", revealFromMobileInput);
		schedule();
		dispose = () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", schedule);
			window.removeEventListener("resize", schedule);
			window.removeEventListener("pageshow", schedule);
			document.removeEventListener("focusin", schedule);
			document.removeEventListener("focusout", schedule);
			document.removeEventListener("click", revealFromMobileInput);
			for (const { header, strip } of entries) {
				for (const name of [
					"data-floating",
					"data-revealed",
					"data-docking",
					"data-animated",
				]) {
					header.removeAttribute(name);
				}
				header.style.removeProperty("--reveal-height");
				header.style.removeProperty("--reveal-offset");
				header.style.removeProperty("--reveal-travel");
				strip.inert = false;
			}
			for (const { element } of followers) {
				for (const name of ["data-stuck", "data-revealed", "data-docking"]) {
					element.removeAttribute(name);
				}
				element.style.removeProperty("--reveal-follow-offset");
			}
			root.style.removeProperty("--scroll-reveal-height");
			root.style.removeProperty("--scroll-reveal-follow-height");
		};
	}
	initialize();
	document.addEventListener("astro:page-load", initialize);
	document.addEventListener("astro:before-swap", () => dispose?.());
}
