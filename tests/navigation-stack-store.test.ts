import assert from "node:assert/strict";
import test from "node:test";
import { NavigationStackStore } from "../src/stores/navigation-stack-store";

test("navigation stack handles empty reads and removes the current page", () => {
	const store = new NavigationStackStore();
	assert.deepEqual(store.stack, []);
	assert.equal(store.peek(), undefined);
	assert.equal(store.pop(), undefined);

	const page = { pageTitle: "DJs", href: "/djs" };
	store.push(page);
	assert.equal(store.peek(), page);
	assert.equal(store.peek(), page);
	assert.equal(store.pop(), page);
	assert.deepEqual(store.stack, []);
});

test("revisiting a destination trims the trail and updates its title", () => {
	const store = new NavigationStackStore();
	const home = { pageTitle: "Shows", href: "/" };
	const djs = { pageTitle: "DJs", href: "/djs" };
	store.push(home);
	store.push(djs);
	store.push({ pageTitle: "DJ", href: "/djs/1" });
	assert.equal(store.stack.length, 3);

	const updated = { ...djs, pageTitle: "All DJs" };
	store.push(updated);
	assert.deepEqual(store.stack, [home, updated]);
	store.push(updated);
	assert.deepEqual(store.stack, [home, updated]);
});

test("different query strings identify distinct destinations", () => {
	const store = new NavigationStackStore();
	store.push({ pageTitle: "First", href: "/playlists/?id=first" });
	store.push({ pageTitle: "Second", href: "/playlists/?id=second" });
	assert.equal(store.stack.length, 2);
});
