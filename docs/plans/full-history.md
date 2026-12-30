# Full history page

Mode: chunked. Stop at each structure, scaffolding and implementation review boundary.

## Decisions

- Keep the Saved heading “Recently Played”. Add a lowercase “see all” link on the right of a full-width, page-inset heading row.
- Link to `/playlists/?view=history`, using the existing playlist Astro route and React detail page, titled “History”, returning to Saved.
- Show each played show once, newest latest-session `updatedAt` first; the Saved preview remains limited to ten.
- Reuse playlist detail layout and cards. History cards show “Played on” with the existing local date/time format, with no notes or edit action.
- Keep the empty Saved preview hidden, including its heading and link.
- Search History by show title with the existing search utilities and a separate `history` query key; retain unavailable show references.
- No storage changes, new dependencies, clearing controls or individual-session view.
- History mode takes precedence over an `id` parameter. Existing `/playlists/?id=...` behavior stays unchanged.
- Reuse the route's existing detail-page registration, status bar and noindex handling. Set the browser-tab title to “History | Other Desert Radio” after history mode loads; the static title remains shared.

## File structure

No new production files or shared-layout extraction are needed. Reuse existing playlist/history tests and browser fixtures; add coverage there.

Existing files to modify during implementation:

- `src/pages/playlists/_PlaylistPage.tsx`: select history mode from the query string; reuse header, search, grid and states. In history mode show “History” and a local-history disclaimer, and omit rename/delete controls and editing modals.
- `src/pages/playlists/usePlaylistShows.ts`: extend the existing subscription/resolver for history mode, deriving entries from playback records without persisting a synthetic playlist.
- `src/components/playlists/PlaylistShowCard.tsx`: support history metadata and no edit action; preserve playlist dates, notes and editing.
- Existing playlist page/card styles: reuse directly.
- `src/components/history/HistoryPane.tsx` and its CSS: heading row and link.
- Existing history/playlist tests and browser fixtures as required by changed contracts.
- `docs/architecture.md`: document history mode on the existing playlist route.

Data flow: query string → existing PlaylistPage mode → usePlaylistShows using PlaybackStore + ShowStore → existing detail grid and PlaylistShowCard. History mode is read-only; playlist mutations remain in the playlist path.

The earlier structure's eight empty production/test files still exist. Remove them during the next structure correction, after confirming they remain empty: `src/pages/history.astro`, `src/components/history/HistoryPage.tsx`, `src/components/history/useHistoryShows.ts`, both files in `src/components/collections/`, `tests/components/history/history-page.test.tsx`, `tests/components/history/history-shows.test.ts`, and `tests/components/collections/collection-show-card.test.tsx`.

## Progress and review gates

- [x] Inspect existing code and propose structure.
- [x] Create initial empty files; leave existing application files unchanged.
- [x] Revise plan to reuse the playlist route/page at the user's request.
- [ ] Correct structure by removing obsolete empty files; stop for review. **Next action.**
- [ ] Structure approval and explicit scaffolding request.
- [ ] Scaffold typed contracts and disconnected orchestration; stop for review.
- [ ] Unit 1: adapt existing card presentation for read-only history; stop for review.
- [ ] Unit 2: history resolution, ordering, search and focused tests; stop for review.
- [ ] Unit 3: integrate history mode into the playlist page, Saved link and states; stop for review.
- [ ] Unit 4: integrated verification and architecture documentation; final review.

## Verification

- Test unique shows, latest-session ordering/date, more than ten records, empty history, title search and unavailable shows.
- Test read-only history cards and preserved playlist notes/editing.
- Test history query selection, precedence over `id`, unchanged playlist URLs, and the “see all” destination.
- Run focused tests, lint, Astro check and build after implementation.
- Browser-check responsive heading/grid, keyboard navigation, search, player progress and client navigation; run relevant playlist regressions.
- Large histories render without pagination initially; assess performance during integrated verification.

Structure correction: remove only obsolete files that remain empty. No behavioral test claims before implementation.
