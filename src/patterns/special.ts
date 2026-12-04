import { P } from "ts-pattern";
import { IsoDatePattern } from "./primitives";

export const SpecialPattern = {
	id: P.number.finite(),
	title: P.string,
	createdAt: IsoDatePattern,
	showIds: P.array(P.number.finite()),
};

export const SpecialsExportPattern = {
	version: P.number.finite(),
	updatedAt: IsoDatePattern,
	data: P.array(SpecialPattern),
};

export type Special = P.infer<typeof SpecialPattern>;
export type SpecialsExport = P.infer<typeof SpecialsExportPattern>;
