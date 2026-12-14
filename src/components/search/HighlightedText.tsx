import type { ReactNode } from "react";
import styles from "./HighlightedText.module.css";

type Props = {
	text: string;
	ranges?: readonly { start: number; end: number }[] | undefined;
};

export default function HighlightedText({ text, ranges = [] }: Props) {
	const parts: ReactNode[] = [];
	let offset = 0;
	for (const { start, end } of ranges) {
		parts.push(text.slice(offset, start));
		parts.push(
			<mark key={start} className={styles["match"]}>
				{text.slice(start, end)}
			</mark>,
		);
		offset = end;
	}
	parts.push(text.slice(offset));
	return <>{parts}</>;
}
