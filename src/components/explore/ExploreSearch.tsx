import SearchBar from "../search/SearchBar";
import { useSearchQuery } from "../search/useSearchQuery";
import ExplorePane, { type ExploreCatalog } from "./ExplorePane";

/** Pass the page's tag and special records to the list for filtering before render. */
export default function ExploreSearch(catalog: ExploreCatalog) {
	const [query, setQuery] = useSearchQuery("explore");
	return (
		<>
			<SearchBar historyCategory="explore" value={query} onChange={setQuery} />
			<ExplorePane {...catalog} query={query} />
		</>
	);
}
