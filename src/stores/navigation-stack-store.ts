type NavigationPage = {
	pageTitle: string;
	href: string;
};

export class NavigationStackStore {
	private pages: NavigationPage[] = [];

	get stack(): readonly NavigationPage[] {
		return this.pages;
	}

	public push(page: NavigationPage): void {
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
