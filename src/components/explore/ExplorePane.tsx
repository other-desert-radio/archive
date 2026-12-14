import type { Special, Tag } from "../../patterns";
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
}: ExploreCatalog & { query?: string }) {
	// TODO: Support user-selected sorting. Consider including show counts in tag data.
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
	].sort(
		(a, b) => b.count - a.count || a.item.title.localeCompare(b.item.title),
	);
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
