# Shows sorting

Mode: chunked. Stop at every review boundary; approval of structure does not
authorize scaffolding without an explicit scaffolding request.

## Decisions

- Shows only; native dropdown right of search in its shared flex/sticky row.
- No visible Sort label; retain aria-label. User approved removing the boolean;
  UI is always visible. SearchBar accepts optional children for trailing controls.
- Explicit initialSort = "newest"; no temporary "default" sort value.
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
2. Scaffolding approved: ShowSort, comparator signature/stub, initialSort prop.
3. UI complete: shared search row, dropdown, explicit newest state and CSS.
   A–Z, Z–A and oldest remain disabled. Newest is selected but ordering is not
   wired yet. User requested layout corrections implemented; awaiting review.
4. A–Z: comparator, memoized ordering before slice, offset/scroll reset,
   readiness guard and visit snapshot restoration.
   Review complete behavior.
5. Z–A: enable option, reverse title comparison, focused test. Review.
6. Oldest first: enable option, ascending date comparison, focused test. Review.
7. Newest first: implement descending dates and explicitly order the initial
   server batch to match hydration. Review.
8. Integration: verify complete feature and review. No feature flag remains.

## Verification

- Focused ordering tests: mixed titles/dates, ties and unchanged source arrays.
- Pagination across initial 20 and subsequent batches; search plus sort.
- Query changes retain sort; sort changes reset offset; Back restores loaded
  cards and sort before scroll restoration.
- Loading, error and retry prevent sorting incomplete catalog.
- Focused tests and required lint per applicable chunk; full tests, Astro check,
  build and existing performance budgets at integration.

## Current status

UI only; comparator remains an uncalled throwing stub. Dropdown selection does
not reorder cards, reset pagination or restore sort yet. No sorting behavior
was added during the layout correction.

Checks: lint passed; focused SearchBar/ShowsPane tests passed. Browser confirmed
no overflow at 320, 332, 750, 1440 and 1800px, keyboard focus to dropdown, clear
button aligned within input, and input/dropdown aligned while sticky.
Physical iOS and full integration checks remain deferred.

UI correction: replace native dropdown arrow with the existing play.svg asset,
rotated downward and rendered black via CSS. Decorative image ignores pointer
events. Lint and 5 focused tests pass; browser confirms asset loads, native
arrow is removed and 320px layout has no overflow.

Next: approve UI chunk, then implement A–Z with pagination reset and history.
