import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { useInitialization } from "../../hooks/useInitialization";
import type { Show, ShowDetail, TagMap } from "../../patterns";
import { useStores } from "../../stores";
import type { PlaybackRecord } from "../../stores/playback/types";
import type { PlaylistSave } from "../../stores/playlists/types";
import { getBasePath } from "../../utils/get-base-path";
import LoadingState from "../LoadingState";
import { usePlaylists } from "../playlists/usePlaylists";
import { matchSearch } from "../search/matchSearch";
import SearchBar from "../search/SearchBar";
import { useSearchQuery } from "../search/useSearchQuery";
import ShowCard from "./ShowCard";
import styles from "./ShowsPane.module.css";
import { getPlaylistSavesByShowId } from "./utils/getPlaylistSavesByShowId";
import { showRanking, showSearchFields } from "./utils/show-search-fields";
import { getShowComparator, type ShowSort } from "./utils/sort-shows";

type Props = {
	shows: Show[];
	showIds: number[];
	tags: TagMap;
	djAltTitles?: ReadonlyMap<number, string>;
	initialOffset?: number;
	initialQuery?: string;
	initialSort?: ShowSort;
};

/**
 * Listing snapshots keyed by Astro's history.state.index, so Back/Forward can
 * restore each visit's loaded cards, tags, pagination offset and query.
 * Module memory survives ClientRouter swaps even though the island unmounts.
 * A full refresh clears this map; IndexedDB caches catalog data separately.
 * Astro owns the saved scroll coordinates, which are not stored here.
 */
const visits = new Map<number, Props>();
const sortOptions = [
	{ value: "relevance", label: "Relevance" },
	{ value: "az", label: "A–Z" },
	{ value: "za", label: "Z–A" },
	{ value: "newest", label: "Newest" },
	{ value: "oldest", label: "Oldest" },
] as const;
const emptyRecords: readonly PlaybackRecord[] = [];
const emptyPlaylistSaves: readonly PlaylistSave[] = [];
const emptyDJAltTitles: ReadonlyMap<number, string> = new Map();
const emptyDetails: ReadonlyMap<number, ShowDetail> = new Map();

if (typeof document !== "undefined") {
	document.addEventListener("astro:before-swap", (event) => {
		if (event.navigationType !== "traverse") {
			return;
		}
		// During history traversal, history.state already identifies the destination entry.
		const visit = visits.get(history.state?.index);
		const island = event.newDocument.querySelector(
			'astro-island[component-export="ShowsPane"]',
		);
		if (!visit || !island) {
			return;
		}

		// This root is mounted synchronously below, so Astro must not hydrate it again.
		island.removeAttribute("ssr");
		const swap = event.swap;
		event.swap = () => {
			swap();
			const root = createRoot(island);
			island.addEventListener("astro:unmount", () => root.unmount(), {
				once: true,
			});
			// Astro restores history scroll immediately after swap returns; cards must exist first.
			flushSync(() => root.render(<ShowsPane {...visit} />));
		};
	});
}

export default function ShowsPane({
	shows,
	showIds,
	tags,
	djAltTitles = emptyDJAltTitles,
	initialOffset = shows.length,
	initialQuery,
	initialSort = "newest",
}: Props) {
	const stores = useStores();
	const [sort, setSort] = useState<ShowSort>(initialSort);
	const [query, setQuery] = useSearchQuery("shows", initialQuery);
	const { playlists, status: playlistStatus } = usePlaylists();
	const playlistSavesByShowId = useMemo(
		() => getPlaylistSavesByShowId(playlistStatus === "ready" ? playlists : []),
		[playlists, playlistStatus],
	);
	const { playbackStore } = stores;
	const subscribe = useCallback(
		(notify: () => void) => playbackStore.subscribe(notify),
		[playbackStore],
	);
	const records = useSyncExternalStore(
		subscribe,
		playbackStore.getSnapshot,
		() => emptyRecords,
	);
	// Index the snapshot for fast lookups; playbackStore.get() bypasses it and breaks hydration.
	const recordsByShowId = useMemo(
		() => new Map(records.map((record) => [record.showId, record])),
		[records],
	);

	const [visibleTags, setVisibleTags] = useState(tags);
	const [offset, setOffset] = useState(initialOffset);
	const { status, retry: retryLoading } = useInitialization(stores);
	const details = useSyncExternalStore(
		stores.showDetailStore.subscribe,
		stores.showDetailStore.getSnapshot,
		() => emptyDetails,
	);
	const descriptions = useMemo(() => {
		// Cache searchable plain text by show ID until the details snapshot changes.
		const text = new Map<number, string>();
		// Server rendering has no DOMParser; descriptions become searchable after hydration.
		if (typeof DOMParser === "undefined") return text;
		const parser = new DOMParser();
		for (const [id, detail] of details) {
			if (detail.description) {
				// Parsing decodes HTML entities and exposes the description's text nodes.
				const document = parser.parseFromString(
					detail.description,
					"text/html",
				);
				// Exclude embedded code and CSS from the searchable text.
				document.querySelectorAll("script, style").forEach((node) => {
					node.remove();
				});
				// Preserve word boundaries between paragraphs and line breaks.
				document.querySelectorAll("br, p, div, li").forEach((node) => {
					node.append(document.createTextNode(" "));
				});
				// Collapse HTML formatting whitespace into readable text for matching and snippets.
				text.set(
					id,
					(document.body.textContent ?? "").replace(/\s+/g, " ").trim(),
				);
			}
		}
		return text;
	}, [details]);

	const matchingShows = useMemo(() => {
		if (status !== "ready") {
			return query === (initialQuery ?? "")
				? shows.map((item) => ({ item, matches: [] }))
				: [];
		}
		const allShows = stores.showStore.getPage(showIds, 0, showIds.length);

		return matchSearch(
			allShows,
			query,
			(show) =>
				showSearchFields(
					show,
					stores.tagStore.getMap(),
					details.get(show.id),
					descriptions.get(show.id),
					djAltTitles,
				),
			showRanking,
		);
	}, [
		stores,
		showIds,
		query,
		status,
		initialQuery,
		shows,
		details,
		descriptions,
		djAltTitles,
	]);

	const sortedShows = useMemo(() => {
		// Saved visit cards already have the right order before catalog initialization.
		if (status !== "ready" || sort === "relevance") {
			return matchingShows;
		}
		const compare = getShowComparator(sort);
		return [...matchingShows].sort((a, b) => compare(a.item, b.item));
	}, [matchingShows, sort, status]);
	const searching = query.trim().length > 0;
	const visible = sortedShows.slice(0, offset);
	const needsCatalog = searching || showIds.length > shows.length;
	const loading = needsCatalog && status === "loading";
	const failed = needsCatalog && status === "error";
	const sentinel = useRef<HTMLDivElement>(null);
	const resultCount =
		status === "ready" ? matchingShows.length : showIds.length;
	const hasMore = offset < resultCount;
	function changeQuery(nextQuery: string) {
		setQuery(nextQuery);
		setSort(nextQuery.trim() ? "relevance" : "newest");
		setOffset(20);
	}
	function changeSort(nextSort: ShowSort) {
		setSort(nextSort);
		setOffset(20);
		window.scrollTo({ top: 0, behavior: "instant" });
	}
	useEffect(() => {
		// Capture this mount's entry: Back changes history.state before before-swap fires.
		const entry = history.state?.index;
		if (typeof entry !== "number") return;
		const saveVisit = () => {
			visits.set(entry, {
				showIds,
				shows: visible.map(({ item }) => item),
				tags: visibleTags,
				djAltTitles,
				initialOffset: offset,
				initialQuery: query,
				initialSort: sort,
			});
		};
		// Save the outgoing history entry before the router unmounts this listing.
		document.addEventListener("astro:before-swap", saveVisit);
		return () => document.removeEventListener("astro:before-swap", saveVisit);
	}, [showIds, visible, visibleTags, djAltTitles, offset, query, sort]);

	useEffect(() => {
		if (needsCatalog && status === "ready") {
			setVisibleTags(stores.tagStore.getMap());
		}
	}, [stores, needsCatalog, status]);

	useEffect(() => {
		if (loading || failed || !hasMore || !sentinel.current) {
			return;
		}

		// IntersectionObserver loads more when the bottom sentinel nears the viewport.
		// It may notify us again before React renders, so append only once per batch.
		let appended = false;
		const observer = new IntersectionObserver(
			(entries) => {
				if (appended || !entries.some((entry) => entry.isIntersecting)) {
					return;
				}
				appended = true;
				setOffset(Math.min(offset + 20, resultCount));
			},
			{ rootMargin: "0px 0px 400px 0px" },
		);

		observer.observe(sentinel.current);
		return () => {
			appended = true;
			observer.disconnect();
		};
	}, [offset, loading, failed, hasMore, resultCount]);

	return (
		<>
			<SearchBar historyCategory="shows" value={query} onChange={changeQuery}>
				<span className={styles["sort-field"]}>
					<select
						className={styles["sort-control"]}
						aria-label="Sort shows"
						value={sort}
						disabled={status !== "ready"}
						onChange={(event) => {
							const option = sortOptions.find(
								({ value }) => value === event.currentTarget.value,
							);
							if (
								option &&
								(option.value === "az" ||
									option.value === "newest" ||
									(option.value === "relevance" && searching))
							) {
								changeSort(option.value);
							}
						}}
					>
						{sortOptions
							.filter(({ value }) => value !== "relevance" || searching)
							.map(({ value, label }) => (
								<option
									key={value}
									value={value}
									disabled={value === "za" || value === "oldest"}
								>
									{label}
								</option>
							))}
					</select>
					<img
						className={styles["sort-arrow"]}
						src={`${getBasePath()}/assets/icons/play.svg`}
						alt=""
						aria-hidden="true"
					/>
				</span>
			</SearchBar>
			{!loading && !failed && resultCount === 0 && <p>No shows found.</p>}
			<div className={styles["show-container-grid"]}>
				{visible.map(({ item: show, matches }) => (
					<ShowCard
						key={show.id}
						show={show}
						matches={matches}
						tags={visibleTags}
						playlistSaves={
							playlistSavesByShowId.get(show.id) ?? emptyPlaylistSaves
						}
						record={recordsByShowId.get(show.id)}
					/>
				))}
			</div>
			{needsCatalog && (
				<LoadingState
					status={status}
					loading="Loading shows..."
					className={
						status === "loading" ? styles["loading"] : styles["status"]
					}
					error={
						<>
							Could not load more shows.{" "}
							<button
								type="button"
								aria-label="Retry loading shows"
								onClick={retryLoading}
							>
								Retry
							</button>
						</>
					}
				/>
			)}
			{hasMore && (
				<div ref={sentinel} className={styles["sentinel"]} aria-hidden="true" />
			)}
		</>
	);
}
