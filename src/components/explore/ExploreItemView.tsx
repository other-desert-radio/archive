import type { Special, Tag } from "../../patterns";
import { getBasePath } from "../../utils/get-base-path";
import styles from "./ExploreTagView.module.css";

type Props = { kind: "tag"; item: Tag } | { kind: "special"; item: Special };

export function ExploreItemView(props: Props) {
	const base = getBasePath();
	const { item, kind } = props;

	return (
		<a
			href={`${base}/${kind === "tag" ? "tags" : "specials"}/${item.id}`}
			aria-label={`Explore ${item.title}`}
			className={styles["explore-tag"]}
			data-kind={kind}
			style={{
				backgroundColor: props.kind === "tag" ? props.item.color : "#000000",
			}}
		>
			{item.title}
			{kind === "special" && <span>special</span>}
		</a>
	);
}
