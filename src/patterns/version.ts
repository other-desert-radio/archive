import { P } from "ts-pattern";
import { IsoDatePattern } from "./primitives";

export const VersionPattern = { id: P.number, updatedAt: IsoDatePattern };
export const VersionsPattern = {
	shows: VersionPattern,
	show_details: VersionPattern,
	specials: VersionPattern,
	djs: VersionPattern,
	tags: VersionPattern,
};

export type Version = P.infer<typeof VersionPattern>;
export type DataVersions = P.infer<typeof VersionsPattern>;
