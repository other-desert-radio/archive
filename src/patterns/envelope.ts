import { P } from "ts-pattern";
import { IsoDatePattern } from "./primitives";

export const EnvelopePattern = {
	version: P.number.finite(),
	updatedAt: IsoDatePattern,
	data: P.unknown,
};

export type Envelope = P.infer<typeof EnvelopePattern>;
