# itch.io project page - answers for the "Edit game" form

<!--
The kit's template for a game's itch page text, made from jason-code conventions/build-and-ship/templates/itch-page.md.
`<command> itch listing --init` copies it to the game folder as itch-listing.md with the fields the game's build-config.json
knows already filled in (title, slug, version, copyright, contact, screenshot names). Fill the rest, then delete these comments.
`npm run build:itch` writes the filled file to dist/itch-io/itch-page.md beside the images it names.
The kit adds its own paragraph in front of the game's "Statement of AI usage" when the page is written, and the about screen
and README.txt show both, so write only the game's own paragraph and keep that heading as is.
The doctor warns while any angle-bracket placeholder is left in this file.
-->

Everything needed to fill in itch's "Edit game" form for **<Product Name>**, in the order the form asks. The files referenced live next to this document in `dist/itch-io/`. Source of this text: `itch-listing.md` in the game folder (edit that; `npm run build:itch` regenerates the folder).

Project URL: **https://<itch-user>.itch.io/<slug>**

---

## Title

<Product Name>

## Project URL (slug)

<slug>

*(lowercase, hyphens. It becomes part of the public URL and the share link in build-config.json, so pick it once.)*

## Short description or tagline

<one sentence, no more than about 100 characters, that doesn't repeat the title>

*(shown wherever itch links to the project. Mine usually end with what the game doesn't have: no ads, no sign-up.)*

## Classification

Games

## Kind of project

HTML - *"This file will be played in the browser"*

## Release status

<Released | In development | Prototype | On hold>

*(Released only once the build is the one I'd hand to anyone.)*

## Pricing

<No payments | $0 or donate | Paid: $price>

---

## Uploads

| File | Tick | Platform flags | Notes |
| --- | --- | --- | --- |
| `<slug>-html5.zip` | **This file will be played in the browser** | none | `index.html` at the root with the whole game and the emulator inlined, plus `README.txt`, the licence files and `privacy-policy.txt`. About <size> KB. |

## Embed options

Measured (itch-io.md I3): the canvas at each candidate viewport, and whether every piece of start-screen text and the about screen sits inside the frame. The game scales in whole steps (integer scaling, <picture-size> per step), so a frame between two steps wastes the difference. Measure this game, do not copy another game's table.

| Viewport (W × H) | What the player gets | Verdict |
| --- | --- | --- |
| 640 × 360 (itch's default) | <measure> | <too small?> |
| <W> × <H> | <measure> | <pick?> |
| <W> × <H> | <measure> | |

| Option | Set to |
| --- | --- |
| How should your project be run | **Embed in page** *(or "Click to launch in fullscreen" if the title screen should be seen first)* |
| Size | **Manually set size** |
| Viewport dimensions | **Width <W> px × Height <H> px** |
| Fullscreen button | **on** |
| Mobile friendly | **<on for a game with touch controls | off>** *(off shows phone visitors a "may not work" warning; on mobile itch always launches fullscreen)* |
| Orientation (mobile) | **<Portrait | Landscape | Default>** |
| Automatically start on page load | **<on | off>** *(on skips Click to Play; itch warns audio may be muted on auto-start, so a game with sound that matters leaves it off)* |
| Enable scrollbars | off |
| SharedArrayBuffer support | off |

---

## Cover image

**`cover.png`** - 630 × 500 (rendered at 2×, so 1260 × 1000 pixels). The title over a live frame of the game.

## Gameplay video or trailer

<YouTube or Vimeo link | none yet>

## Screenshots

Upload in this order. 1920 × 1080 landscape, straight from the game. The kit renders these three, named as below.

| # | File | What it shows |
| --- | --- | --- |
| 1 | `screenshot-1-start.png` | the start screen |
| 2 | `<screenshot-2-file>` | <what the second picture shows> |
| 3 | `<screenshot-3-file>` | <what the third picture shows> |

---

## Promotional images

| Field | File | Size | Notes |
| --- | --- | --- | --- |
| Social media image | `promo-social-1200x630.png` | 1200 × 630 | the link-preview image |
| Favicon | `favicon-512.png` | 512 × 512 | from the app icon |

*(No wide cover and no logo: both are optional.)*

---

## Details - Description

*(the body of the game page)*

**<Product Name>** - <one-line what it is>.

<Two or three short paragraphs: what you do, what it feels like, what's in it.>

And here's what you won't find: no ads, no in-app purchases, no account to create, no data collected, no internet required. It just opens and plays.

Font: Press Start 2P, © 2012 The Press Start 2P Project Authors, SIL Open Font License 1.1. <copyright>

## Genre

<the closest of itch's fixed list>

*(the tags carry the real meaning)*

## Tags

<up to 10, comma separated>

*(itch's quality guidelines: prefer itch's suggested tags, don't repeat the genre or platform ("html5", "browser"), no synonyms, not the game's name.)*

## App store links

none

## Custom noun

*(leave blank)*

## Download & install instructions

*(blank for an HTML-only page)*

## Community

<Comments | Discussion board | Disabled>

## Visibility & access

**Draft** until the live embed has been checked on desktop and phone, then **Public**.

*(itch puts a page on its Most Recent list the first time it's published, and only once.)*

---

## Metadata

| Field | Value |
| --- | --- |
| Made with | Vanilla JavaScript + HTML5 canvas, and the <emulator> emulator (no engine) |
| Average session | <A few minutes | About a half-hour> |
| Languages | English |
| Inputs | <Keyboard | Keyboard, Gamepad> |
| Accessibility | none claimed |
| Multiplayer | No |
| Links | the privacy text is `privacy-policy.txt` in the zip and on the game's about screen. Contact: <contact> |

---

## AI generation disclosure

**Yes - this project contains the output of generative AI.**

### Statement of AI usage *(this game's own paragraph; the kit's paragraph about its code is added in front of it on the page, the about screen and README.txt)*

<Say who made the game, and what was and wasn't generated: art, audio, text, code. The kit's paragraph is not yours to write.>

---

## Theme

| Field | Value |
| --- | --- |
| Color → BG | `<#hex>` (the game's background) |
| Color → BG 2 | `<#hex>` (content column, a touch lighter or darker than BG) |
| Color → Text | `<#hex>` |
| Color → Link | `<#hex>` (from the game's palette, not itch's default coral) |
| Text → Font | closest pixel or monospace face in itch's list |
| Layout → Screenshots | Sidebar |
| Images → Banner | blank |
| Images → Background | blank |
| Images → Embed BG | blank (the game paints its own) |
