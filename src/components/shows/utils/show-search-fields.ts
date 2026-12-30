import type { Show, ShowDetail, TagMap } from "../../../patterns";
import { formatDate } from "../../../utils/format-date";
import { rankingFor, type SearchField } from "../../search/matchSearch";

type ShowSearchField =
	| SearchField<
			"title" | "date" | "isoDate" | "djName" | "djAltName" | "description"
	  >
	| (SearchField<"tagName"> & { tagId: number })
	| (SearchField<"tracklist" | "trackArtist"> & {
			entryIndex: number;
			entryText: string;
	  });

export function showSearchFields(
	show: Show,
	tags: TagMap,
	detail?: ShowDetail,
	descriptionText?: string,
	djAltTitles?: ReadonlyMap<number, string>,
): ShowSearchField[] {
	const fields: ShowSearchField[] = [
		{ field: "title", text: show.title },
		{ field: "date", text: formatDate(show.date) },
		{ field: "isoDate", text: show.date },
		...show.djs.map(({ title }) => ({ field: "djName" as const, text: title })),
	];

	const altTitles = new Set(show.djs.map(({ id }) => djAltTitles?.get(id)));
	for (const text of altTitles) {
		if (text) fields.push({ field: "djAltName", text });
	}

	for (const tagId of new Set(show.tagIds)) {
		const tag = tags.get(tagId);
		if (tag) fields.push({ field: "tagName", text: tag.title, tagId });
	}

	detail?.tracklist?.forEach((entry, entryIndex) => {
		const entryText =
			"chapter" in entry ? entry.chapter : `${entry.artist} — ${entry.song}`;
		fields.push({ field: "tracklist", text: entryText, entryIndex, entryText });
		if ("artist" in entry) {
			// Track artists and billed DJs are separate fields. Keep the entry for display.
			fields.push({
				field: "trackArtist",
				text: entry.artist,
				entryIndex,
				entryText,
			});
		}
	});

	if (descriptionText)
		fields.push({ field: "description", text: descriptionText });

	return fields;
}

export const showRanking = rankingFor<ShowSearchField["field"]>()([
	"title",
	"date",
	"isoDate",
	"djName",
	"djAltName",
	"description",
	"tagName",
	"tracklist",
	"trackArtist",
]);
