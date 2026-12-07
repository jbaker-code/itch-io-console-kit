# itch.io project page - answers for the "Edit game" form

Everything needed to fill in itch's "Edit game" form for **Fixture Demo**, in the order the form asks. The files referenced live next to this document in `dist/itch-io/`. Source of this text: `itch-listing.md` in the game folder (edit that; `npm run build:itch` regenerates the folder).

Project URL: **https://fixture.itch.io/fixture-demo**

---

## Title

Fixture Demo

## Project URL (slug)

fixture-demo

*(lowercase, hyphens. It becomes part of the public URL and the share link in build-config.json, so pick it once.)*

## Short description or tagline

A made-up game for the SDK's own tests: a square on a checkerboard.

*(shown wherever itch links to the project. Mine usually end with what the game doesn't have: no ads, no sign-up.)*

## Classification

Games

## Kind of project

HTML - *"This file will be played in the browser"*

## Release status

In development

*(Released only once the build is the one I'd hand to anyone.)*

## Pricing

No payments

---

## Uploads

| File | Tick | Platform flags | Notes |
| --- | --- | --- | --- |
| `fixture-demo-html5.zip` | **This file will be played in the browser** | none | `index.html` at the root with the whole game and the emulator inlined, plus `README.txt`, the licence files and `privacy-policy.txt`. About 300 KB. |

## Embed options

Measured (itch-io.md I3): the canvas at each candidate viewport, and whether every piece of start-screen text and the about screen sits inside the frame. The game scales in whole steps (integer scaling, 96 × 64 per step), so a frame between two steps wastes the difference. Measure this game, do not copy another game's table.

| Viewport (W × H) | What the player gets | Verdict |
| --- | --- | --- |
| 640 × 360 (itch's default) | measured | too small |
| 288 × 192 | measured | pick |
| 576 × 384 | measured | |

| Option | Set to |
| --- | --- |
| How should your project be run | **Embed in page** *(or "Click to launch in fullscreen" if the title screen should be seen first)* |
| Size | **Manually set size** |
| Viewport dimensions | **Width 288 px × Height 192 px** |
| Fullscreen button | **on** |
| Mobile friendly | **off** *(off shows phone visitors a "may not work" warning; on mobile itch always launches fullscreen)* |
| Orientation (mobile) | **Landscape** |
| Automatically start on page load | **off** *(on skips Click to Play; itch warns audio may be muted on auto-start, so a game with sound that matters leaves it off)* |
| Enable scrollbars | off |
| SharedArrayBuffer support | off |

---

## Cover image

**`cover.png`** - 630 × 500 (rendered at 2×, so 1260 × 1000 pixels). The title over a live frame of the game.

## Gameplay video or trailer

none yet

## Screenshots

Upload in this order. 1920 × 1080 landscape, straight from the game. The kit renders these three, named as below.

| # | File | What it shows |
| --- | --- | --- |
| 1 | `screenshot-1-start.png` | the start screen |
| 2 | `screenshot-2-play.png` | the square on the checkerboard |
| 3 | `screenshot-3-later.png` | the square, later |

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

**Fixture Demo** - a test fixture.

Move the square with the arrow keys. Nothing else happens.

And here's what you won't find: no ads, no in-app purchases, no account to create, no data collected, no internet required. It just opens and plays.

Font: Press Start 2P, © 2012 The Press Start 2P Project Authors, SIL Open Font License 1.1. Copyright 2026, Fixture Maker.

## Genre

Other

*(the tags carry the real meaning)*

## Tags

fixture, test

*(itch's quality guidelines: prefer itch's suggested tags, don't repeat the genre or platform ("html5", "browser"), no synonyms, not the game's name.)*

## App store links

none

## Custom noun

*(leave blank)*

## Download & install instructions

*(blank for an HTML-only page)*

## Community

Disabled

## Visibility & access

**Draft** until the live embed has been checked on desktop and phone, then **Public**.

*(itch puts a page on its Most Recent list the first time it's published, and only once.)*

---

## Metadata

| Field | Value |
| --- | --- |
| Made with | Vanilla JavaScript + HTML5 canvas, and the fakecore emulator (no engine) |
| Average session | A few minutes |
| Languages | English |
| Inputs | Keyboard |
| Accessibility | none claimed |
| Multiplayer | No |
| Links | the privacy text is `privacy-policy.txt` in the zip and on the game's about screen. Contact: fixture@example.com |

---

## AI generation disclosure

**Yes - this project contains the output of generative AI.**

### Statement of AI usage *(this game's own paragraph; the kit's paragraph about its code is added in front of it on the page, the about screen and README.txt)*

The fixture ROM and game text were generated by a script and written by the kit's author; no art or audio were generated.

---

## Theme

| Field | Value |
| --- | --- |
| Color → BG | `#101828` (the game's background) |
| Color → BG 2 | `#101828` (content column, a touch lighter or darker than BG) |
| Color → Text | `#101828` |
| Color → Link | `#101828` (from the game's palette, not itch's default coral) |
| Text → Font | closest pixel or monospace face in itch's list |
| Layout → Screenshots | Sidebar |
| Images → Banner | blank |
| Images → Background | blank |
| Images → Embed BG | blank (the game paints its own) |
