import type { Show } from "../../../patterns";

export type ShowSort = "default" | "az" | "za" | "oldest" | "newest";

// ShowsPane will apply this comparator to matching results before pagination.
export function getShowComparator(
	_sort: ShowSort,
): (a: Show, b: Show) => number {
	throw new Error("Not implemented");
}
