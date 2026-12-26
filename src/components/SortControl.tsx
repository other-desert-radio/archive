import type { ReactElement } from "react";

type Props<Value extends string> = {
	value: Value;
	options: readonly { value: Value; label: string }[];
	onChange: (value: Value) => void;
	disabled?: boolean;
	"aria-label": string;
};

// Views own sort state and ordering; this control only reports a selected option.
export default function SortControl<Value extends string>(
	_props: Props<Value>,
): ReactElement {
	throw new Error("Not implemented");
}
