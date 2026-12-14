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

	const fieldsByDJ = useMemo(() => {
		const titles = new Map<number, string[]>();
		for (const show of shows) {
			for (const { id } of show.djs) {
				const entries = titles.get(id) ?? [];
				entries.push(show.title);
				titles.set(id, entries);
			}
		}
		return new Map(
			djs.map((dj) => {
				const socials: string[] = [];
				if (dj.socials && typeof DOMParser !== "undefined") {
					// Search readable social text and destinations while excluding HTML markup.
					const document = new DOMParser().parseFromString(
						dj.socials,
						"text/html",
					);
					document.querySelectorAll("script, style").forEach((node) => {
						node.remove();
					});
					document.querySelectorAll("br, p, div, li").forEach((node) => {
						node.append(document.createTextNode(" "));
					});
					socials.push(
						(document.body.textContent ?? "").replace(/\s+/g, " ").trim(),
					);
					document.querySelectorAll("a[href]").forEach((node) => {
						socials.push(node.getAttribute("href") ?? "");
					});
				}
				return [
					dj.id,
					djSearchFields(dj, tags, titles.get(dj.id) ?? [], socials),
				];
			}),
		);
	}, [djs, tags, shows]);
	const matchingDJs = useMemo(
		() => matchSearch(djs, query, (dj) => fieldsByDJ.get(dj.id) ?? []),
		[djs, query, fieldsByDJ],
	);

	return (
		<>
			<SearchBar historyCategory="djs" value={query} onChange={setQuery} />
			{matchingDJs.length === 0 && <p>No DJs found.</p>}
			<div className={styles["djs-container-grid"]}>
				{matchingDJs.map(({ item: dj }) => (
					<DJCard key={dj.id} base={detailBase} dj={dj} tags={tags} />
				))}
			</div>
		</>
	);
}
