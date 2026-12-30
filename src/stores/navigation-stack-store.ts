type NavigationPage = {
	pageTitle: string;
};

export class NavigationStackStore {
	public readonly stack: NavigationPage[] = [];

	public push(page: NavigationPage) {}

	public pop(): NavigationPage {}

	public peek(): NavigationPage {}
}
