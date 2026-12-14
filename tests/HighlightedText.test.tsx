import assert from "node:assert/strict";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import HighlightedText from "../src/components/search/HighlightedText";
import { matchSearch } from "../src/components/search/matchSearch";
import TagContainer from "../src/components/TagContainer";

test("highlights each matching range and escapes original text", () => {
	const text = "<Jazz> and JAZZ";
	const result = matchSearch([text], "jazz", (value) => [
		{ field: "title", text: value },
	])[0];
	const html = renderToStaticMarkup(
		<HighlightedText text={text} ranges={result?.matches[0]?.ranges} />,
	);
	assert.match(
		html,
		/&lt;<mark[^>]*>Jazz<\/mark>&gt; and <mark[^>]*>JAZZ<\/mark>/,
	);
	assert.equal(
		renderToStaticMarkup(<HighlightedText text={text} />),
		"&lt;Jazz&gt; and JAZZ",
	);
});

test("tag matches keep their opacity while other tags dim", () => {
	const tags = new Map([
		[1, { id: 1, title: "Jazz", color: "#fff" }],
		[2, { id: 2, title: "Ambient", color: "#fff" }],
	]);
	const html = renderToStaticMarkup(
		<TagContainer
			tagIds={[1, 2]}
			tags={tags}
			size="normal"
			matchingTagIds={[1]}
		/>,
	);
	assert.match(html, /opacity:1">Jazz/);
	assert.match(html, /opacity:0.5">Ambient/);
	const cleared = renderToStaticMarkup(
		<TagContainer
			tagIds={[1, 2]}
			tags={tags}
			size="normal"
			matchingTagIds={[]}
		/>,
	);
	assert.doesNotMatch(cleared, /opacity:0.5/);
});
