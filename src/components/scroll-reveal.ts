type HeaderState = {
	header: HTMLElement;
	strip: HTMLElement;
	floating: boolean;
	height: number;
};

function updateHeaders(
	layout: { state: HeaderState; top: number; height: number }[],
	y: number,
	revealed: boolean,
	focused: boolean,
) {
	const visible = revealed || focused;
	let revealedHeight = 0;
	let totalFloatingHeight = 0;
	let docking = false;
	let floating = false;
	for (const { state, top, height } of layout) {
		const { header, strip } = state;
		const threshold = top + height - revealedHeight;
		const keepFloatingUntilDocked =
			state.floating && visible && y > top - revealedHeight;
		const isFloating = y >= threshold || keepFloatingUntilDocked;
		const isDocking = y < threshold;
		const isRevealed = isFloating && visible;
		header.style.setProperty("--reveal-height", `${height}px`);
		header.style.setProperty(
			"--reveal-offset",
			`${isFloating ? totalFloatingHeight : 0}px`,
		);
		if (isFloating) {
			totalFloatingHeight += height;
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
			revealedHeight += height;
		}
		state.floating = isFloating;
		state.height = height;
		floating ||= isFloating;
		docking ||= isDocking;
	}
	// Keep every strip on the same trajectory, including while hidden.
	for (const {
		state: { header },
	} of layout) {
		header.style.setProperty("--reveal-travel", `${totalFloatingHeight}px`);
	}
	return { revealedHeight, floating, docking };
}

function updateFollowers(
	layout: { element: HTMLElement; top: number; height: number }[],
	y: number,
	revealedHeight: number,
	docking: boolean,
) {
	let followerHeight = 0;
	for (const { element, top, height } of layout) {
		const follows = element.hasAttribute("data-scroll-reveal-follow");
		const stuck = follows
			? revealedHeight > 0 || y > top + 1
			: y + revealedHeight > top + 1;
		if (follows) {
			element.toggleAttribute("data-stuck", stuck);
			element.toggleAttribute("data-revealed", revealedHeight > 0);
			element.toggleAttribute("data-docking", docking);
			element.style.setProperty(
				"--reveal-follow-offset",
				`${Math.max(0, revealedHeight - Math.max(0, top - y))}px`,
			);
		}
		if (stuck) {
			followerHeight += height;
		}
	}
	return followerHeight;
}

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
		const detailHeaders = Array.from(
			document.querySelectorAll<HTMLElement>("[data-detail-strip-header]"),
		).flatMap((header) => {
			const compact = header.querySelector<HTMLElement>(
				"[data-detail-strip-compact]",
			);
			return compact ? [{ header, compact }] : [];
		});
		if (!entries.length && !detailHeaders.length) {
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
		let searchCollapsed = false;
		let frame = 0;
		const update = () => {
			frame = 0;
			const y = scrollPosition();
			const topOffset = Number.parseFloat(
				getComputedStyle(document.body).paddingTop,
			);
			const delta = y - lastY;
			const layout = entries.map((entry) => ({
				state: entry,
				top:
					entry.header.getBoundingClientRect().top + window.scrollY - topOffset,
				height: entry.strip.offsetHeight,
			}));
			const resized = layout.some(
				({ state, height }) => state.height !== height,
			);
			if (delta && !resized && !searchCollapsed) {
				distance = scrollDirectionDistance(distance, delta);
			}
			lastY = y;
			if (searchCollapsed || distance >= 8) {
				revealed = false;
			} else if (
				distance <= -8 &&
				layout.every(({ top, height }) => y >= top + height)
			) {
				revealed = true;
			}
			const focused =
				entries.some(({ strip }) => strip.contains(document.activeElement)) ||
				(window.matchMedia("(any-pointer: coarse)").matches &&
					followers.some(({ element }) =>
						element.contains(document.activeElement),
					));
			const followerLayout = followers.map((entry) => ({
				...entry,
				top:
					entry.anchor.getBoundingClientRect().top + window.scrollY - topOffset,
				height: entry.element.offsetHeight,
			}));
			let { revealedHeight, floating, docking } = updateHeaders(
				layout,
				y,
				revealed,
				focused,
			);
			if (!floating) {
				revealed = false;
			}
			for (const { header, compact } of detailHeaders) {
				// Use the expanded artwork edge, independent of the sticky row offset.
				const boundary =
					header.querySelector<HTMLElement>("[data-detail-strip-boundary]") ??
					header;
				const bottom =
					boundary.getBoundingClientRect().bottom + window.scrollY - topOffset;
				const collapsed = y + revealedHeight >= bottom;
				header.toggleAttribute("data-collapsed", collapsed);
				compact.style.setProperty(
					"--detail-strip-offset",
					`${revealedHeight}px`,
				);
				if (collapsed) {
					revealedHeight += compact.offsetHeight;
				}
			}
			const followerHeight = updateFollowers(
				followerLayout,
				y,
				revealedHeight,
				docking,
			);
			if (
				root.style.getPropertyValue("--scroll-reveal-height") !==
				`${revealedHeight}px`
			) {
				root.style.setProperty("--scroll-reveal-height", `${revealedHeight}px`);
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
				window.matchMedia("(any-pointer: coarse)").matches &&
				entries.some(({ floating }) => floating) &&
				target instanceof HTMLInputElement &&
				followers.some(
					({ element }) =>
						element.hasAttribute("data-scroll-reveal-follow") &&
						element.contains(target),
				)
			) {
				searchCollapsed = false;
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
		for (const { header, compact } of detailHeaders) {
			observer.observe(header);
			observer.observe(compact);
		}
		for (const { element } of followers) {
			observer.observe(element);
		}
		const controller = new AbortController();
		const { signal } = controller;
		window.addEventListener("scroll", schedule, { passive: true, signal });
		window.addEventListener("resize", schedule, { signal });
		window.addEventListener("pageshow", schedule, { signal });
		let touchY = 0;
		window.addEventListener(
			"touchstart",
			(event) => {
				touchY = event.touches[0]?.clientY ?? 0;
				searchCollapsed = false;
				lastY = scrollPosition();
				distance = 0;
			},
			{ passive: true, signal },
		);
		window.addEventListener(
			"touchmove",
			(event) => {
				const target = document.activeElement;
				if (
					Math.abs((event.touches[0]?.clientY ?? touchY) - touchY) >= 8 &&
					window.matchMedia("(any-pointer: coarse)").matches &&
					target instanceof HTMLInputElement &&
					followers.some(({ element }) => element.contains(target)) &&
					!followers.some(({ element }) =>
						element.contains(event.target as Node),
					)
				) {
					// Keyboard dismissal can scroll in either direction until the next gesture.
					searchCollapsed = true;
					target.blur();
					revealed = false;
					distance = 8;
					schedule();
				}
			},
			{ passive: true, signal },
		);
		document.addEventListener("focusin", schedule, { signal });
		document.addEventListener("focusout", schedule, { signal });
		document.addEventListener("click", revealFromMobileInput, { signal });
		schedule();
		dispose = () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
			controller.abort();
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
			for (const { header, compact } of detailHeaders) {
				header.removeAttribute("data-collapsed");
				compact.style.removeProperty("--detail-strip-offset");
			}
			root.style.removeProperty("--scroll-reveal-height");
			root.style.removeProperty("--scroll-reveal-follow-height");
		};
	}
	initialize();
	document.addEventListener("astro:page-load", initialize);
	document.addEventListener("astro:before-swap", () => dispose?.());
}
