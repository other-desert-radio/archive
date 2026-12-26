import assert from "node:assert/strict";
import test from "node:test";
import { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SortControl from "../src/components/SortControl";

const options = [
	{ value: "newest", label: "Newest" },
	{ value: "az", label: "A–Z" },
] as const;

test("renders supplied options, selection, accessible label and decorative SVG", () => {
	const html = renderToStaticMarkup(
		<SortControl
			aria-label="Sort shows"
			value="az"
			options={options}
			onChange={() => {}}
		/>,
	);
	assert.match(html, /aria-label="Sort shows"/);
	assert.match(html, /autoComplete="off"/i);
	assert.match(html, /value="az" selected=""/);
	assert.match(html, /value="newest"/);
	assert.doesNotMatch(html, /value="relevance"|disabled=""/);
	assert.match(html, /src="[^"]*\/assets\/icons\/play.svg"/);
	assert.match(html, /width="16" height="16"/);
	assert.match(html, /alt="" aria-hidden="true"/);
});

test("disables the native select while its caller is loading", () => {
	const html = renderToStaticMarkup(
		<SortControl
			aria-label="Sort shows"
			value="newest"
			options={options}
			onChange={() => {}}
			disabled
		/>,
	);
	assert.match(html, /<select[^>]*disabled=""/);
});

test("reports only values included in the supplied options", () => {
	const selected: string[] = [];
	const control = SortControl({
		"aria-label": "Sort shows",
		value: "newest",
		options,
		onChange: (value) => selected.push(value),
	});
	assert.ok(isValidElement<{ children: ReactNode }>(control));
	const select = Children.toArray(control.props.children).find(
		(child) => isValidElement(child) && child.type === "select",
	);
	assert.ok(
		isValidElement<{
			onChange: (event: { currentTarget: { value: string } }) => void;
		}>(select),
	);
	select.props.onChange({ currentTarget: { value: "az" } });
	select.props.onChange({ currentTarget: { value: "unknown" } });
	assert.deepEqual(selected, ["az"]);
});
