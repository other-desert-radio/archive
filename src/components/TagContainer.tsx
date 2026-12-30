import type { TagMap } from "../patterns";
import TagView from "./TagView";

type Props = {
	tagIds: number[];
	tags: TagMap;
	size: "normal" | "large";
	matchingTagIds?: readonly number[] | undefined;
};

export default function TagContainer({
	tagIds,
	tags,
	size,
	matchingTagIds,
}: Props) {
	return (
		<div className="tag-container">
			{tagIds.map((id) => {
				const tag = tags.get(id);

				if (tag === undefined) {
					console.error(`Tag ${id} does not exist.`);
					return null;
				}

				return (
					<TagView
						key={tag.id}
						tag={tag}
						size={size}
						dimmed={!!matchingTagIds?.length && !matchingTagIds.includes(id)}
					/>
				);
			})}
		</div>
	);
}
