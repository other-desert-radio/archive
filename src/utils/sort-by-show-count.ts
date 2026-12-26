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
	sort: Exclude<ShowCountSort, "relevance">,
): (a: CountedItem, b: CountedItem) => number {
	const byTitle = (a: CountedItem, b: CountedItem) =>
		a.title.localeCompare(b.title) || a.id - b.id;
	switch (sort) {
		case "az":
			return byTitle;
		case "za":
			return (a, b) => b.title.localeCompare(a.title) || a.id - b.id;
		case "most":
			return (a, b) => b.count - a.count || byTitle(a, b);
		case "least":
			return (a, b) => a.count - b.count || byTitle(a, b);
	}
}
