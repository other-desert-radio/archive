import type { Special, Tag } from "../../patterns";
import {
	getShowCountComparator,
	type ShowCountSort,
} from "../../utils/sort-by-show-count";
import { matchSearch } from "../search/matchSearch";
import { ExploreItemView } from "./ExploreItemView";
import styles from "./ExplorePane.module.css";

export type ExploreCatalog = {
	tags: Tag[];
	specials: Special[];
	showCounts: ReadonlyMap<number, number>;
};

export default function ExplorePane({
	tags,
	specials,
	showCounts,
	query = "",
	sort = "most",
}: ExploreCatalog & { query?: string; sort?: ShowCountSort }) {
	const items = [
		...tags.map((item) => ({
			kind: "tag" as const,
			item,
			count: showCounts.get(item.id) ?? 0,
		})),
		...specials.map((item) => ({
			kind: "special" as const,
			item,
			count: item.showIds.length,
		})),
	]
		.map((entry) => ({ ...entry, id: entry.item.id, title: entry.item.title }))
		// Explore matches titles only; equal relevance retains the default count order.
		.sort(getShowCountComparator(sort === "relevance" ? "most" : sort));
	const results = matchSearch(items, query, ({ kind, item }) => [
		{ field: kind === "tag" ? "tagName" : "specialName", text: item.title },
	]);
	return (
		<>
			<p data-explore-empty hidden={results.length > 0}>
				No tags or specials found.
			</p>
			<div className={styles["tags-container"]} data-explore-tags>
				{results.map(({ item: entry }) => (
					<ExploreItemView key={`${entry.kind}-${entry.item.id}`} {...entry} />
				))}
			</div>
		</>
	);
}
