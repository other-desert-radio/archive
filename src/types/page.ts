export type Page =
	| {
			name:
				| "explore"
				| "shows"
				| "djs"
				| "saved"
				| "dj_page"
				| "show_page"
				| "playlist_page";
	  }
	| {
			name: "tag_page" | "special_page";
			color: string;
	  };
