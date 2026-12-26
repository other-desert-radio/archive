import type { ReactElement } from "react";
import { getBasePath } from "../utils/get-base-path";
import styles from "./SortControl.module.css";

type Props<Value extends string> = {
	value: Value;
	options: readonly { value: Value; label: string }[];
	onChange: (value: Value) => void;
	disabled?: boolean;
	"aria-label": string;
};

// Views own sort state and ordering; this control only reports a selected option.
export default function SortControl<Value extends string>({
	value,
	options,
	onChange,
	disabled = false,
	"aria-label": ariaLabel,
}: Props<Value>): ReactElement {
	return (
		<span className={styles["sort-field"]}>
			<select
				className={styles["sort-control"]}
				aria-label={ariaLabel}
				autoComplete="off"
				value={value}
				disabled={disabled}
				onChange={(event) => {
					const option = options.find(
						(option) => option.value === event.currentTarget.value,
					);
					if (option) {
						onChange(option.value);
					}
				}}
			>
				{options.map(({ value, label }) => (
					<option key={value} value={value}>
						{label}
					</option>
				))}
			</select>
			<img
				className={styles["sort-arrow"]}
				src={`${getBasePath()}/assets/icons/play.svg`}
				width={16}
				height={16}
				alt=""
				aria-hidden="true"
			/>
		</span>
	);
}
