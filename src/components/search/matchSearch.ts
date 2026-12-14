export type SearchField<Field extends string> = {
	field: Field;
	text: string;
};

export type SearchMatch<Field extends string> = SearchField<Field> & {
	ranges: { start: number; end: number }[];
};

export type SearchResult<Item, Field extends string> = {
	item: Item;
	matches: SearchMatch<Field>[];
};

export function matchSearch<Item, Field extends string>(
	items: readonly Item[],
	query: string,
	fieldsFor: (item: Item) => readonly SearchField<Field>[],
): SearchResult<Item, Field>[] {
	const term = query.trim();
	if (!term) return items.map((item) => ({ item, matches: [] }));

	const literal = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const pattern = new RegExp(literal, "giu");
	const results: SearchResult<Item, Field>[] = [];
	for (const item of items) {
		const matches: SearchMatch<Field>[] = [];
		for (const field of fieldsFor(item)) {
			const ranges = Array.from(field.text.matchAll(pattern), (match) => ({
				start: match.index,
				end: match.index + match[0].length,
			}));
			if (ranges.length) matches.push({ ...field, ranges });
		}
		if (matches.length) results.push({ item, matches });
	}
	return results;
}
