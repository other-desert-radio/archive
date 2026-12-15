import type { ReactNode } from "react";
import styles from "./HiddenMatches.module.css";
import HighlightedText from "./HighlightedText";
import type { SearchField, SearchMatch } from "./matchSearch";

type Props = {
	children?: ReactNode;
	entries: {
		label: string;
		match: SearchMatch<SearchField<string>> | undefined;
	}[];
};

function descriptionExcerpt(match: SearchMatch<SearchField<string>>) {
	const first = match.ranges[0];
	if (!first) {
		return match;
	}
	// Include about 24 characters on either side, expanding to whole words.
	const start = match.text.lastIndexOf(" ", Math.max(0, first.start - 24)) + 1;
	const nextSpace = match.text.indexOf(" ", first.end + 24);
	const end = nextSpace === -1 ? match.text.length : nextSpace;
	const prefix = start > 0 ? "..." : "";
	return {
		...match,
		text:
			prefix +
			match.text.slice(start, end) +
			(end < match.text.length ? "..." : ""),
		ranges: match.ranges
			.filter((range) => range.end > start && range.start < end)
			.map((range) => ({
				start: Math.max(range.start, start) - start + prefix.length,
				end: Math.min(range.end, end) - start + prefix.length,
			})),
	};
}

/** Callers select the first match per hidden field; ranges refer to its original text. */
export default function HiddenMatches({ entries, children }: Props) {
	const matchingEntries = entries
		.filter((entry) => entry.match !== undefined)
		.map(({ label, match }) => ({
			label,
			match: match?.field === "description" ? descriptionExcerpt(match) : match,
		}));
	if (matchingEntries.length === 0 && !children) {
		return null;
	}
	return (
		<div className={styles["matches"]} data-hidden-matches>
			{matchingEntries.map(
				({ label, match }) =>
					match && (
						<p key={label}>
							<strong>{label}</strong>
							<br />
							<HighlightedText text={match.text} ranges={match.ranges} />
						</p>
					),
			)}
			{children}
		</div>
	);
}
