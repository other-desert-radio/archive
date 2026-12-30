import { readFile } from "node:fs/promises";
import { isMatching, P } from "ts-pattern";
import { type DJ, DJPattern } from "../patterns";

export type { DJ } from "../patterns";

export async function fetchDJs(url: URL): Promise<DJ[]> {
	const source = await readFile(url, "utf8");
	const data: unknown = JSON.parse(source);

	if (!isMatching({ data: P.array(DJPattern) }, data)) {
		throw new Error("DJ summary data has an unexpected format.");
	}

	return data.data;
}
