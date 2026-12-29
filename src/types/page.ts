export type Page =
	| {
			name: "explore" | "shows" | "djs" | "history";
	  }
	| {
			name: "dj_page" | "show_page" | "playlist_page";
			title: string;
	  }
	| {
			name: "tag_page" | "special_page";
			title: string;
			color: string;
	  };
