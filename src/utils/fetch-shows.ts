import { readFile } from "node:fs/promises";
import { isMatching, P } from "ts-pattern";
import { type Show, ShowPattern } from "../patterns/show";

export type { Show } from "../patterns/show";

export const fetchShows = async (url: URL): Promise<Show[]> => {
	const source = await readFile(url, "utf8");
	const data: unknown = JSON.parse(source);

	if (!isMatching({ data: P.array(ShowPattern) }, data)) {
		throw new Error("Show data has an unexpected format.");
	}

	return data.data;
};
