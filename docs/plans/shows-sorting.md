# Shows sorting

Mode: chunked. Stop at every review boundary; approval of structure does not
authorize scaffolding without an explicit scaffolding request.

## Decisions

- Shows only; labeled native dropdown below search, separate from sticky search.
- One `SHOW_SORT_ENABLED = false` boolean; turn on locally for testing.
- Selected sort governs all search results before pagination; retain highlights.
- Sort changes reset to 20 cards and scroll to top. Back restores sort and cards.
- Disable changing sort until catalog initialization is ready.
- No dependencies, persistent preferences, or shared cross-view control.
- Compare titles with localeCompare; break ties by ID. Date sorts break ties by
  title, then ID. Never mutate catalog or matching-result arrays.

## Review sequence

1. Structure approved; scaffolding requested with "next!".
   Empty files: src/components/shows/utils/sort-shows.ts and
   tests/components/shows/sort-shows.test.ts. Existing runtime files unchanged.
2. Scaffolding complete: ShowSort (default, az, za, oldest, newest), comparator
   factory signature and throwing stub, optional initialSort prop. Disconnected
   from rendering; awaiting review.
3. UI only: flag, dropdown, selection state and CSS. Default order enabled;
   future choices disabled. Check flag states, keyboard and responsive layout.
   Review.
4. A–Z: comparator, memoized ordering before slice, offset/scroll reset,
   readiness guard and visit snapshot restoration. Flag off bypasses sorting.
   Review complete behavior.
5. Z–A: enable option, reverse title comparison, focused test. Review.
6. Oldest first: enable option, ascending date comparison, focused test. Review.
7. Newest first: enable option, descending dates; replace temporary default
   option/value with newest. Explicitly order initial server batch when enabled
   to match hydration. Review.
8. Integration: verify complete feature enabled, leave committed flag off.
   Default rollout requires separate approval. Review.

## Verification

- Focused ordering tests: mixed titles/dates, ties and unchanged source arrays.
- Pagination across initial 20 and subsequent batches; search plus sort.
- Query changes retain sort; sort changes reset offset; Back restores loaded
  cards and sort before scroll restoration.
- Loading, error and retry prevent sorting incomplete catalog; flag off retains
  existing behavior.
- Focused tests and required lint per applicable chunk; full tests, Astro check,
  build and existing performance budgets at integration.

## Current status

Scaffolding only. Comparator is an uncalled throwing stub; initialSort is an
optional contract only, not yet read or saved. Existing callers need no changes.
The test file stays empty until ordering behavior is implemented.
Verification: bun run lint passed (Biome, shell syntax, ESLint, TypeScript).
No behavior tests or browser checks run for disconnected scaffolding.
Next: approve scaffolding, then implement the flag and UI-only chunk.
