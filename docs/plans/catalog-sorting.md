# Shared catalog sorting

Mode: chunked. Stop for structure, scaffolding and implementation reviews.

## Agreed chunks

1. Extract Shows' dropdown, SVG arrow and CSS into shared SortControl. Preserve
   Shows behavior. Contract: value, options, onChange, disabled and aria-label.
2. Explore: A–Z, Z–A, Most shows (default), Least shows. Use existing tag and
   special counts. Introduce the small count-ordering helper for reuse by DJs.
3. DJs: reuse control and count-ordering helper; counts match existing cards.
4. Navigation and integration checks: retained queries, explicit sorts, layout.

Explore and DJs automatically select temporary Relevance on search changes;
clearing search selects Most shows. Keep search match evidence. Derive default
sorting from the restored query unless an explicit sort was restored, following
the Shows return-link fix. Relevance reuses existing search ranking.

## First chunk structure

- src/components/SortControl.tsx: new shared dropdown and decorative SVG.
- src/components/SortControl.module.css: move existing Shows control styles.
- tests/SortControl.test.tsx: focused shared-control coverage.
- src/components/shows/ShowsPane.tsx: later replace inline control.
- src/components/shows/ShowsPane.module.css: later remove moved styles.

Data flow: view-owned options and state -> shared control -> view change handler
-> existing matching, ordering and pagination. The control does not own sorting.

## Status

Structure and scaffolding approved. First implementation chunk complete:
SortControl renders the native select, validates selections against supplied
options and reports the typed value. Existing CSS and SVG moved unchanged;
Shows uses the shared control and retains its state, filtering and handlers.

Verification: 15 focused tests, lint, Astro check and production build passed.
Browser checks at 320px and 1440px passed: no overflow, SVG loads, A–Z can be
selected, search stays transparent and history closed when using the dropdown.
Full navigation/browser regression not rerun for this extraction.

Shared-control extraction approved. Explore structure approved and created:

- src/utils/sort-by-show-count.ts: shared options and implemented comparator.
- tests/sort-by-show-count.test.ts: all four orders, ties, zero counts and
  source-preservation coverage.
- Existing ExploreSearch, ExplorePane and ExplorePane tests: unchanged; will
  later receive the control/state, selected ordering and rendering coverage.

Scaffolding approved; comparator implementation requested with "next!".
All four orders implemented. Count sorts break ties by title, then ID;
alphabetical sorts break equal titles by ascending ID in either direction.
Relevance is excluded from comparator input because it keeps search ranking.
Comparator approved; Explore integration requested with "wire up the UI".
ExploreSearch now uses the shared control/options, derives a default from its
query, selects Relevance on query changes and Most shows when cleared.
ExplorePane uses the shared comparator and existing tag/special show counts.
Explore matches titles only, so equal relevance keeps its default count order.
DJs will reuse the same helper and options in the next chunk.
Verification: all 4 comparator tests, lint (including TypeScript) and
documentation checks passed. No browser checks for the disconnected helper.

Explore integration verification: 17 focused tests, lint, Astro check and build
passed. Browser checks at 320px and 1440px found no overflow; verified Z–A,
automatic Relevance during search, manual A–Z and clearing to Most shows.
Await review before starting DJs. Full navigation regression not rerun.

Explore initial-load correction: import shared control CSS directly in the
Astro page so its styles are present before hydration; give the shared arrow
intrinsic 16x16 dimensions to prevent oversized fallback rendering.
Verified initial HTML has the stylesheet and dimensions; 13 focused tests,
lint, Astro check and build pass. Physical iOS flash not independently tested.

Refresh correction: shared select now disables autocomplete to avoid native
form selection restoration conflicting with the page default. Added a reload
scenario to the browser regression. Chromium resets A–Z to Most shows and the
expected count order; original reported A–Z behavior was not reproduced here.
13 focused tests and lint pass; full browser suite remains unrun.

Shared appearance correction: SearchBar CSS now applies its background, focus
and floating shadow rules to both input and select. Removed the separate sort
focus outline. At rest both are transparent; each focuses independently; while
floating both are white with matching shadows. Browser computed-style checks,
15 focused tests and lint pass. Physical iOS not checked.

Prior Shows return-link browser regression remains unverified. Existing edits
to tests/search-navigation.browser.mjs are preserved.

## DJs chunk

Approved with "do it". DJsPane now uses shared SortControl, shared options and
getShowCountComparator. Counts are prepared once from the existing billed-show
index and reused by both comparator and cards. Most shows is the default;
query changes select temporary Relevance, clearing selects Most shows.
Restored cached queries derive Relevance when no explicit selection exists.
No new shared modules, dependencies or persistence added.

Added the shared control stylesheet to the DJ Astro page for initial rendering.
Updated image assertions to distinguish profile images from the decorative
dropdown arrow. Added count-order and retained-query relevance coverage.

Verification: 16 focused tests, lint, Astro check and build passed. Browser
verified all four sorts, search highlights/Relevance, manual A–Z during search,
clearing to Most shows, and no overflow at 320/332/750/1440/1800px.

Await DJs review before the final navigation/integration chunk. Full navigation
regression, physical iOS and performance budgets were not rerun in this chunk.

## Sort restoration

User approved a shared in-memory sort cache beside useSearchQuery. Added
useSearchSort with typed option validation and optional explicit snapshot
priority. Shows, Explore and DJs use it. Selecting a sort or changing a query
updates the cache; detail visits restore it. Category tabs clear both caches;
full refresh resets module memory. No persistent storage added.

Verified: 24 focused tests, lint, Astro check and build pass. Production browser
checks passed sort restoration on all three listings for Back and detail return
links, including manually sorting a search, query clear and category resets.
Improved category test waits to identify the destination before asserting.
The broader browser suite subsequently fails its Shows scroll-position
assertion after restoring loaded results; that issue is not resolved here.
Physical iOS and size budgets were not rerun.
