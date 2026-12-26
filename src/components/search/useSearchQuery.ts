import { useCallback, useEffect, useState } from "react";

// Keep listing choices during detail visits; choosing a category starts fresh.
const queries = new Map<string, string>();
const sorts = new Map<string, string>();

if (typeof document !== "undefined") {
	document.addEventListener("astro:before-preparation", (event) => {
		if (event.sourceElement?.closest("[data-category-tabs] a")) {
			queries.clear();
			sorts.clear();
		}
	});
}

export function useSearchSort<Value extends string>(
	key: string,
	options: readonly { value: Value }[],
	initialSort?: Value,
) {
	const [sort, setSort] = useState<Value | undefined>(initialSort);
	useEffect(() => {
		const restored =
			initialSort ??
			options.find(({ value }) => value === sorts.get(key))?.value;
		setSort(restored);
		if (restored !== undefined) {
			sorts.set(key, restored);
		}
	}, [key, options, initialSort]);
	const changeSort = useCallback(
		(value: Value) => {
			sorts.set(key, value);
			setSort(value);
		},
		[key],
	);
	return [sort, changeSort] as const;
}

export function useSearchQuery(key: string, initialQuery?: string) {
	const [query, setQuery] = useState(initialQuery ?? "");
	useEffect(() => {
		setQuery(initialQuery ?? queries.get(key) ?? "");
	}, [key, initialQuery]);
	const changeQuery = useCallback(
		(value: string) => {
			queries.set(key, value);
			setQuery(value);
		},
		[key],
	);
	return [query, changeQuery] as const;
}
