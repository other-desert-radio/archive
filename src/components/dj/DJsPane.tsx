import { useMemo } from "react";
import type { TagMap } from "../../patterns";
import { getBasePath } from "../../utils/get-base-path";
import { matchSearch } from "../search/matchSearch";
import SearchBar from "../search/SearchBar";
import { useSearchQuery } from "../search/useSearchQuery";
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
			matchSearch(djs, query, (dj) => fieldsByDJ.get(dj.id) ?? [], djRanking),
		[djs, query, fieldsByDJ],
	);

	return (
		<>
			<SearchBar historyCategory="djs" value={query} onChange={setQuery} />
			{matchingDJs.length === 0 && <p>No DJs found.</p>}
			<div className={styles["djs-container-grid"]}>
				{matchingDJs.map(({ item: dj, matches }) => (
					<DJCard
						tags={tags}
						key={dj.id}
						base={detailBase}
						dj={dj}
						matches={matches}
						showCount={titlesByDJ.get(dj.id)?.length ?? 0}
					/>
				))}
			</div>
		</>
	);
}
