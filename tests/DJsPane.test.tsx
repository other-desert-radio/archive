import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import DJsPane from "../src/components/dj/DJsPane";

const djs = [
	{
		id: 11,
		title: "DJ AKĀSHA",
		image_small: "images/djs/11.jpg",
		image_large: "images/djs/11_large.jpg",
		tagIds: [1],
	},
	{
		id: 16,
		title: "DJ Emocean",
		image_small: "images/djs/16.png",
		image_large: "images/djs/16_large.png",
		tagIds: [],
	},
];

const tags = new Map([[1, { id: 1, title: "Ambient", color: "#000000" }]]);

test("renders an empty message when no DJs are supplied", () => {
	const markup = renderToStaticMarkup(
		<DJsPane shows={[]} base="/archive/" djs={[]} tags={tags} />,
	);

	assert.match(markup, /<p>No DJs found\.<\/p>/);
	assert.match(markup, /type="search"/);
	assert.doesNotMatch(markup, /<article\b/);
});

test("search renders only matching DJ names", () => {
	const markup = renderToStaticMarkup(
		<DJsPane
			shows={[]}
			base="/archive/"
			djs={djs}
			tags={tags}
			initialQuery="  eMoCeAn  "
		/>,
	);

	assert.match(markup, /href="\/archive\/djs\/16"/);
	assert.doesNotMatch(markup, /href="\/archive\/djs\/11"/);
	assert.doesNotMatch(markup, /No DJs found/);
});

test("search includes matching tags", () => {
	const markup = renderToStaticMarkup(
		<DJsPane
			shows={[]}
			base="/archive/"
			djs={djs}
			tags={tags}
			initialQuery="Ambient"
		/>,
	);

	assert.match(markup, /href="\/archive\/djs\/11"/);
	assert.doesNotMatch(markup, /href="\/archive\/djs\/16"/);
});

test("renders base-aware links for supplied DJs", () => {
	const markup = renderToStaticMarkup(
		<DJsPane shows={[]} base="/archive/" djs={djs} tags={tags} />,
	);

	assert.match(markup, /href="\/archive\/djs\/11"/);
	assert.match(markup, /href="\/archive\/djs\/16"/);
	assert.match(markup, /src="\/archive\/images\/djs\/11.jpg"/);
	assert.match(
		markup,
		/<img[^>]+src="\/archive\/images\/djs\/16.png"[^>]+alt="DJ Emocean"/,
	);
	assert.match(markup, /<img[^>]+alt="DJ AKĀSHA"/);
	const images = (markup.match(/<img\b[^>]*>/g) ?? []).filter(
		(image) => !image.includes('alt=""'),
	);
	assert.equal(images.length, djs.length);
	for (const image of images) {
		assert.match(image, /loading="lazy"/);
		assert.match(image, /decoding="async"/);
	}
	assert.doesNotMatch(markup, /_large/);
	assert.doesNotMatch(markup, /\/archive\/\//);
	assert.match(markup, />DJ AKĀSHA</);
	assert.match(markup, />DJ Emocean</);
	assert.doesNotMatch(markup, />Ambient<|\/tags\//);
});

test("renders without errors when tags are missing", () => {
	const originalError = console.error;
	const errors: string[] = [];
	console.error = (message: string) => errors.push(message);

	try {
		const markup = renderToStaticMarkup(
			<DJsPane shows={[]} base="/archive/" djs={djs} tags={new Map()} />,
		);

		assert.doesNotMatch(markup, />Ambient</);
		assert.deepEqual(errors, []);
	} finally {
		console.error = originalError;
	}
});

test("renders the profile show name beneath the DJ title in italics", () => {
	const markup = renderToStaticMarkup(
		<DJsPane
			shows={[]}
			base=""
			djs={[
				{
					...{ id: 1, title: "Test DJ", tagIds: [] },
					showTitle: "Desert <Sounds>",
				},
			]}
			tags={tags}
		/>,
	);
	assert.match(markup, /<\/h2><p[^>]*><em>Desert &lt;Sounds&gt;<\/em><\/p>/);
	const withoutShow = renderToStaticMarkup(
		<DJsPane shows={[]} base="" djs={djs} tags={tags} />,
	);
	assert.doesNotMatch(withoutShow, /<em>/);
});

test("counts billed shows, including shared shows and zero counts, without tag counts", () => {
	const markup = renderToStaticMarkup(
		<DJsPane
			base=""
			tags={tags}
			djs={[
				{ id: 1, title: "First", tagIds: [1, 1, 2] },
				{ id: 2, title: "Second", tagIds: [1] },
				{ id: 3, title: "Third", tagIds: [] },
			]}
			shows={[
				{ title: "Shared", djs: [{ id: 1 }, { id: 2 }] },
				{ title: "Solo", djs: [{ id: 1 }] },
			]}
		/>,
	);
	assert.match(markup, />2 shows<\/p>/);
	assert.match(markup, />1 show<\/p>/);
	assert.match(markup, />0 shows<\/p>/);
	assert.doesNotMatch(markup, /\d+ tags?\b/);
});

test("DJs default to Most shows, count shared billing, and break count ties by title and ID", () => {
	const entries = [
		{ id: 1, title: "Alpha", tagIds: [] },
		{ id: 4, title: "Beta", tagIds: [] },
		{ id: 3, title: "Zulu", tagIds: [] },
		{ id: 2, title: "Beta", tagIds: [] },
	];
	const html = renderToStaticMarkup(
		<DJsPane
			base=""
			tags={tags}
			djs={entries}
			shows={[
				{ title: "Shared", djs: [{ id: 2 }, { id: 3 }, { id: 4 }] },
				{ title: "Solo", djs: [{ id: 3 }] },
			]}
		/>,
	);
	assert.match(html, /aria-label="Sort DJs"/);
	assert.match(html, /value="most" selected=""/);
	assert.doesNotMatch(html, /value="relevance"/);
	assert.deepEqual(
		Array.from(
			html.matchAll(/<h2\b[^>]*><a[^>]*href="([^"]+)"/g),
			(match) => match[1],
		),
		["/djs/3", "/djs/2", "/djs/4", "/djs/1"],
	);
	assert.deepEqual(
		entries.map(({ id }) => id),
		[1, 4, 3, 2],
	);
});

test("retained DJ queries default to Relevance, prioritizing names over show titles and tags", () => {
	const html = renderToStaticMarkup(
		<DJsPane
			base=""
			tags={tags}
			initialQuery="Ambient"
			djs={[
				{ id: 2, title: "Zulu", tagIds: [1] },
				{ id: 3, title: "Another", tagIds: [] },
				{ id: 1, title: "Ambient", tagIds: [] },
			]}
			shows={[
				{ title: "First", djs: [{ id: 2 }] },
				{ title: "Second", djs: [{ id: 2 }] },
				{ title: "Ambient episode", djs: [{ id: 3 }] },
			]}
		/>,
	);
	assert.match(html, /value="relevance" selected=""/);
	assert.deepEqual(
		Array.from(
			html.matchAll(/<h2\b[^>]*><a[^>]*href="([^"]+)"/g),
			(match) => match[1],
		),
		["/djs/1", "/djs/3", "/djs/2"],
	);
	assert.match(html, /<mark[^>]*>Ambient<\/mark>/);
});
