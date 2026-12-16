import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import DJCard from "../src/components/dj/DJCard";
import { djSearchFields } from "../src/components/dj/dj-search-fields";
import HiddenMatches from "../src/components/search/HiddenMatches";
import { matchSearch } from "../src/components/search/matchSearch";
import ShowCard from "../src/components/shows/ShowCard";
import { showSearchFields } from "../src/components/shows/utils/show-search-fields";
import fixture from "./res/shows.json";

test("description excerpts keep context around the first match and rebase highlights", () => {
	const text =
		"A long introduction that is omitted from the excerpt. Alongside trusted pop voices (Charli XCX, Madonna). This is a gathering of the real ones, the people worth protecting.";
	const match = matchSearch([text], "charli", (value) => [
		{ field: "description", text: value },
	])[0]?.matches[0];
	const html = renderToStaticMarkup(
		<HiddenMatches entries={[{ label: "Description", match }]} />,
	);
	assert.match(
		html,
		/<strong>Description<\/strong><br\/>\.\.\..*pop voices \(<mark[^>]*>Charli<\/mark> XCX, Madonna\)\. This.*\.\.\./,
	);
	assert.doesNotMatch(html, /long introduction|worth protecting/);
});

test("shows surface the first track entry once and preserve matching description text safely", () => {
	const fixtureShow = fixture.data[0];
	assert.ok(fixtureShow);
	const show = { ...fixtureShow, tagIds: [] };
	const details = {
		id: show.id,
		tracklist: [
			{ artist: "Pearl", song: "First Song" },
			{ artist: "Other Artist", song: "Pearl Second" },
		],
	};
	const matches = matchSearch([show], "pearl", (item) =>
		showSearchFields(item, new Map(), details, "A <Pearl> broadcast"),
	)[0]?.matches;
	const html = renderToStaticMarkup(
		<ShowCard
			show={show}
			tags={new Map()}
			playlistSaves={[]}
			matches={matches}
		/>,
	);
	assert.equal((html.match(/Tracklist/g) ?? []).length, 1);
	assert.match(
		html,
		/<strong>Tracklist<\/strong><br\/><mark[^>]*>Pearl<\/mark> — First Song/,
	);
	assert.doesNotMatch(html, /Pearl Second/);
	assert.match(
		html,
		/<strong>Description<\/strong><br\/>A &lt;<mark[^>]*>Pearl<\/mark>&gt; broadcast/,
	);
	assert.match(
		html,
		/<\/article><div[^>]*data-hidden-matches.*<\/div><\/div>$/s,
	);
	const cleared = renderToStaticMarkup(
		<ShowCard show={show} tags={new Map()} playlistSaves={[]} />,
	);
	assert.doesNotMatch(cleared, /data-hidden-matches/);
});

test("DJ cards hide tag chips and surface matching tags in search", () => {
	const dj = {
		id: 1,
		title: "Test DJ",
		tagIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
	};
	const tags = new Map(
		dj.tagIds.map((id) => [
			id,
			{ id, title: id >= 9 ? `Pearl ${id}` : `Tag ${id}`, color: "#fff" },
		]),
	);
	const matches = matchSearch([dj], "pearl", (item) =>
		djSearchFields(item, tags, ["Pearl Radio", "Pearl Episode"]),
	)[0]?.matches;
	const html = renderToStaticMarkup(
		<DJCard tags={tags} showCount={0} base="" dj={dj} matches={matches} />,
	);
	assert.match(
		html,
		/<strong>Show Title<\/strong><br\/><mark[^>]*>Pearl<\/mark> Radio/,
	);
	assert.match(html, /class="tag tag-large"[^>]*>Pearl 9<\/a>/);
	assert.match(html, /class="tag tag-large"[^>]*>Pearl 10<\/a>/);
	assert.match(html, /<strong>Tags<\/strong>/);
	assert.doesNotMatch(html, /Pearl Episode|pearl.example/);
	const visibleTagMatches = matchSearch([dj], "Tag 1", (item) =>
		djSearchFields(item, tags, []),
	)[0]?.matches;
	const visible = renderToStaticMarkup(
		<DJCard
			tags={tags}
			showCount={0}
			base=""
			dj={dj}
			matches={visibleTagMatches}
		/>,
	);
	assert.match(visible, /class="tag tag-large"[^>]*>Tag 1<\/a>/);
	assert.match(visible, /<strong>Tags<\/strong>/);
	const idle = renderToStaticMarkup(
		<DJCard tags={tags} showCount={0} base="" dj={dj} />,
	);
	assert.doesNotMatch(
		idle,
		/Tag 1|<strong>Tags|data-hidden-matches|\/tags\/|10 tags/,
	);
});

test("DJ alternate names can match alone or alongside primary names on both listings", () => {
	const fixtureShow = fixture.data[0];
	assert.ok(fixtureShow);
	const dj = { id: 1, title: "Pearl Radio", alt_title: "DJ Pearl", tagIds: [] };
	const show = {
		...fixtureShow,
		tagIds: [],
		djs: [{ id: dj.id, title: dj.title }],
	};
	const tags = new Map();
	const altTitles = new Map([[dj.id, dj.alt_title]]);

	for (const query of ["pearl", "dj pe"]) {
		const [djResult] = matchSearch([dj], query, (item) =>
			djSearchFields(item, tags, []),
		);
		const [showResult] = matchSearch([show], query, (item) =>
			showSearchFields(item, tags, undefined, undefined, altTitles),
		);
		assert.ok(djResult);
		assert.ok(showResult);
		const djHtml = renderToStaticMarkup(
			<DJCard
				tags={tags}
				showCount={1}
				base=""
				dj={dj}
				matches={djResult.matches}
			/>,
		);
		const showHtml = renderToStaticMarkup(
			<ShowCard
				show={show}
				tags={tags}
				playlistSaves={[]}
				matches={showResult.matches}
			/>,
		);
		assert.match(djHtml, /<strong>Alternative Name<\/strong><br\/>/);
		assert.match(showHtml, /<strong>DJ Alt Name<\/strong><br\/>/);
		if (query === "pearl") {
			assert.match(djHtml, /<mark[^>]*>Pearl<\/mark> Radio/);
			assert.match(showHtml, /<mark[^>]*>Pearl<\/mark> Radio/);
		}
	}
});
