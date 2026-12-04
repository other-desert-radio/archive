import { readFile } from "node:fs/promises";
import { isMatching } from "ts-pattern";
import { type HydratedDJ, HydratedDJPattern } from "../patterns/hydrated-dj";

export type { HydratedDJ } from "../patterns/hydrated-dj";

export const fetchDJ = async (url: URL): Promise<HydratedDJ> => {
	const source = await readFile(url, "utf8");
	const data: unknown = JSON.parse(source);

	if (!isMatching({ data: HydratedDJPattern }, data)) {
		throw new Error("Hydrated DJ data has an unexpected format.");
	}

	return { ...data.data, bio: data.data.bio ?? undefined };
};
