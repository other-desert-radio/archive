import type { Tag } from "../patterns";
import { getBasePath } from "./get-base-path";

/** Resolve only known catalog IDs, never an arbitrary return URL. */
export function getTagReturn(
	search: string,
	base: string,
	tags: readonly Pick<Tag, "id" | "title">[],
	specials: readonly Pick<Tag, "id" | "title">[] = [],
): { href: string; label: string } | undefined {
	const query = new URLSearchParams(search);
	const special = specials.find(
		(candidate) => String(candidate.id) === query.get("fromSpecial"),
	);
	if (special) {
		return {
			href: `${getBasePath(base)}/specials/${special.id}`,
			label: special.title.toUpperCase(),
		};
	}
	const id = query.get("fromTag");
	const tag = tags.find((candidate) => String(candidate.id) === id);
	if (!tag) {
		return undefined;
	}
	return {
		href: `${getBasePath(base)}/tags/${tag.id}`,
		label: tag.title.toUpperCase(),
	};
}
