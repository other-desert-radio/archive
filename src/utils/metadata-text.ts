import { decodeHTML } from "entities";

export function metadataText(html: string | undefined): string {
	return decodeHTML(
		(html ?? "")
			.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "")
			.replace(/<[^>]*>/g, " "),
	)
		.replace(/\s+/g, " ")
		.trim();
}
