import { expect, test } from "bun:test";
import { metadataText } from "../src/utils/metadata-text";

test("metadata uses plain published text with decoded entities", () => {
	expect(metadataText("<p>A &amp; B</p><p>&#8212; next<br>line</p>")).toBe(
		"A & B — next line",
	);
	expect(metadataText(undefined)).toBe("");
	expect(metadataText("<script>hidden()</script><p>Visible</p>")).toBe(
		"Visible",
	);
});
