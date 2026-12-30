import assert from "node:assert/strict";
import test from "node:test";
import {
	type NavigationPage,
	NavigationStackStore,
} from "../src/stores/navigation-stack-store";

test("push removes the DJ suffix only from show titles and preserves spaces", () => {
	const store = new NavigationStackStore();
	store.push({ name: "dj_page", pageTitle: "Justin Paszul", href: "/djs/1" });
	const show: NavigationPage = {
		name: "show_page",
		pageTitle: "Evening - Session - Justin Paszul",
		href: "/shows/1",
	};
	store.push(show);
	assert.deepEqual(
		store.stack.map((page) => page.pageTitle),
		["Justin Paszul", "Evening - Session"],
	);
	assert.equal(show.pageTitle, "Evening - Session - Justin Paszul");
});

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

test("push and title updates normalize document titles", () => {
	const store = new NavigationStackStore();
	store.updateTitle("Empty | Other Desert Radio");
	store.push({
		name: "playlist_page",
		pageTitle: "Playlist | Other Desert Radio",
		href: "/playlists/?id=one",
		historyIndex: 0,
	});
	assert.equal(store.peek()?.pageTitle, "Playlist");
	store.updateTitle("Late Evening | Other Desert Radio");
	assert.equal(store.peek()?.pageTitle, "Late Evening");
	store.push({
		name: "show_page",
		pageTitle: "Show - Justin Paszul | Other Desert Radio",
		href: "/shows/1",
	});
	assert.equal(store.peek()?.pageTitle, "Show");
	store.updateTitle("Updated Show - Justin Paszul | Other Desert Radio");
	assert.equal(store.peek()?.pageTitle, "Updated Show");
	store.push({
		name: "playlist_page",
		pageTitle: "Playlist | Other Desert Radio",
		href: "/playlists/?id=one",
		historyIndex: 0,
	});
	assert.equal(store.peek()?.pageTitle, "Late Evening");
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

test("history traversal restores trails cleared by a later overview visit", () => {
	const store = new NavigationStackStore();
	const shows: NavigationPage = {
		name: "shows",
		pageTitle: "Shows",
		href: "/",
		historyIndex: 0,
	};
	const show: NavigationPage = {
		name: "show_page",
		pageTitle: "Show",
		href: "/shows/1",
		historyIndex: 1,
	};
	const archive: NavigationPage = { ...shows, historyIndex: 2 };
	store.push(shows);
	store.push(show);
	store.push(archive);
	assert.deepEqual(store.stack, [archive]);
	store.push(show);
	assert.deepEqual(store.stack, [shows, show]);
	store.push(shows);
	assert.deepEqual(store.stack, [shows]);
	store.push(archive);
	assert.deepEqual(store.stack, [archive]);
});

test("resolved and renamed titles survive history restoration", () => {
	const store = new NavigationStackStore();
	const playlist: NavigationPage = {
		name: "playlist_page",
		pageTitle: "Playlist",
		href: "/playlists/?id=one",
		historyIndex: 0,
	};
	store.push(playlist);
	const current = store.peek();
	assert.ok(current);
	current.pageTitle = "Evening";
	current.pageTitle = "Late Evening";
	store.push({
		name: "show_page",
		pageTitle: "Show",
		href: "/shows/1",
		historyIndex: 1,
	});
	assert.equal(store.stack.at(-2)?.pageTitle, "Late Evening");
	store.push({ ...playlist, pageTitle: "Playlist" });
	assert.equal(store.peek()?.pageTitle, "Late Evening");
});

test("a fresh visit replaces a forward trail even at the same URL and index", () => {
	const store = new NavigationStackStore();
	const shows: NavigationPage = {
		name: "shows",
		pageTitle: "Shows",
		href: "/",
		historyIndex: 0,
	};
	const show: NavigationPage = {
		name: "show_page",
		pageTitle: "Show",
		href: "/shows/1",
		historyIndex: 1,
	};
	store.push(shows);
	store.push(show);
	store.push({
		name: "dj_page",
		pageTitle: "DJ",
		href: "/djs/1",
		historyIndex: 2,
	});
	store.push(shows);
	store.push(show, false);
	store.push(
		{ name: "dj_page", pageTitle: "Other DJ", href: "/djs/2", historyIndex: 2 },
		false,
	);
	assert.deepEqual(
		store.stack.map((page) => page.href),
		["/", "/shows/1", "/djs/2"],
	);
});
