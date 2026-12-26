import {
	type ShowCountSort,
	showCountSortOptions,
} from "../../utils/sort-by-show-count";
import SortControl from "../SortControl";
import SearchBar from "../search/SearchBar";
import { useSearchQuery, useSearchSort } from "../search/useSearchQuery";
import ExplorePane, { type ExploreCatalog } from "./ExplorePane";

/** Pass the page's tag and special records to the list for filtering before render. */
export default function ExploreSearch(catalog: ExploreCatalog) {
	const [query, setQuery] = useSearchQuery("explore");
	const [sortOverride, setSort] = useSearchSort(
		"explore",
		showCountSortOptions,
	);
	const searching = query.trim().length > 0;
	const sort = sortOverride ?? (searching ? "relevance" : "most");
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
			<SearchBar historyCategory="explore" value={query} onChange={changeQuery}>
				<SortControl
					aria-label="Sort Explore"
					value={sort}
					options={showCountSortOptions.filter(
						({ value }) => value !== "relevance" || searching,
					)}
					onChange={changeSort}
				/>
			</SearchBar>
			<ExplorePane {...catalog} query={query} sort={sort} />
		</>
	);
}
