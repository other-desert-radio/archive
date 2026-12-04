import type { Tag } from "../../patterns";
import { ExploreItemView } from "./ExploreItemView";
import styles from "./ExplorePane.module.css";

type Props = {
	tags: Tag[];
};

export default function ExplorePane({ tags }: Props) {
	return (
		<>
			<p data-explore-empty hidden={tags.length > 0}>
				No tags found.
			</p>
			<div className={styles["tags-container"]} data-explore-tags>
				{tags.map((tag) => (
					<ExploreItemView key={tag.id} kind="tag" item={tag} />
				))}
			</div>
		</>
	);
}
