import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { transpileModule } from "typescript";

test("Horizontal scrolling eases, reverses, pauses for interaction and cleans up", () => {
	let callback: (time: number) => void = () => {};
	let cancelled = false;
	let reduced = false;
	let focused = false;
	let hovered = false;
	const events = new EventTarget();
	const windowEvents = new EventTarget();
	const row = Object.assign(events, {
		scrollLeft: 0,
		scrollWidth: 200,
		clientWidth: 100,
		matches: (selector: string) => (selector === ":hover" ? hovered : focused),
	});
	const source = readFileSync("src/components/horizontal-scroll.ts", "utf8");
	const setup = runInNewContext(
		`${transpileModule(source.replaceAll("export function", "function"), { compilerOptions: {} }).outputText}\nsetupHorizontalScroll`,
		{
			AbortController,
			window: windowEvents,
			document: { hidden: false },
			matchMedia: (query: string) => ({
				get matches() {
					return query.includes("reduced-motion") ? reduced : true;
				},
			}),
			requestAnimationFrame: (next: (time: number) => void) => {
				callback = next;
				return 1;
			},
			cancelAnimationFrame: () => {
				cancelled = true;
			},
		},
	);
	const cleanup = setup(row);
	let time = 0;
	const tick = () => {
		time += 50;
		callback(time);
	};
	callback(0);
	tick();
	const firstStep = row.scrollLeft;
	assert.ok(
		firstStep > 0 && firstStep < 3,
		"gentle start below cruising speed",
	);
	tick();
	assert.ok(row.scrollLeft - firstStep > firstStep, "accelerates smoothly");
	for (let i = 0; i < 20; i++) {
		tick();
	}
	const beforePageTouchEnd = row.scrollLeft;
	windowEvents.dispatchEvent(new Event("touchend"));
	tick();
	assert.ok(
		row.scrollLeft > beforePageTouchEnd,
		"vertical page gestures outside the row do not pause auto-scroll",
	);

	hovered = true;
	const beforeHover = row.scrollLeft;
	tick();
	const stoppingStep = row.scrollLeft - beforeHover;
	assert.ok(stoppingStep > 0 && stoppingStep < 3, "hover eases to a stop");
	for (let i = 0; i < 40; i++) {
		tick();
	}
	const stopped = row.scrollLeft;
	tick();
	assert.equal(row.scrollLeft, stopped, "hover eventually stops completely");
	hovered = false;
	let reachedEnd = false;
	let reachedFront = false;
	for (let i = 0; i < 300; i++) {
		tick();
		assert.ok(row.scrollLeft >= 0 && row.scrollLeft <= 100);
		if (row.scrollLeft === 100) {
			reachedEnd = true;
		}
		if (reachedEnd && row.scrollLeft === 0) {
			reachedFront = true;
			break;
		}
	}
	assert.ok(reachedEnd && reachedFront, "reverses at both ends");
	tick();
	assert.ok(
		row.scrollLeft > 0 && row.scrollLeft < 3,
		"gentle restart after reversal",
	);
	for (const pause of ["reduced", "focus", "drag"]) {
		reduced = pause === "reduced";
		focused = pause === "focus";
		if (pause === "drag") {
			events.dispatchEvent(new Event("pointerdown"));
		}
		const before = row.scrollLeft;
		tick();
		assert.equal(row.scrollLeft, before, pause);
	}
	windowEvents.dispatchEvent(new Event("pointerup"));
	row.scrollWidth = 400;
	row.scrollLeft = 100;
	events.dispatchEvent(new Event("touchstart"));
	events.dispatchEvent(new Event("pointerdown"));
	tick();
	windowEvents.dispatchEvent(new Event("pointercancel"));
	row.scrollLeft = 150;
	for (let i = 0; i < 6; i++) {
		tick();
		assert.equal(row.scrollLeft, 150, "native pan stays paused while touching");
	}
	windowEvents.dispatchEvent(new Event("touchend"));
	for (const position of [170, 180, 185]) {
		row.scrollLeft = position;
		tick();
		assert.equal(row.scrollLeft, position, "momentum is not overwritten");
	}
	for (let i = 0; i < 3; i++) {
		tick();
		assert.equal(row.scrollLeft, 185, "waits for native scrolling to settle");
	}
	tick();
	assert.ok(
		row.scrollLeft > 185 && row.scrollLeft < 188,
		"resumes from native position",
	);
	row.scrollWidth = 100;
	const before = row.scrollLeft;
	tick();
	assert.equal(row.scrollLeft, before, "no overflow stays still");
	cleanup();
	assert.equal(cancelled, true);
});

test("sticky rows follow the revealed stack height, switch background at the anchor and clean up", () => {
	let intersect: (entries: { boundingClientRect: { top: number } }[]) => void =
		() => {};
	let height = 80;
	let offset = "";
	let stuck = false;
	let disconnected = 0;
	const anchor = {};
	const documentEvents = new EventTarget();
	const source = readFileSync("src/components/horizontal-scroll.ts", "utf8");
	const setup = runInNewContext(
		`${transpileModule(source.replaceAll("export function", "function"), { compilerOptions: {} }).outputText}\nsetupStickyRow`,
		{
			document: Object.assign(documentEvents, {
				documentElement: { style: { getPropertyValue: () => `${height}px` } },
			}),
			getComputedStyle: () => ({ paddingTop: "8px" }),
			IntersectionObserver: class {
				constructor(
					callback: typeof intersect,
					options: { rootMargin: string },
				) {
					intersect = callback;
					assert.equal(options.rootMargin, `-${height + 8}px 0px 0px 0px`);
				}
				observe(target: unknown) {
					assert.equal(target, anchor);
				}
				disconnect() {
					disconnected++;
				}
			},
		},
	);
	const cleanup = setup({
		previousElementSibling: anchor,
		style: {
			setProperty: (_name: string, value: string) => {
				offset = value;
			},
		},
		classList: {
			toggle: (_name: string, value: boolean) => {
				stuck = value;
			},
		},
	});
	assert.equal(offset, "88px", "sticky row includes the tint offset");
	intersect([{ boundingClientRect: { top: 79 } }]);
	assert.equal(stuck, true);
	intersect([{ boundingClientRect: { top: 100 } }]);
	assert.equal(stuck, false);
	height = 120;
	documentEvents.dispatchEvent(new Event("scroll-reveal:change"));
	assert.equal(offset, "128px");
	cleanup();
	assert.equal(disconnected, 2);
	height = 0;
	documentEvents.dispatchEvent(new Event("scroll-reveal:change"));
	assert.equal(offset, "128px", "cleanup removes the stack subscription");
});
