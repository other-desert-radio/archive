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
- Keep wide listing grids aligned with the category tabs; avoid an additional
  width cap or side inset within the shared page container.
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

## Breakpoints

Reuse these viewport widths in CSS media queries. Do not invent new breakpoint
numbers or convert them to nearby `rem` values.

| Size | Breakpoint |
| --- | --- |
| Small phone | `400px` |
| Phone | `600px` |
| Tablet | `750px` |
| Small desktop | `1023px` |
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

Category tabs use large fluid lettering and fit all four destinations on one row.
The active destination uses bold without an underline. Tabs scroll away naturally;
after 8px upward movement they return above the sticky root-page search.
One stationary backdrop repeats the fixed page image at viewport size; the moving
tab strip stays transparent to avoid shifting the image during reveals. The mask extends
across the viewport through the pinned search and its padding, including Explore,
so scrolling cards stay hidden behind both controls during the upward reveal.
Scrolling down removes that mask; only the search field stays white. Search uses a
flow marker to detect sticking, and the first typed change after focus returns
to the page top; focusing alone preserves scrolling.
An 8px downward movement hides them again. Direction changes reset the accumulated
movement. Transforms animate over 180ms without changing document geometry;
reduced motion disables transitions. Detail pages use a floating contextual return
link with a visited-route menu, opened by hover, keyboard focus, or a first touch tap. A second touch tap
follows the contextual return link. Its floating black box expands around the route list with the admin sidebar’s 180ms easing.
Tag and special details keep a full-width colored navigation bar fixed at the top;
the large title below remains a content-sized box. DJ and Explore detail titles
appear centered in the nav after their large headings scroll away. Tag titles
stay italic; DJ nav titles use regular weight. Fixed detail navs reserve their
height so initial headings clear the floating return control.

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
Navigation vertical padding belongs to the return link and title text only.

Player-specific layout and iframe persistence are documented in
[Miniplayer](miniplayer.md).
