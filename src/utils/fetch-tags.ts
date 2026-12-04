import { readFile } from "node:fs/promises";
import { isMatching, P } from "ts-pattern";
import { type TagMap, TagPattern } from "../patterns/tag";

export type { ID, Tag, TagMap } from "../patterns/tag";

export async function fetchTags(url: URL): Promise<TagMap> {
	const source = await readFile(url, "utf8");
	const data: unknown = JSON.parse(source);

	if (!isMatching({ data: P.array(TagPattern) }, data)) {
		throw new Error("Tag data has an unexpected format.");
	}

	return new Map(data.data.map((tag) => [tag.id, tag]));
}
