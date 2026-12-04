export type StoreStats = {
	name: string;
	remoteVersion: number;
	localVersion: number | undefined;
	entries: number;
	changes?: { added: number; removed: number } | undefined;
};

export function logStoreStats(stats: StoreStats): void {
	const gray = "color: #888; font-weight: normal";
	const normal = "color: inherit; font-weight: normal";
	const local =
		stats.localVersion === undefined ? "none" : `v${stats.localVersion}.0`;
	let output = `%c${stats.name}\n%c├─ remote: v${stats.remoteVersion}.0 · local: ${local}`;
	const styles = ["font-weight: bold", gray];
	const changes = [];
	if (stats.changes?.added) {
		changes.push({
			text: `+${stats.changes.added} added`,
			style: "color: #278044; font-weight: normal",
		});
	}
	if (stats.changes?.removed) {
		changes.push({ text: `−${stats.changes.removed} removed`, style: normal });
	}
	if (changes.length) {
		output += "\n%c├─ ";
		styles.push(gray);
		for (const [index, change] of changes.entries()) {
			if (index > 0) {
				output += "%c · ";
				styles.push(gray);
			}
			output += `%c${change.text}`;
			styles.push(change.style);
		}
	}
	output += `\n%c└─ %c${stats.entries} entries`;
	console.log(output, ...styles, gray, normal);
}
