# Shows sorting

Mode: chunked. Stop at every review boundary; approval of structure does not
authorize scaffolding without an explicit scaffolding request.

## Decisions

- Shows only; native dropdown right of search in its shared flex/sticky row.
- No visible Sort label; retain aria-label. User approved removing the boolean;
  UI is always visible. SearchBar accepts optional children for trailing controls.
- Explicit initialSort = "newest"; no temporary "default" sort value.
- Search changes automatically select temporary Relevance, reusing existing
  best-field ranking. Clearing search selects Newest and hides Relevance.
- Explicitly selected sorts govern all results before pagination; retain highlights.
- Sort changes reset to 20 cards and scroll to top. Back restores sort and cards.
- Disable changing sort until catalog initialization is ready.
- No dependencies, persistent preferences, or shared cross-view control.
- Compare titles with localeCompare; break ties by ID. Date sorts break ties by
  title, then ID. Never mutate catalog or matching-result arrays.

## Review sequence

1. Structure and scaffolding approved.
2. UI approved, including shared sticky row, SVG arrow and spacing corrections.
3. A–Z and Newest implemented together so the default is functional. Memoized
   sort precedes pagination; controls await readiness; snapshots preserve sort.
   Initial server-rendered batch explicitly uses Newest.
4. User requested temporary Relevance and approved the result. Query changes
   select Relevance; clearing selects Newest. Manual sorts remain available.
5. User requested all remaining Shows criteria together: Z–A and Oldest are
   implemented and enabled. Explore and DJs remain outside this task.
6. Integration checks in progress; browser regression execution remains pending.

## Verification

- Focused ordering tests: mixed titles/dates, ties and unchanged source arrays.
- Pagination across initial 20 and subsequent batches; search plus sort.
- Query changes select Relevance (Newest when cleared); sort changes reset
  offset; Back restores loaded
  cards and sort before scroll restoration.
- Loading, error and retry prevent sorting incomplete catalog.
- Focused tests and required lint per applicable chunk; full tests, Astro check,
  build and existing performance budgets at integration.

## Current status

All Shows sorting options are implemented. No feature flag remains.
Comparator, controls, pagination reset, automatic search relevance and visit
snapshot restoration are wired. Existing browser regression now covers sort
choices, catalog failure/retry, pagination, relevance, clear and Back restoration.

Verification: 18 focused tests, all 325 unit tests, lint, Astro check and
production build passed. Production browser regression has not completed:
execution requires escalation and the approval requests were interrupted.
Physical iOS and browser-based performance checks remain deferred.
Static performance budgets: JS and root/history HTML pass; CSS exceeds its
budget by 252 bytes, and DJs/Explore plus DJ/show/tag detail HTML also exceed
their budgets. No budget limits changed; baseline attribution not established.
