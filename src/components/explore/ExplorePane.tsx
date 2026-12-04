import type { Special, Tag } from "../../patterns";
import { ExploreItemView } from "./ExploreItemView";
import styles from "./ExplorePane.module.css";

type Props = {
	tags: Tag[];
	specials: Special[];
	showCounts: ReadonlyMap<number, number>;
};

export default function ExplorePane({ tags, specials, showCounts }: Props) {
	// TODO: if and when we export showIds on tags, this logic will look better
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
	return (
		<>
			<p data-explore-empty hidden={tags.length + specials.length > 0}>
				No tags or specials found.
			</p>
			<div className={styles["tags-container"]} data-explore-tags>
				{items.map((entry) => (
					<ExploreItemView key={`${entry.kind}-${entry.item.id}`} {...entry} />
				))}
			</div>
		</>
	);
}
