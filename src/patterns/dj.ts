import { P } from "ts-pattern";

export const DJPattern = {
	id: P.number,
	title: P.string,
	alt_title: P.optional(P.string),
	image_small: P.optional(P.string),
	image_large: P.optional(P.string),
	tagIds: P.array(P.number),
};

export type DJ = P.infer<typeof DJPattern>;
