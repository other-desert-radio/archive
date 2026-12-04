import type { Tag } from "../../patterns";
import styles from "./ExplorePane.module.css";
import { ExploreTagView } from "./ExploreTagView";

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
					<ExploreTagView key={tag.id} tag={tag} />
				))}
			</div>
		</>
	);
}
