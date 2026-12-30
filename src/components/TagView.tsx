import type { Tag } from "../patterns";
import { getBasePath } from "../utils/get-base-path";

type Props = {
	tag: Tag;
	size: "normal" | "large";
	dimmed?: boolean;
};

export default function TagView({ tag, size, dimmed = false }: Props) {
	const base = getBasePath();

	return (
		<a
			href={`${base}/tags/${tag.id}`}
			aria-label={`Explore ${tag.title}`}
			className={size === "large" ? "tag tag-large" : "tag"}
			style={{ backgroundColor: tag.color, opacity: dimmed ? 0.5 : 1 }}
		>
			{tag.title}
		</a>
	);
}
