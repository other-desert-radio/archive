export type ShowCountSort = "az" | "za" | "most" | "least" | "relevance";

export const showCountSortOptions = [
	{ value: "relevance", label: "Relevance" },
	{ value: "az", label: "A–Z" },
	{ value: "za", label: "Z–A" },
	{ value: "most", label: "Most shows" },
	{ value: "least", label: "Least shows" },
] as const;

type CountedItem = {
	id: number;
	title: string;
	count: number;
};

// Views supply their existing counts; Relevance keeps the search helper's order.
export function getShowCountComparator(
	_sort: Exclude<ShowCountSort, "relevance">,
): (a: CountedItem, b: CountedItem) => number {
	throw new Error("Not implemented");
}
