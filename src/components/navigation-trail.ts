type TrailEntry = { label: string; href: string };

function savedTrail(value: unknown): TrailEntry[] | undefined {
	if (
		Array.isArray(value) &&
		value.every(
			(entry) =>
				entry !== null &&
				typeof entry === "object" &&
				typeof entry.label === "string" &&
				typeof entry.href === "string" &&
				entry.href.startsWith(`${location.origin}/`),
		)
	) {
		return value;
	}
	return undefined;
}

export function setupNavigationTrail(): void {
	let trail: TrailEntry[] = [];

	function render(document: Document): void {
		const entries = document.querySelector("[data-navigation-entries]");
		if (!entries) {
			return;
		}
		entries.replaceChildren();
		for (const [index, entry] of trail.entries()) {
			const link = document.createElement("a");
			link.href = entry.href;
			link.textContent = entry.label;
			link.dataset["navigationEntry"] = String(index);
			link.setAttribute("aria-label", `View ${entry.label}`);
			if (index === trail.length - 1) {
				link.setAttribute("aria-current", "page");
			}
			entries.append(" / ", link);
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
			? (savedTrail(history.state?.odrNavigationTrail) ?? [
					{ label, href: location.href },
				])
			: [];
		render(document);
		save();
	});

	document.addEventListener("astro:before-swap", (event) => {
		const label = event.newDocument.querySelector<HTMLElement>(
			"[data-navigation-trail]",
		)?.dataset["navigationLabel"];
		const ancestor = event.sourceElement?.closest<HTMLElement>(
			"[data-navigation-entry]",
		);
		const index = Number(ancestor?.dataset["navigationEntry"]);
		if (!label) {
			trail = [];
		} else if (event.navigationType === "traverse") {
			trail = savedTrail(history.state?.odrNavigationTrail) ?? [
				{ label, href: event.to.href },
			];
		} else if (ancestor && trail[index]?.href === event.to.href) {
			trail = trail.slice(0, index + 1);
		} else if (event.to.href !== event.from.href) {
			trail = [
				...(event.navigationType === "replace" ? trail.slice(0, -1) : trail),
				{ label, href: event.to.href },
			];
		}
		render(event.newDocument);
	});

	// Astro creates the destination history entry after swapping the document.
	document.addEventListener("astro:after-swap", save);
}
