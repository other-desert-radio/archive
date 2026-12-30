import assert from "node:assert/strict";
import test from "node:test";
import {
	type NavigationPage,
	NavigationStackStore,
} from "../src/stores/navigation-stack-store";

test("navigation stack handles empty reads and removes the current page", () => {
	const store = new NavigationStackStore();
	assert.deepEqual(store.stack, []);
	assert.equal(store.peek(), undefined);
	assert.equal(store.pop(), undefined);

	const page: NavigationPage = { name: "djs", pageTitle: "DJs", href: "/djs" };
	store.push(page);
	assert.equal(store.peek(), page);
	assert.equal(store.peek(), page);
	assert.equal(store.pop(), page);
	assert.deepEqual(store.stack, []);
});

test("revisiting a destination trims the trail and updates its title", () => {
	const store = new NavigationStackStore();
	const home: NavigationPage = { name: "shows", pageTitle: "Shows", href: "/" };
	const djs: NavigationPage = {
		name: "dj_page",
		pageTitle: "DJ",
		href: "/djs/1",
	};
	store.push(home);
	store.push(djs);
	store.push({ name: "show_page", pageTitle: "Show", href: "/shows/1" });
	assert.equal(store.stack.length, 3);

	const updated = { ...djs, pageTitle: "All DJs" };
	store.push(updated);
	assert.deepEqual(store.stack, [home, updated]);
	store.push(updated);
	assert.deepEqual(store.stack, [home, updated]);
});

test("different query strings identify distinct destinations", () => {
	const store = new NavigationStackStore();
	store.push({
		name: "playlist_page",
		pageTitle: "First",
		href: "/playlists/?id=first",
	});
	store.push({
		name: "playlist_page",
		pageTitle: "Second",
		href: "/playlists/?id=second",
	});
	assert.equal(store.stack.length, 2);
});

test("overview pages start a new trail regardless of their href", () => {
	for (const name of ["shows", "explore", "djs", "saved"] as const) {
		const store = new NavigationStackStore();
		store.push({ name: "dj_page", pageTitle: "DJ", href: "/djs/1" });
		store.push({ name: "show_page", pageTitle: "Show", href: "/shows/1" });
		const overview = {
			name,
			pageTitle: name,
			href: `/archive/${name}/?query=test`,
		};
		store.push(overview);
		assert.deepEqual(store.stack, [overview]);
	}
});
