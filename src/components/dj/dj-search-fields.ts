import type { DJ, HydratedDJ, TagMap } from "../../patterns";
import { rankingFor, type SearchField } from "../search/matchSearch";

export type SearchableDJ = DJ & Pick<HydratedDJ, "showTitle">;
export type DJShow = { title: string; djs: { id: number }[] };

export function djSearchFields(
	dj: SearchableDJ,
	tags: TagMap,
	showTitles: readonly string[],
) {
	const fields: (
		| SearchField<"name" | "altName" | "showTitle">
		| (SearchField<"tagName"> & { tagId: number })
	)[] = [
		{ field: "name", text: dj.title },
		...showTitles.map((text) => ({ field: "showTitle" as const, text })),
	];
	if (dj.alt_title) {
		fields.push({ field: "altName", text: dj.alt_title });
	}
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

export const djRanking = rankingFor<
	ReturnType<typeof djSearchFields>[number]["field"]
>()(["name", "altName", "showTitle", "tagName"]);
