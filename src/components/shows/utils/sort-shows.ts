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
			return (a, b) => b.title.localeCompare(a.title) || a.id - b.id;
		case "oldest":
			return (a, b) => Date.parse(a.date) - Date.parse(b.date) || byTitle(a, b);
	}
}
