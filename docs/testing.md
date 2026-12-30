# Testing and verification

For features and behavior changes, add or update focused automated tests. If
practical coverage is unavailable, explain why in the handoff. Put headless
tests under `tests/`, mirroring source folders when useful (for example
`tests/components/mixcloud/` or `tests/stores/audio/`); reusable fixtures belong
in `tests/res/`. Run the smallest relevant checks and report results.

## Meaningful coverage

Use the existing Bun test framework and repository fixtures. Test observable
behavior at the appropriate boundary: inputs/outputs, error paths and required
side effects. Avoid assertions tied to private helper ordering or incidental
implementation details. Add focused coverage as implementation units become
functional; scaffolding does not need tests that only assert "Not implemented".
After integration, verify the complete behavior as well as individual units.
Use browser checks where hydration or layout cannot be established headlessly.

## Commands

- Astro pages, layouts or content: `bun run check`.
- TypeScript, CSS, JavaScript or configuration: `bun run lint` (read-only
  Biome, shell syntax, ESLint and TypeScript checks).
- Unit-tested behavior: `bun run test`. The detail-image regression test also
  builds the site and checks large artwork and matching alt text.
- Routing, deployment or production behavior: `bun run build`.
- Broad implementation changes: lint, check and build.
- Exported archive resources: run `bun run build`, then
  `bun run validate:resources` against `dist/resources/`. An optional directory
  argument validates other exports, for example
  `bun run validate:resources public/resources`.
- Documentation only: `bun run docs:check`; no dev server or UI claims needed.

## Required GitHub test check

The `Tests` workflow runs `bun run test` on pull requests, pushes to `main`,
and merge groups. To enforce passing tests before merging, configure a branch
protection rule or ruleset for `main`, enable **Require status checks to pass
before merging**, and select the `Tests` check after its first workflow run.
The workflow also exposes a separate `Validate resources` job that builds the
site and validates the built resource exports. Require that check as well to
block merging when resource validation fails.
The workflow alone does not enforce merge restrictions.

## Dependency-cache regression

Vite dependency caches are separated by command and mode (for example,
`node_modules/.vite-serve-development` and
`node_modules/.vite-serve-production`) in `astro.config.mjs`. Astro's content
sync also creates a Vite server during production builds, so command alone
does not isolate its cache from the development server. This lets production
builds, including build-based tests, run alongside the dev server without
overwriting its React development runtime. A shared cache previously caused
miniplayer text to render on the server and disappear during hydration after
refresh (`jsxDEV is not a function`). After changing this configuration,
restart the background dev server and reload the browser.

For this regression, check the hydrated miniplayer text after a full refresh,
run `bun run build` while dev is running, then refresh again and navigate from
SHOWS to DJs. Text must remain visible and the persisted island must retain
its DOM identity. This browser check passed with the separate caches; the
existing generated-HTML test cannot detect a client runtime hydration failure.

## Performance regression suite

Run `bun run test:performance`. Install `agent-browser@0.38.1` and run
`agent-browser install` first (Linux CI uses `--with-deps`). The command builds
production output, checks gzip budgets, and runs real Chromium touch input at an
iPhone viewport against its own local fixture server. No preview server or
external artwork service is required. The Performance regressions workflow runs
the unit suite (including image-loading and routing contracts), then this command
on pull requests and pushes to main.

- All four prefetched category tabs must render within 400ms, without another HTML
  request. Timing includes native transition readiness and two animation frames.
  Tap-to-click must stay below 150ms. An unprefetched control verifies the injected
  800ms HTML delay. Both native prefetch and Safari's fetch-prefetch fallback run.
- Cold DJ, show and tag details, and their return links, must use client
  navigation with exactly one HTML request. Main content must reach a render
  opportunity within 1300ms, including the injected 800ms network delay. Artwork
  takes 2000ms; DJ/show content must be visible before it finishes. Prefetching
  is disabled and HTML is not cached for these cases.
- All emitted JS combined has a 105 KiB gzip budget; all CSS combined has a
  5 KiB budget. Root HTML allows 20.2 KiB for 20 initial cards and their hydration data;
  Explore allows 14 KiB for the current tag catalog, DJs 16 KiB, and Saved 7 KiB. The root allowance includes the shared search-history
  markup and asset references.
  Search hydrates DJs with catalog props containing only tags displayed by its
  cards. Explore keeps its links static and hydrates only the input. The JS
  budget includes shared search behavior.
  Category HTML includes Astro's inline hydration runtime and the shared tab controller.
  Show details allow 8 KiB, DJ details 12 KiB, and tag details 16.5 KiB. DJ and
  tag details include hydrated show grids with title/tag overlays and local playback progress;
  grids serialize only the artwork fields and tags they display. Failures print measurements; investigate growth before raising a
  limit. These are transfer-size guards, not device-speed guarantees.

The suite does not emulate WebKit or replace physical iPhone checks. It measures
render opportunities, not pixel presentation or a Core Web Vitals score. Run it
after build-based unit tests finish; rebuilding removes files while its fixture
server is serving them. For an existing build, run
`bun tests/performance-budget.mjs` and `bun tests/mobile-navigation.browser.mjs`
individually. Build-based tests explicitly set `NODE_ENV=production` for
their child builds so Bun’s test environment does not emit development React
into the production output. Build-based tests allow 30 seconds for their build and
assertions instead of Bun’s default five-second test timeout.

## Responsive browser checks

For the split show-details dataset, build first, then run
`bun tests/show-details.browser.mjs` (requires `agent-browser`). It serves its own
production fixture and checks browsing and playback selection while details are
delayed, shared downloads, warm-cache reuse, failed-refresh preservation, retry,
and build-rendered descriptions outside React islands. It does not verify actual
Mixcloud audio playback.

For shared show artwork, build first, then run
`bun tests/square-show-card.browser.mjs`. It checks both interaction modes,
saved and live progress, completed badges, hydration, keyboard focus, and
DJ/tag links at phone and desktop widths. It requires `agent-browser`.

For search navigation, build first, then run
`bun tests/search-navigation.browser.mjs`. It serves its own production fixture
and checks query restoration after detail visits, fresh search on category-tab
navigation, and playlist query restoration. It requires `agent-browser` and does
not verify physical iOS focus zoom.

For reusable scroll reveal, run `bun tests/scroll-reveal.browser.mjs` (requires
`agent-browser`; no site build needed). Its isolated fixture checks multiple
strips, document-order stacking, reserved flow height, a generic sticky follower,
focus pinning, resize and scroll anchoring, return-to-flow docking, optional
masking, and cleanup/rebinding across Astro navigation events.

For playlist header reveal and content insets, build first, then run
`bun tests/playlist-scroll.browser.mjs`. It checks navbar/title/search stacking, floating search, title/action alignment,
rename focus, mobile focus, and controller rebinding after navigation.

For return-link independence from runtime catalogs, build first, then run
`bun tests/return-links.browser.mjs`. It verifies the fixed labels and destinations
for all detail types with failed catalog requests, unavailable IndexedDB and legacy
return-context query parameters. It also checks navbar hide/reveal, reserved
height, mobile width and equal insets on detail pages.

For player navigation and the viewport background, start `bun run preview`
after building, then run `bun tests/player-navigation.browser.mjs` (requires
`agent-browser`). The browser regression uses a same-origin iframe to verify
its document and playback marker survive independently of the replaced header
during category-tab and back/forward navigation without reloading. Detail links must preserve the document and playback
and return links must restore the fixed category destination.
It also checks viewport background sizing and
horizontal overflow at 320px, 332px, 750px and 1440px. Physical iOS rendering
and external Mixcloud playback require a device check.

For DJ card CSS changes, check `/djs` at 320px, 332px, 750px
and desktop widths. Names/tags must wrap without horizontal overflow or page
scale changes when switching from SHOWS to DJs. Server-rendered tests cannot
compute layout. For broader layout changes, use the acceptance guidance in
[CSS](css.md#responsive-density).
