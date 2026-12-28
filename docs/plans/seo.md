# Archive SEO

Work proceeds in reviewed chunks. The temporary metadata preview is served from
`/tmp/odr-seo-preview` on localhost port 8765. Production changes remain pending.

## Approved metadata choices

- Titles end with ` | Other Desert Radio`. Home is `Shows`, the DJ directory is `DJs`,
  and DJ detail pages use the DJ name.
- Show titles use `Show Name - DJ Name | Other Desert Radio`. Multiple DJs are comma-separated.
- Directory descriptions use the exact user-supplied copy below.
- DJ descriptions use existing bios and show descriptions use existing show
  descriptions, converted from HTML to plain text. Missing copy is flagged.
- Show images use existing Mixcloud artwork. Other pages use existing artwork
  where appropriate. Missing images stay empty. Tag and special pages have no share image.
- History and playlists use `noindex` and are omitted from the sitemap.
- Allow conventional and AI search crawlers. Ask identified AI training crawlers
  to stay out through robots.txt.

## Pending work

- Review the temporary preview, including artwork selection and missing fields.
- Complete live robots, sitemap, redirect and 404 checks.
- Implement shared metadata, canonical URLs, robots.txt and sitemap generation.
- Audit static HTML navigation and context, then add supported structured data.
- Verify generated output and navigation title updates.

## Future tag and special share images

Generate tag images during the Astro build using each tag's existing color as
the background and its exact name in the site's bold italic font. Produce static
image assets and reference their absolute URLs in social metadata. Confirm font,
image dimensions, contrast and cropping during that future task. Until then,
omit tag and special share images, including DJ artwork and fallback images.

## Approved directory descriptions

- `/djs/` — Find DJs that have performed for Other Desert Radio.
- `/explore/` — Find Other Desert Radio shows based on genres or specials they're apart of.
- `/history/` — Your local playback history of shows on the Other Desert Radio archive.
- `/playlists/` — Your local playlists on the Other Desert Radio archive.
- `/` — Search, sort, and listen to shows that have been hosted on Other Desert Radio.

Generate special share images during the build as well, using the exact special
name in the same bold italic type. Confirm the special background treatment
during that future task. Reference the generated static images in social metadata.
