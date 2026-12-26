import { useMemo } from "react";
import type { TagMap } from "../../patterns";
import { getBasePath } from "../../utils/get-base-path";
import {
	getShowCountComparator,
	type ShowCountSort,
	showCountSortOptions,
} from "../../utils/sort-by-show-count";
import SortControl from "../SortControl";
import { matchSearch } from "../search/matchSearch";
import SearchBar from "../search/SearchBar";
import { useSearchQuery, useSearchSort } from "../search/useSearchQuery";
import DJCard from "./DJCard";
import styles from "./DJsPane.module.css";
import {
	type DJShow,
	djRanking,
	djSearchFields,
	type SearchableDJ,
} from "./dj-search-fields";

type Props = {
	base: string;
	djs: SearchableDJ[];
	shows: DJShow[];
	tags: TagMap;
	initialQuery?: string;
};

export default function DJsPane({
	base,
	djs,
	tags,
	shows,
	initialQuery,
}: Props) {
	const [query, setQuery] = useSearchQuery("djs", initialQuery);
	const [sortOverride, setSort] = useSearchSort("djs", showCountSortOptions);
	const searching = query.trim().length > 0;
	const sort = sortOverride ?? (searching ? "relevance" : "most");
	const detailBase = getBasePath(base);

	const titlesByDJ = useMemo(() => {
		// Index episode titles by each billed DJ, including shows with multiple DJs.
		const titles = new Map<number, string[]>();
		for (const show of shows) {
			for (const { id } of show.djs) {
				const entries = titles.get(id) ?? [];
				entries.push(show.title);
				titles.set(id, entries);
			}
		}
		return titles;
	}, [shows]);
	const countedDJs = useMemo(
		() =>
			djs.map((dj) => ({ ...dj, count: titlesByDJ.get(dj.id)?.length ?? 0 })),
		[djs, titlesByDJ],
	);

	const fieldsByDJ = useMemo(() => {
		return new Map(
			djs.map((dj) => [
				dj.id,
				djSearchFields(dj, tags, titlesByDJ.get(dj.id) ?? []),
			]),
		);
	}, [djs, tags, titlesByDJ]);
	// Reuse prepared fields and retain match evidence for the later card UI.
	const matchingDJs = useMemo(
		() =>
			matchSearch(
				countedDJs,
				query,
				(dj) => fieldsByDJ.get(dj.id) ?? [],
				djRanking,
			),
		[countedDJs, query, fieldsByDJ],
	);
	const sortedDJs = useMemo(() => {
		if (sort === "relevance") {
			return matchingDJs;
		}
		const compare = getShowCountComparator(sort);
		return [...matchingDJs].sort((a, b) => compare(a.item, b.item));
	}, [matchingDJs, sort]);
	function changeQuery(nextQuery: string) {
		setQuery(nextQuery);
		setSort(nextQuery.trim() ? "relevance" : "most");
	}
	function changeSort(nextSort: ShowCountSort) {
		setSort(nextSort);
		window.scrollTo({ top: 0, behavior: "instant" });
	}

	return (
		<>
			<SearchBar historyCategory="djs" value={query} onChange={changeQuery}>
				<SortControl
					aria-label="Sort DJs"
					value={sort}
					options={showCountSortOptions.filter(
						({ value }) => value !== "relevance" || searching,
					)}
					onChange={changeSort}
				/>
			</SearchBar>
			{matchingDJs.length === 0 && <p>No DJs found.</p>}
			<div className={styles["djs-container-grid"]}>
				{sortedDJs.map(({ item: dj, matches }) => (
					<DJCard
						tags={tags}
						key={dj.id}
						base={detailBase}
						dj={dj}
						matches={matches}
						showCount={dj.count}
					/>
				))}
			</div>
		</>
	);
}
