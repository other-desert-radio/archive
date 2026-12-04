import { P } from "ts-pattern";
import {
	AssetReferencePattern,
	HttpUrlPattern,
	IsoDatePattern,
} from "./primitives";

export const ShowPattern = {
	id: P.number,
	title: P.string,
	date: IsoDatePattern,
	duration: P.number,
	image_small: AssetReferencePattern,
	image_large: AssetReferencePattern,
	djs: P.array({
		id: P.number,
		title: P.string,
		image_small: P.optional(P.string),
		image_large: P.optional(P.string),
	}),
	tagIds: P.array(P.number),
	url: HttpUrlPattern,
};

export type Show = P.infer<typeof ShowPattern>;
