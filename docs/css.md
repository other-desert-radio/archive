# CSS conventions

- Put shared CSS variables in `src/styles/styles.css` and reuse them across
  components.
- Use `rem` for spacing, typography, and component sizing. Keep the viewport
  breakpoints below in `px`.
- Build highly responsive layouts: adapt to available width, let text and
  controls wrap, and avoid horizontal overflow. Verify narrow phones through
  wide desktops.
- Prefer bounded fluid sizes with `clamp()` and percentage widths over fixed
  sizes at every breakpoint. Cap images at their container width; avoid fixed
  flex bases that become heights when a row stacks into a column.
- Keep wide listing grids within the shared page container without an additional
  width cap. Category and playlist-detail content uses an extra `--space-xs` inset on both
  sides, doubled to `--space-sm` from 1023px; tabs and search retain the outer
  page alignment.
- `BaseLayout` constrains main width; content owns horizontal spacing through
  `.page-inset`. Horizontal card rows use `.gutter-scroll` for internal padding
  so cards can scroll through both gutters while preserving first/last alignment.
  Both reuse safe-area-aware `--page-inset-left` and `--page-inset-right` tokens.
  Rows normally stay within the centered main container on screens wider than
  its cap. History, DJ and tag details use a full-width main: `.page-inset` keeps
  tabs, headings and ordinary content capped, while scrolling rows reach both
  device edges. Their internal padding includes the centered content offset so
  end cards still align with the headings.
- Bottom page spacing belongs to `BaseLayout`'s main container, which adds
  `--container-grid-padding-bottom` and the bottom safe-area inset. Listing
  components must not duplicate that padding.

Status bar colors are configured in `src/utils/status-bar.ts`: Shows, DJs and
Saved use white; Explore uses `#cdc2bb`; all detail pages use black. Fullscreen
playback overrides the page color with black; dismissal restores the configured
page color. Scrolling does not change it. `theme-color` and an iOS fixed top-edge
`.safari-status-bar-tint` share this color. The root canvas and fixed background
layer retain the white/Explore background beneath Safari's bottom controls.
The tint has a minimum height of `0.5rem`. The shared `--safari-content-offset`
reserves its height above page content, floating navigation, sticky rows and
fullscreen player controls on iOS.

## Breakpoints

Reuse these viewport widths in CSS media queries. Do not invent new breakpoint
numbers or convert them to nearby `rem` values.

| Size | Breakpoint |
| --- | --- |
| Small phone | `400px` |
| Phone | `600px` |
| Tablet | `750px` |
| Small desktop | `1023px` |
| Detail grid | `1200px` |
| Large desktop | `1600px` |
| Extra-large desktop | `1800px` |

Use `min-width` for styles at and above a breakpoint, and `max-width` for styles
at and below it.

## Responsive density

Shared presentation tokens live in `src/styles/styles.css`. Keep the root
font size at `100%`; use `--density-unit` and the semantic typography, spacing,
artwork, and border tokens for visible sizes. The density unit is `0.8rem`
through 1600px, grows fluidly between 1600px and 1800px, and is `1rem` at
1800px and above. This approximates an 80% presentation on laptops while
preserving browser font preferences and the existing wide-screen sizes.
Container width caps remain unscaled to preserve large-screen alignment.

Show listings use two columns from 1023px. DJ listings retain two columns
above 1023px and three from 1800px. Phone stacking and title reductions remain
in place. DJ detail artwork uses a bounded fluid column at 40% of the available
width, with a single-column layout at 600px and below. Verify these layouts in the browser, including long names and
tags, at 320px, 332px, 750px, 1440px, and wide desktop widths.

The page-level controller in `src/components/scroll-reveal.ts` coordinates all
`data-scroll-reveal` containers in document order. Each container has a direct
`data-scroll-reveal-strip` child: the container reserves its measured height,
while the strip scrolls away and returns as part of a fixed stack on upscroll.
Upscroll starts revealing the stack only once all its strips have left the viewport;
partially visible titles remain in normal flow.
Floating strips retain their offsets while hidden and share one travel distance,
so the stack moves together with the same easing as a single category strip.
Sticky card-row offsets animate with that easing too; docking and reduced motion
keep their immediate handoff. Sticky card rows share the search follower layer
above the background mask and below revealed titles.
A sticky follower uses `data-scroll-reveal-follow` immediately after an empty
`data-scroll-reveal-anchor` element; its offset follows the revealed stack.
A row that already owns its sticky positioning uses `data-scroll-reveal-mask-follow`
instead to extend the background mask through its height when pinned, without
changing its movement. It uses the same preceding anchor.
Movement, focus pinning, inert state, resizing and Astro cleanup belong to the
controller rather than individual components. The page publishes the visible
stack height as `--scroll-reveal-height` and emits `scroll-reveal:change` when it
changes; existing sticky card rows use that notification to update their offset
and intersection boundary without tracking scroll direction themselves. The
existing 8px directional threshold and 240ms easing apply to all strips and followers. A component opts
into the stationary page-background mask with `data-scroll-reveal-mask` on its
container; movement alone does not create a background mask.

Category tabs and the playlist title/actions use this controller and opt into
background masking. Search uses the generic follower markers and owns its field
styling. The playlist header includes its title, rename/delete
controls and storage notice. Detail navigation uses the same reveal markers on
every detail page. On playlist details the navbar and title/actions reveal in
document order, with search below their combined height; neither remains pinned
while scrolling downward. DJ detail names use the same reveal markers below the
navbar, with the sticky tag row following their combined height. The DJ tag row
uses a transparent background over the extended page-background mask while the
name is revealed, and a white background when pinned on its own. Explore detail tag and special blocks keep their large size: they scroll away
on downscroll and reveal beneath the navbar on upscroll. Their strip preserves
`--space-md` spacing above and below the block (no top spacing on iOS at 600px
and below), with a transparent DJ row over the
extended background mask. Compact resizing and permanently pinned tag modes are
not part of this behavior. Detail reveal movement uses 400ms with the same easing as
category tabs, which retain 240ms.
Category tabs wrap when needed, with 75% of the large tab font size and reduced
gaps at 750px and below. Tabs stay left aligned at every viewport width.
Category pages omit the black detail navbar and place the archive title inside the
tab strip at the top of the page. The title reveals with the tabs, and search sticks at the viewport top
without changing width. After the tabs leave the viewport, 8px of upward movement
reveals them above search; 8px downward hides them. Pointer movement does not reveal the tabs. Mobile overscroll beyond the page edges is ignored. A stationary copy of the page
background masks content behind the reveal. Tab height is reserved in flow and
measured on resize; search retains its flow height when floating. Safe-area insets
apply to both. Hidden tabs are inert, and reduced motion disables the 240ms
transitions. Returning to the top hands revealed tabs back to normal flow and
removes the search offset without a trailing animation or background wipe. On devices with a coarse pointer (including touch tablets), tapping the floating search input focuses it
and reveals the tabs without scrolling the page. Search focus reveals the full tabs view. A touch scroll gesture outside search
blurs the input, dismisses the keyboard and collapses the tabs to floating search.
Keyboard-dismissal scroll adjustments keep the tabs collapsed until the next touch gesture. Astro navigation rebinds the controller and clears reveal offsets.
Search inputs and adjacent sort controls share transparent backgrounds in flow,
white backgrounds while floating, and the same floating shadow. Explore search
and sort controls keep white backgrounds in every state. Focus gives only
the focused control a white background and inset border emphasis.
Navigation items wrap naturally when
their combined widths exceed the available space. Keep the return link together, and
allow the navigation title to wrap within its own line on tiny screens.
Hover effects are limited to `(hover: hover) and (pointer: fine)`; links and
buttons use `touch-action: manipulation` to avoid waiting for double taps.
The shared layout renders a decorative fixed background layer at z-index 0,
with page content above it. Both the root canvas and background layer use `100lvh` (`100vh` fallback),
so the image size stays stable as mobile browser controls expand or collapse.
Content retains `100dvh` minimum sizing.
Both layers center the background with `cover` sizing and no repetition,
filling the viewport while preserving the image proportions. Explore, tag detail and special detail pages use `backgrounds/background-explore.webp`; all other pages
use `backgrounds/background-white.webp`. At 600px and below, each switches to its
`-vertical.webp` variant. Explore backgrounds use `rgb(205, 194, 187)`
while the image loads. `BaseLayout` selects the background on the root element. The root canvas uses
the same image, and `viewport-fit=cover` allows it to
extend into safe areas; keep safe-area padding on content, not the image.
Use neither fixed background attachment nor a negative-z-index pseudo-element.
Detail navigation fits its contents, with equal `--space-md` top and side insets
that respect safe areas. The bar uses zero vertical padding via `--nav-padding-block`, a density-scaled
`--nav-height` minimum height, and `--space-md` horizontal padding and displays Other Desert Radio / ARCHIVE beside the return link. ARCHIVE links to Shows and underlines on hover.
The detail navbar displays the full in-memory navigation trail after ARCHIVE,
with slash separators and every entry linked, including the current page.
Overview entries appear as ARCHIVE, linking to the visited overview; direct
detail visits use their category overview as the ARCHIVE destination.
The trail is collapsed by default. On devices with hover and a fine pointer,
hovering or focusing the navbar expands its black background to the right
over 180ms with `ease`, matching the backend sidebar. It expands to the measured
breadcrumb width, then fades in the text over 90ms. On collapse the text fades
out before the width shrinks. The background also grows 15% above and below,
keeping the text centered and stationary. The navbar never wraps. Older breadcrumb entries after ARCHIVE collapse into a single `/ … /` marker,
oldest first, until the trail fits. The current title truncates in the middle only
when it cannot fit on its own. Each entry preserves its full
titles in tooltips and accessible labels. Resizing recalculates the available
breadcrumb width. Reduced motion disables the transition.
Touch devices keep the trail hidden.
At 600px and below, the bar spans the viewport with no outer insets;
safe-area padding moves inside the bar. The return arrow and page title are followed by a bold ARCHIVE link and right-aligned Other Desert Radio.
The mobile ARCHIVE link appears only when the navigation trail has a previous
detail page; direct visits and returns to Shows, DJs, Explore or Saved hide it.
The back button remains visible in all these states. Root destinations use
SHOWS, DJs, EXPLORE and SAVED as their back labels.
The back label uses available space on desktop and is capped at 40% of the navigation
width on mobile for breathing room. It shrinks with an ellipsis when space is tight, keeping its arrow,
ARCHIVE and the site title visible.

Player-specific layout and iframe persistence are documented in
[Miniplayer](miniplayer.md).
