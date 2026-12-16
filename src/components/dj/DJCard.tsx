import type { DJ, HydratedDJ, TagMap } from "../../patterns";
import HiddenMatches from "../search/HiddenMatches";
import searchStyles from "../search/HiddenMatches.module.css";
import HighlightedText from "../search/HighlightedText";
import type { SearchMatch } from "../search/matchSearch";
import TagContainer from "../TagContainer";
import styles from "./DJCard.module.css";
import type { djSearchFields } from "./dj-search-fields";

type Props = {
	dj: DJ & Pick<HydratedDJ, "showTitle">;
	base: string;
	tags: TagMap;
	showCount: number;
	matches?:
		| SearchMatch<ReturnType<typeof djSearchFields>[number]>[]
		| undefined;
};

export default function DJCard({
	dj,
	base,
	tags,
	showCount,
	matches = [],
}: Props) {
	const matchingTagIds = matches.flatMap((match) =>
		"tagId" in match ? [match.tagId] : [],
	);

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
					{dj.showTitle && (
						<p className={styles["show-title"]} title={dj.showTitle}>
							<em>{dj.showTitle}</em>
						</p>
					)}
					<p className={styles["counts"]}>
						{showCount} {showCount === 1 ? "show" : "shows"}
					</p>
				</div>
			</article>
			<HiddenMatches
				entries={[
					{
						label: "Alternative Name",
						match: matches.find((match) => match.field === "altName"),
					},
					{
						label: "Show Title",
						match: matches.find((match) => match.field === "showTitle"),
					},
				]}
			>
				{matchingTagIds.length > 0 && (
					<div className={searchStyles["tag-matches"]}>
						<p>
							<strong>Tags</strong>
						</p>
						<TagContainer tagIds={matchingTagIds} tags={tags} size="large" />
					</div>
				)}
			</HiddenMatches>
		</div>
	);
}
