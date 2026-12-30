import type { Page } from "../types/page";
import { isRootPage, type RootPage } from "../types/root-page";

export type NavigationPage = {
	name: Page["name"];
	pageTitle: string;
	href: string;
	historyIndex?: number;
	rootPage?: RootPage;
};

export class NavigationStackStore {
	private pages: NavigationPage[] = [];
	private trails = new Map<number, NavigationPage[]>();

	get stack(): readonly NavigationPage[] {
		return this.pages;
	}

	public push(page: NavigationPage, restoreTrail = true): void {
		if (page.historyIndex !== undefined) {
			const trail = this.trails.get(page.historyIndex);
			if (restoreTrail && trail?.at(-1)?.href === page.href) {
				this.pages = [...trail];
				return;
			}
			// A fresh visit after Back replaces the forward history branch.
			for (const index of this.trails.keys()) {
				if (index >= page.historyIndex) {
					this.trails.delete(index);
				}
			}
		}
		/**
		 * reset the stack if you go back to root
		 */
		if (isRootPage(page.name)) {
			this.pages.length = 0;
		}
		/*
		 * if this page already exists, truncate the breadcrumbs
		 */
		const index = this.pages.findIndex((entry) => entry.href === page.href);
		if (index !== -1) {
			this.pages.splice(index);
		}

		this.pages.push(page);
		if (page.historyIndex !== undefined) {
			this.trails.set(page.historyIndex, [...this.pages]);
		}
	}

	public pop(): NavigationPage | undefined {
		return this.pages.pop();
	}

	public peek(): NavigationPage | undefined {
		return this.pages.at(-1);
	}
}
