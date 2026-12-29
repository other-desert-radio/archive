# Architecture overview

This repository is a small static Astro site. This reference describes current boundaries and intentional static-first decisions; source and configuration own exact implementation details.

## Runtime and build

- Astro is the application framework and build tool.
- `astro.config.mjs` sets `output: "static"`, so production output is pre-rendered into `dist/` and does not require a server runtime.
- `.github/workflows/deploy-pages.yml` builds the static site with Bun and deploys `dist/` to GitHub Pages on pushes to `main`.
- `@astrojs/react` supports server-rendered archive components and the hydrated
  miniplayer island below the shared navigation.
- The project targets Node.js `>=22.12.0` and uses Bun for package scripts and lockfile management.

## Source layout

```text
src/
├── layouts/            Shared page shells; `BaseLayout.astro` owns global CSS
├── components/         Shared UI; mixcloud/ contains the widget and API helpers
├── stores/             Shared store instances and React context
│   └── audio/          Playback state store and React subscription hook
├── pages/              File-based routes; `index.astro` is `/`
├── styles/             Global stylesheet and shared design tokens
└── utils/              Build-time data readers and validators

public/                 Static assets copied to the site root unchanged
├── assets/icons/       Play and pause SVGs for show-card controls
├── background.jpeg
└── fonts/              WOFF2 webfont files and the Space Mono license

scripts/                Repository maintenance scripts
└── setup-hooks.sh

astro.config.mjs        Astro configuration and integrations
package.json            Commands, dependencies, and runtime requirements
dist/                   Generated static build output (do not edit by hand)
.astro/                 Astro-generated types and development metadata
```

The Mixcloud widget and helpers are exported through
`src/components/mixcloud/index.ts`. Store APIs are exported through
`src/stores/index.ts`, with playback exports also available through
`src/stores/audio/index.ts`. Internal store imports use their defining modules
to avoid circular dependencies through the barrels.

## Request and rendering flow

Store construction is side-effect free during server rendering. `useStores()`
starts shared initialization in a React effect, which runs only in the browser.
The composition root initializes `VersionsStore` first, then ShowStore and TagStore in sequence.
After that initialization resolves, `useStores()` starts ShowDetailStore in the
background. Details are outside the shared blocking promise; failures are logged
without failing browsing or playback. Direct browser consumers can initialize
ShowDetailStore independently, sharing its pending request with other consumers.
The store publishes cached descriptions and tracklists before refreshing their
independent revision, commits replacements atomically, and permits retry after
failure. A revision mismatch refreshes the manifest and retries once.
Browser consumers separately initialize PlaybackStore and PlaylistStore so catalog refresh failures
do not prevent reading local playback progress or playlists. The Mixcloud adapter also awaits
that shared local initialization before loading a selection.
VersionsStore fetches and validates the shared manifest and reads locally cached
revisions from metadata. Dataset stores consume its cached/published revision getters.
After a dataset and revision commit atomically, `VersionsStore.refreshCached()`
reloads the committed revisions; fetching a manifest never advances them. Concurrent consumers share one initialization promise;
a failed attempt rejects and permits a later retry. Individual stores do not
need browser guards in their constructors.

PlaylistStore owns local user playlists in the `playlists` IndexedDB object store,
keyed by UUID strings. It does not participate in catalog revision tracking.
Each playlist has a required `type` of `user` or `liked`. Initialization atomically
ensures one empty "Liked Shows" playlist exists before loading records, preserving
an existing default's UUID and contents. The check and insertion share one IndexedDB
read/write transaction so concurrent initializations cannot create duplicate defaults.
Ordinary creation always uses `user`; the `liked` playlist cannot be renamed or
deleted, but its shows and notes remain editable. No legacy-record conversion is
performed.
Its methods accept named parameter objects using `playlistId` and `showId`.
Mutations await local initialization and run serially, persisting before publishing
new state; failed writes reject without changing memory and allow later retries.
Playlist and entry types are deeply readonly. Reads share frozen records and a
cached snapshot without copying or sorting; callers choose presentation order.
Entries retain insertion order, UTC ISO timestamps and optional notes. Duplicate
shows reject, and missing catalog references remain stored for callers to resolve
through ShowStore. Storage is local to the browser; remote sync, cross-tab edit
coordination and sharing are not implemented. History lists local playlists, including
Liked Shows. Each links to `/playlists/?id=<id>` under the configured base path.
The static Astro shell hosts a React component that reads the query ID on mount
and resolves it through PlaylistStore; missing IDs show a browser-local not-found
message. User playlists can be renamed inline and deleted after confirmation; successful
deletion returns to History through the client router. ConfirmationModal supplies
configurable content and actions, including a red destructive primary action.
Playlist loading is independent of the catalog. After catalog initialization,
the page renders PlaylistShowCard in a responsive grid with up to four columns, newest additions first,
retaining unavailable references and offering retry when catalog loading fails.
Each playlist card has playable artwork above an optional note with the entry's
local update time. Chins with notes have a white background and border; tags are
temporarily toggled off in PlaylistShowCard.

ShowStore and TagStore first load their cached records into memory, then check
the published revision.
Changed exports replace the dataset and its revision metadata in one transaction; memory is
replaced only after a successful save. Failed refreshes retain cached records while
rejecting initialization. `get()` and `getAll()` read memory synchronously; callers
must await shared initialization when they require fresh data. Browser show and tag fetches
trust the first-party record structure, while checking HTTP status and export revision;
the [publishing gate](deployment.md) validates the built exports before upload
and runs in PR checks.

`BaseLayout.astro` includes Astro's `ClientRouter` on every page, with root
and body transition animations disabled and an immediate swap fallback.
Internal archive links use client routing to preserve playback.
The site still builds to static HTML; initial visits load a full document.
Tag and special pages share `layouts/ExploreDetail.astro` and return to Explore.
Special routes preserve their published show-ID order, omit unavailable shows,
and derive their DJ row from those shows. Their show and DJ links carry
`fromSpecial`; navigation resolves known IDs from build-time special metadata. Their show and DJ links carry `fromTag`; shared
navigation embeds tag IDs and titles during the build and resolves the query
against that snapshot in the browser on initial load and
`astro:page-load`, returning to the tag instead of the default listing.
Missing or invalid IDs retain the default SHOWS or DJs return destination.
Return-link resolution makes no catalog requests and does not depend on browser
stores or IndexedDB.

The shared header mounts a persisted React miniplayer backed by the audio store.
Show selections carry the full Show and a validated playback source. The widget
stays attached across category and detail navigation to avoid interrupting playback;
full reloads and navigation outside the archive end playback. See
[Miniplayer](miniplayer.md) for player data flow, adapter lifecycle, responsive
layout and iframe-preserving navigation.

`ShowsPane` is hydrated with `client:load`; each show card subscribes to playback
state and renders an artwork overlay control. The SHOWS listing renders its first 20 cards in static HTML. After shared
store initialization, an intersection observer appends batches of 20 from
ShowStore in the build-time catalog order. Pending initialization displays
“Loading shows...” below the cards; failed initialization offers a retry.
Only tags used by the first 20 cards are included in the island props;
subsequent cards use the initialized TagStore. Pagination limits rendered cards,
while revision refreshes still download the complete catalog. Before leaving
SHOWS, the island saves its loaded cards, offset and tags in memory per
ClientRouter history entry. On Back/Forward a wrapper around the router swap
mounts those cards synchronously before Astro applies the history scroll
position. Astro skips hydration for that already mounted root; its unmount
event releases the React root when navigating away. The `visits` map is keyed
by Astro’s `history.state.index` and lives only in module memory; scroll
coordinates remain owned by Astro. Refreshing clears these listing snapshots
and starts with 20 cards, independently of the catalog cached in IndexedDB.
The initial metadata and detail links retain their
server-rendered HTML. Show URLs are converted to validated Mixcloud keys
by `src/components/shows/show-playback.ts` before publishing playback requests.

Shows, DJs, Explore, and playlist detail each own a local search query through
the controlled SearchBar. The shared filterSearch helper trims queries, matches
case-insensitive substrings in caller-selected text, and preserves result order
and object references. Empty queries return all input items. Shows filters the
complete initialized catalog in listing order before pagination and saves its
query in history snapshots. DJs hydrate their build-time props and search names.
Both listings search DJ alternate names from the brief DJ catalog. The Shows
listing looks up alternate names by billed DJ ID.
Explore keeps its tag links static; a small search island filters their rendered
text without serializing the catalog again. Playlist search filters
resolved entries by show title or user note, keeping playback metadata attached;
unavailable entries can match their notes and remain stored when filtered out. Search
keeps its current query local; saved history is shared through SearchHistoryStore.
The focused search bar overlays a white history list with five rows before scrolling.
Shows, Explore, and DJs have separate newest-first histories. Clear, Enter, and
three seconds without typing save trimmed nonempty queries; blur and navigation
cancel pending saves. Reusing an exact query updates its timestamp; each row can
be reapplied or deleted. Playlist search has no saved history.

The shared useSearchQuery hook retains queries in module memory during detail
visits, keyed by page and playlist ID. Choosing a category tab clears this cache,
so category navigation starts a fresh search. Shows history snapshots still
restore their own query and pagination on Back/Forward. A full reload clears the
query cache. Touch search inputs use at least 16px text to avoid iOS focus zoom.

The companion useSearchSort hook keeps each listing's latest selected sort in
module memory for detail Back and return links. Category tabs and full reloads
reset it along with queries. Explicit Shows visit snapshots take precedence
over the latest cached sort. Query edits still select Relevance, and clearing
search selects the view's default order.

The archive listings use `src/pages/index.astro` for SHOWS and
`src/pages/djs.astro` for DJs. Both use `CategoryTabs.astro` to select the
active category. `src/pages/explore.astro` and `src/pages/history.astro`
provide page shells for the remaining tabs, using the shared layout and their
respective active category. Visible category tabs prefetch destination HTML
using Astro's viewport strategy so touch navigation can reuse the HTTP cache
without waiting for desktop hover. Astro retains its reduced-data and slow
connection safeguards. `src/utils/fetch-djs.ts` reads and validates
`public/resources/djs_brief.json` at build time. The DJ page passes its summaries
to the server-rendered `DJsPane` component, which links each title to its
static detail page. `src/pages/djs/[id].astro` loads the matching full DJ
profile during the build and generates one static detail page per DJ; it
renders the profile image, tags, socials, biography and show information.

Show detail routes still come from `shows.json`. During the build, their Astro
page reads `show_details.json` once and joins descriptions by show ID. Only the
current show's description is rendered into each page as backend-sanitized HTML;
missing or empty descriptions omit that section. Descriptions need no React
hydration or browser fetch on these pages. Tracklists remain in the details
dataset and browser store, without a tracklist UI or serialization into islands.

For the current site, a browser requests `/`, Astro resolves that URL to `src/pages/index.astro`, and the build emits a static `dist/index.html`. `src/layouts/BaseLayout.astro` provides the document shell and imports `src/styles/global.css`, which registers Space Mono and applies the base font to the page. Files in `public/` are available at root-relative URLs, such as `/background.jpeg` and `/fonts/space-mono-regular.woff2`.

As routes are added, place them under `src/pages/` using Astro's file-based routing and wrap them in `BaseLayout.astro` so the global styles and document metadata are consistently applied. Shared presentation should move into `src/components/`; reusable data or content can live in a dedicated `src/` module or Astro content collection when the project needs one. Keep browser-only interactivity isolated to React components or client-side scripts rather than introducing a runtime dependency for otherwise static pages.

## Related boundaries

Detail navigation displays links to visited pages after
`ARCHIVE`. Detail navigation has no Back button or radio-site prefix; root
category pages retain their `OTHER DESERT RADIO / ARCHIVE` title.
`Page` supplies each detail label explicitly;
`navigation-trail.ts` appends it on client navigation and stores the trail in
`history.state.odrNavigationTrail` as labels and URLs, preserving Astro's history and scroll fields.
Back/Forward and refresh restore that entry's trail. Replacing an entry replaces
its last entry. Clicking an earlier breadcrumb trims the trail to that entry.
Direct detail visits start with their own label, and entering
Explore, Shows, DJs or Saved resets the trail. Category pages retain their own
title/tab strip; the shared detail navbar remains hidden there.

Shared density tokens and layout standards live in [CSS](css.md).
Development commands live in [Workflow](development-workflow.md), verification
in [Testing](testing.md), and hosting/base-path behavior in [Deployment](deployment.md).

Archive JSON is read from `public/resources/` during builds by `src/utils/`.
Shared validation schemas and their inferred types live in `src/patterns/`;
fetch utilities also re-export their public result types. The site has no database connection. Change contracts at these
boundaries rather than introducing backend-only database conventions.

Archive payload files use `{ version, updatedAt, data }` envelopes. Readers
validate and unwrap `data`, preserving array payloads for shows, DJ summaries
and tags, and an object payload for each full DJ profile. The tag reader
returns its existing ID lookup map. Direct JSON imports also read `.data`.
Browser stores use envelope versions and `data_versions.json` to refresh shows
and tags. IndexedDB schema v3 adds a local `playback` store keyed by `showId`,
preserving existing shows, tags, and committed revision metadata during upgrades.
Schema v4 adds `playlists` keyed by `id`, preserving all existing records.
Schema v5 adds `search_shows`, `search_explore`, and `search_djs`, keyed by
`query`, with `{ query, date }` records and millisecond timestamps. History loads
independently of catalog refresh; serialized writes publish only after commit.
Schema v6 adds `show_details` keyed by `id`, preserving all existing stores and
records. Schema v7 adds `specials` keyed by `id`. SpecialStore initializes with
the catalog and atomically refreshes specials and their revision when published
versions differ; failed refreshes preserve the cached data. Dataset revisions remain independent of the IndexedDB schema version.
PlaybackStore provides independent local initialization, memory subscriptions,
and serialized retryable saves. A listen counts when the Mixcloud widget emits
`ended`, regardless of the starting position. Its history entry receives
`completedAt`; duplicate completion events count once. Pause, buffering, errors,
selection changes, clear, and reload preserve the unfinished session, including
its original start time and position. Playback after completion creates a new
session. There is no elapsed listening-time accounting or minimum duration.
Progress checkpoints save at five-second intervals; interruption events flush
pending records, and page exit attempts a final save. Initialization loads saved
sessions without closing them. The adapter ignores stale selection events and
trailing progress after completion until playback starts again.
Resume seeks wait for the widget's play event: a seek immediately after load can
report success but reset when audio starts. Tracking waits for the resume seek to
settle and uses actual reported positions. Completed shows start over, preserving
earlier sessions. Mixcloud can omit the play event after seeking from the end;
progress can confirm an explicit replay request, while trailing progress without
that request stays ignored. Replay sends seek and play in order without waiting
for the seek promise, which can remain unsettled after ended. Storage errors are
logged without stopping playback; if the initial read fails, tracking is disabled
for that selection to avoid overwriting unread history. A later selection retries
initialization. Failed saves retain
pending records and retry at subsequent checkpoints or playback boundaries.

## Archive image fields

Show records, DJ summaries, full DJ profiles, and DJs nested in shows carry
required `image_small` and `image_large` references. DJ listing cards use
`image_small`; DJ profile photos and show detail artwork use `image_large`.
Show cards use `image_small` for artwork and associated DJ photos.
