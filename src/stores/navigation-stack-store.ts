import type { Page } from "../types/page";
import { isRootPage } from "../types/root-page";

export type NavigationPage = {
	name: Page["name"];
	pageTitle: string;
	href: string;
	historyIndex?: number;
};

export class NavigationStackStore {
	private pages: NavigationPage[] = [];

	get stack(): readonly NavigationPage[] {
		return this.pages;
	}

	public push(page: NavigationPage): void {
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
	}

	public pop(): NavigationPage | undefined {
		return this.pages.pop();
	}

	public peek(): NavigationPage | undefined {
		return this.pages.at(-1);
	}
}
