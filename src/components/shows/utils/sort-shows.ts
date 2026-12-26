import type { Show } from "../../../patterns";

export type ShowSort = "az" | "za" | "oldest" | "newest" | "relevance";

export function getShowComparator(
	sort: Exclude<ShowSort, "relevance">,
): (a: Show, b: Show) => number {
	const byTitle = (a: Show, b: Show) =>
		a.title.localeCompare(b.title) || a.id - b.id;
	switch (sort) {
		case "az":
			return byTitle;
		case "newest":
			return (a, b) => Date.parse(b.date) - Date.parse(a.date) || byTitle(a, b);
		case "za":
		case "oldest":
			throw new Error(`Show sort not implemented: ${sort}`);
	}
}
