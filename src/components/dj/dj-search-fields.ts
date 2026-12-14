import type { DJ, HydratedDJ, TagMap } from "../../patterns";
import type { SearchField } from "../search/matchSearch";

export type SearchableDJ = DJ & Pick<HydratedDJ, "showTitle" | "socials">;
export type DJShow = { title: string; djs: { id: number }[] };

export function djSearchFields(
	dj: SearchableDJ,
	tags: TagMap,
	showTitles: readonly string[],
	socialValues: readonly string[],
) {
	const fields: (
		| SearchField<"name" | "showTitle" | "socials">
		| (SearchField<"tagName"> & { tagId: number })
	)[] = [
		{ field: "name", text: dj.title },
		...showTitles.map((text) => ({ field: "showTitle" as const, text })),
		...socialValues.map((text) => ({ field: "socials" as const, text })),
	];
	if (dj.showTitle) {
		fields.push({ field: "showTitle", text: dj.showTitle });
	}
	for (const tagId of new Set(dj.tagIds)) {
		const tag = tags.get(tagId);
		if (tag) {
			fields.push({ field: "tagName", text: tag.title, tagId });
		}
	}
	return fields;
}
