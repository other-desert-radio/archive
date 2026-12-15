import { useMemo } from "react";
import type { TagMap } from "../../patterns";
import { getBasePath } from "../../utils/get-base-path";
import { matchSearch } from "../search/matchSearch";
import SearchBar from "../search/SearchBar";
import { useSearchQuery } from "../search/useSearchQuery";
import DJCard from "./DJCard";
import styles from "./DJsPane.module.css";
import {
	type DJShow,
	djSearchFields,
	type SearchableDJ,
} from "./dj-search-fields";

type Props = {
	base: string;
	djs: SearchableDJ[];
	shows: DJShow[];
	tags: TagMap;
	initialQuery?: string;
};

export default function DJsPane({
	base,
	djs,
	tags,
	shows,
	initialQuery,
}: Props) {
	const [query, setQuery] = useSearchQuery("djs", initialQuery);
	const detailBase = getBasePath(base);

	const titlesByDJ = useMemo(() => {
		// Index episode titles by each billed DJ, including shows with multiple DJs.
		const titles = new Map<number, string[]>();
		for (const show of shows) {
			for (const { id } of show.djs) {
				const entries = titles.get(id) ?? [];
				entries.push(show.title);
				titles.set(id, entries);
			}
		}
		return titles;
	}, [shows]);

	const fieldsByDJ = useMemo(() => {
		return new Map(
			djs.map((dj) => {
				const socials: string[] = [];
				// DOMParser is available after browser hydration; SSR skips social HTML.
				if (dj.socials && typeof DOMParser !== "undefined") {
					// Parse HTML to decode entities and extract readable social text.
					const document = new DOMParser().parseFromString(
						dj.socials,
						"text/html",
					);
					// Exclude embedded code and CSS from searchable text.
					document.querySelectorAll("script, style").forEach((node) => {
						node.remove();
					});
					// Keep words separated across paragraphs, list items, and line breaks.
					document.querySelectorAll("br, p, div, li").forEach((node) => {
						node.append(document.createTextNode(" "));
					});
					// Normalize formatting whitespace for matching and later snippets.
					socials.push(
						(document.body.textContent ?? "").replace(/\s+/g, " ").trim(),
					);
					// A link destination can match even when its label omits the URL.
					document.querySelectorAll("a[href]").forEach((node) => {
						socials.push(node.getAttribute("href") ?? "");
					});
				}
				return [
					dj.id,
					djSearchFields(dj, tags, titlesByDJ.get(dj.id) ?? [], socials),
				];
			}),
		);
	}, [djs, tags, titlesByDJ]);
	// Reuse prepared fields and retain match evidence for the later card UI.
	const matchingDJs = useMemo(
		() => matchSearch(djs, query, (dj) => fieldsByDJ.get(dj.id) ?? []),
		[djs, query, fieldsByDJ],
	);

	return (
		<>
			<SearchBar historyCategory="djs" value={query} onChange={setQuery} />
			{matchingDJs.length === 0 && <p>No DJs found.</p>}
			<div className={styles["djs-container-grid"]}>
				{matchingDJs.map(({ item: dj, matches }) => (
					<DJCard
						tags={tags}
						key={dj.id}
						base={detailBase}
						dj={dj}
						matches={matches}
						showCount={titlesByDJ.get(dj.id)?.length ?? 0}
					/>
				))}
			</div>
		</>
	);
}
