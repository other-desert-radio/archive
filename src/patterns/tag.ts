import { P } from "ts-pattern";

export const TagPattern = {
	id: P.number,
	title: P.string,
	color: P.string,
};

export type Tag = P.infer<typeof TagPattern>;
export type ID = number;

export type TagMap = ReadonlyMap<ID, Tag>;
