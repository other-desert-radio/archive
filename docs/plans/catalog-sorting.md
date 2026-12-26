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

Structure approved; scaffolding requested with "next".
SortControl now declares typed value/options/onChange, optional disabled and
required aria-label. Its string generic preserves each view's sort union.
The component remains an uncalled throwing stub; CSS and tests stay empty.
No callers changed. Await scaffolding approval before implementing the control
and replacing Shows' inline dropdown in the first implementation chunk.
Verification: lint (including TypeScript) and documentation checks passed.
No behavior tests needed for disconnected scaffolding.

Prior Shows return-link browser regression remains unverified. Existing edits
to tests/search-navigation.browser.mjs are preserved.
