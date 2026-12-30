export type SearchField<Field extends string> = {
	field: Field;
	text: string;
};

export type SearchMatch<Field extends SearchField<string>> = Field & {
	ranges: { start: number; end: number }[];
};

export type SearchResult<Item, Field extends SearchField<string>> = {
	item: Item;
	matches: SearchMatch<Field>[];
};

export function rankingFor<Key extends string>() {
	return <const Order extends readonly Key[]>(
		order: Order & ([Key] extends [Order[number]] ? unknown : never),
	): Order => order;
}

export function matchSearch<Item, Field extends SearchField<string>>(
	items: readonly Item[],
	query: string,
	fieldsFor: (item: Item) => readonly Field[],
	ranking?: readonly Field["field"][],
): SearchResult<Item, Field>[] {
	const term = query.trim();
	// A blank query includes every item and has no text to highlight.
	if (!term) return items.map((item) => ({ item, matches: [] }));

	// Escape query punctuation and match against the original text so offsets
	// can be passed directly to String.slice, whose end index is exclusive.
	const literal = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const pattern = new RegExp(literal, "giu");
	const results: SearchResult<Item, Field>[] = [];
	for (const item of items) {
		const matches: SearchMatch<Field>[] = [];
		// Keep each field value separate so phrases cannot span values.
		for (const field of fieldsFor(item)) {
			const ranges = Array.from(field.text.matchAll(pattern), (match) => ({
				start: match.index,
				end: match.index + match[0].length,
			}));
			if (ranges.length) matches.push({ ...field, ranges });
		}
		if (matches.length) results.push({ item, matches });
	}
	if (ranking) {
		const priority = (result: SearchResult<Item, Field>) =>
			result.matches.reduce(
				(best, { field }: { field: Field["field"] }) =>
					Math.min(best, ranking.indexOf(field)),
				Infinity,
			);
		results.sort((a, b) => priority(a) - priority(b));
	}
	return results;
}
