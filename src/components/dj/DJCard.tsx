import type { DJ, TagMap } from "../../patterns";
import HiddenMatches from "../search/HiddenMatches";
import searchStyles from "../search/HiddenMatches.module.css";
import HighlightedText from "../search/HighlightedText";
import type { SearchMatch } from "../search/matchSearch";
import TagContainer from "../TagContainer";
import styles from "./DJCard.module.css";
import type { djSearchFields } from "./dj-search-fields";

type Props = {
	dj: DJ;
	base: string;
	tags: TagMap;
	matches?:
		| SearchMatch<ReturnType<typeof djSearchFields>[number]>[]
		| undefined;
};

export default function DJCard({ dj, base, tags, matches = [] }: Props) {
	const tagSlice = dj.tagIds.slice(0, 8);

	return (
		<div className={searchStyles["result"]}>
			<article className={styles["dj-card"]}>
				<a
					href={`${base}/djs/${dj.id}`}
					aria-label={`View ${dj.title}`}
					className={styles["artwork"]}
				>
					{dj.image_small && (
						<img
							className={`${styles["image"]} image-border-primary`}
							src={`${base}/${dj.image_small}`}
							alt={dj.title}
							loading="lazy"
							decoding="async"
						/>
					)}
				</a>

				<div className={styles["trailing-content"]}>
					<h2 className={styles["dj-title"]}>
						<a href={`${base}/djs/${dj.id}`} aria-label={`View ${dj.title}`}>
							<HighlightedText
								text={dj.title}
								ranges={matches.find((match) => match.field === "name")?.ranges}
							/>
						</a>
					</h2>
					<TagContainer
						tagIds={tagSlice}
						tags={tags}
						size="normal"
						matchingTagIds={matches.flatMap((match) =>
							"tagId" in match ? [match.tagId] : [],
						)}
					/>
				</div>
			</article>
			<HiddenMatches
				entries={[
					{
						label: "Show",
						match: matches.find((match) => match.field === "showTitle"),
					},
					{
						label: "Socials",
						match: matches.find((match) => match.field === "socials"),
					},
					{
						label: "Tag",
						match: matches.find(
							(match) => "tagId" in match && !tagSlice.includes(match.tagId),
						),
					},
				]}
			/>
		</div>
	);
}
