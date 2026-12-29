function savedTrail(value: unknown): string[] | undefined {
	if (
		Array.isArray(value) &&
		value.every((label) => typeof label === "string")
	) {
		return value;
	}
	return undefined;
}

export function setupNavigationTrail(): void {
	let trail: string[] = [];

	function render(document: Document): void {
		const title = document.querySelector("[data-navigation-trail]");
		if (title) {
			title.textContent = ["OTHER DESERT RADIO", "ARCHIVE", ...trail].join(
				" / ",
			);
		}
	}

	function save(): void {
		// Merge with Astro's index and scroll coordinates; the router owns those fields.
		history.replaceState({ ...history.state, odrNavigationTrail: trail }, "");
	}

	document.addEventListener("astro:page-load", () => {
		const label = document.querySelector<HTMLElement>("[data-navigation-trail]")
			?.dataset["navigationLabel"];
		trail = label
			? (savedTrail(history.state?.odrNavigationTrail) ?? [label])
			: [];
		render(document);
		save();
	});

	document.addEventListener("astro:before-swap", (event) => {
		const label = event.newDocument.querySelector<HTMLElement>(
			"[data-navigation-trail]",
		)?.dataset["navigationLabel"];
		if (!label) {
			trail = [];
		} else if (event.navigationType === "traverse") {
			trail = savedTrail(history.state?.odrNavigationTrail) ?? [label];
		} else if (event.to.href !== event.from.href) {
			trail = [
				...(event.navigationType === "replace" ? trail.slice(0, -1) : trail),
				label,
			];
		}
		render(event.newDocument);
	});

	// Astro creates the destination history entry after swapping the document.
	document.addEventListener("astro:after-swap", save);
}
