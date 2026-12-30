import { swapFunctions } from "astro:transitions/client";

/**
 * Keeps the Mixcloud iframe attached during internal archive navigation.
 * iOS Safari versions without Element.moveBefore() cannot use Astro's
 * state-preserving moves for transition:persist. Astro's fallback DOM moves
 * reload the iframe, interrupting playback. Keep the body and player bar
 * in place and swap the navigation and surrounding page content instead.
 * Idle players and browsers supporting moveBefore() use Astro's default swap.
 */
document.addEventListener("astro:before-swap", (event) => {
	if (typeof document.documentElement.moveBefore === "function") {
		return;
	}

	const player = document.querySelector<HTMLElement>("[data-miniplayer-bar]");
	// Keep paused/loading widgets too: moving them would reset their document.
	if (!player?.querySelector("iframe")) {
		return;
	}

	const nextPlayer = event.newDocument.querySelector<HTMLElement>(
		"[data-miniplayer-bar]",
	);
	if (!nextPlayer) {
		return;
	}

	event.swap = () => {
		const nextDocument = event.newDocument;
		swapFunctions.deselectScripts(nextDocument);
		swapFunctions.swapRootAttributes(nextDocument);
		swapFunctions.swapHeadElements(nextDocument);
		const restoreFocus = swapFunctions.saveFocus();

		// Never detach the player or its iframe: Safari reloads moved iframes.
		for (const child of Array.from(document.body.childNodes)) {
			if (child !== player) {
				child.remove();
			}
		}
		let beforePlayer = true;
		for (const child of Array.from(nextDocument.body.childNodes)) {
			if (child === nextPlayer) {
				beforePlayer = false;
				continue;
			}
			document.body.insertBefore(child, beforePlayer ? player : null);
		}
		restoreFocus();
	};
});
