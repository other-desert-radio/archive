import type { Show, TagMap } from "../../patterns";
import type { PlaybackRecord } from "../../stores/playback/types";
import type { PlaylistSave } from "../../stores/playlists/types";
import { formatDate } from "../../utils/format-date";
import { getBasePath } from "../../utils/get-base-path";
import { SaveToPlaylistButton } from "../playlists/SaveToPlaylist";
import HiddenMatches from "../search/HiddenMatches";
import searchStyles from "../search/HiddenMatches.module.css";
import HighlightedText from "../search/HighlightedText";
import type { SearchMatch } from "../search/matchSearch";
import TagContainer from "../TagContainer";
import styles from "./ShowCard.module.css";
import SquareShowCard from "./SquareShowCard";
import type { showSearchFields } from "./utils/show-search-fields";

type ShowMatches = SearchMatch<ReturnType<typeof showSearchFields>[number]>[];

type Props = {
	show: Show;
	tags: TagMap;
	playlistSaves: readonly PlaylistSave[];
	matches?: ShowMatches | undefined;
	record?: Pick<PlaybackRecord, "positionInSeconds" | "inProgress"> | undefined;
};

/**
 * Renders the compact DJ links associated with a show.
 */
const renderDJs = (djs: Show["djs"], base: string, matches: ShowMatches) =>
	djs.map((dj) => (
		<a
			key={dj.id}
			href={`${base}/djs/${dj.id}`}
			className={styles["dj-container"]}
			aria-label={`View ${dj.title}`}
		>
			<span className={styles["dj-name-title"]}>
				<HighlightedText
					text={dj.title}
					ranges={
						matches.find(
							(match) => match.field === "djName" && match.text === dj.title,
						)?.ranges
					}
				/>
			</span>
		</a>
	));

/**
 * Renders one archive show with its date, tags, and associated DJs.
 */
export default function ShowCard({
	show,
	tags,
	record,
	playlistSaves,
	matches = [],
}: Props) {
	const detailBase = getBasePath();

	return (
		<div className={searchStyles["result"]}>
			<article className={styles["show-card"]}>
				<div className={styles["artwork"]}>
					<SquareShowCard mode="playback" show={show} record={record} />
				</div>
				<div className={styles["trailing-content"]}>
					<a
						href={`${detailBase}/shows/${show.id}`}
						className={styles["show-title"]}
						aria-label={`View ${show.title}`}
					>
						<HighlightedText
							text={show.title}
							ranges={matches.find((match) => match.field === "title")?.ranges}
						/>
					</a>
					<time className={styles["show-date"]} dateTime={show.date}>
						<HighlightedText
							text={formatDate(show.date)}
							ranges={matches.find((match) => match.field === "date")?.ranges}
						/>
					</time>
					{show.tagIds.length > 0 && (
						<TagContainer
							tagIds={show.tagIds}
							tags={tags}
							size="large"
							matchingTagIds={matches.flatMap((match) =>
								"tagId" in match ? [match.tagId] : [],
							)}
						/>
					)}
					{renderDJs(show.djs, detailBase, matches)}
					{playlistSaves.length > 0 && (
						<SaveToPlaylistButton
							showId={show.id}
							playlistSaves={playlistSaves}
							showNote={false}
							compact
						/>
					)}
				</div>
			</article>
			<HiddenMatches
				entries={[
					...matches
						.filter((match) => match.field === "djAltName")
						.map((match) => ({ label: "DJ Alt Name", match })),
					// Tracklist matches include the artist, so display a matching entry once.
					{
						label: "Tracklist",
						match: matches.find((match) => match.field === "tracklist"),
					},
					{
						label: "Description",
						match: matches.find((match) => match.field === "description"),
					},
					{
						label: "Date",
						match: matches.some((match) => match.field === "date")
							? undefined
							: matches.find((match) => match.field === "isoDate"),
					},
				]}
			/>
		</div>
	);
}
