import { readFile } from "node:fs/promises";
import { isMatching } from "ts-pattern";
import { type Special, SpecialsExportPattern } from "../patterns/special";

export type { Special } from "../patterns/special";

export async function fetchSpecials(url: URL): Promise<Special[]> {
	const source = await readFile(url, "utf8");
	const data: unknown = JSON.parse(source);

	if (!isMatching(SpecialsExportPattern, data)) {
		throw new Error("Specials data has an unexpected format.");
	}

	return data.data;
}
