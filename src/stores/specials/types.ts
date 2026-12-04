import { P } from "ts-pattern";
import { IsoDatePattern } from "../../utils/patterns";

export const SpecialsExportPattern = {
	version: P.number.finite(),
	updatedAt: IsoDatePattern,
	data: P.array({
		id: P.number.finite(),
		title: P.string,
		createdAt: IsoDatePattern,
		showIds: P.array(P.number.finite()),
	}),
};
export type SpecialsExport = P.infer<typeof SpecialsExportPattern>;
export type Special = SpecialsExport["data"][number];
