# The README images

The 34 pictures of `docs/assets/` are taken from the documentation site in `site/`, so they follow its theme. After a
change of the theme or of a scene, make them again:

```bash
npm ci && (cd site && npm ci)        # once
node docs/assets/src/make.cjs        # builds the site, then writes docs/assets/*.webp
node docs/assets/src/make.cjs home   # one family or several
```

Needed, and not dependencies of this repository: **Playwright** with its Chromium (a global install is found), and
**Python 3 with Pillow** (WebP). The script serves the built site on `127.0.0.1:5395` while it runs.

- `--no-build` takes `site/dist` as it is.
- `KEEP=1` keeps the raw shots (the folder is printed at the end); with `FRAMES_ONLY=1` too, the hero's frames are
  made but not encoded.

## What each image is made from

Every family comes in `en` and `fr`, light and dark (`<family>[-fr]-<theme>.webp`), except `hero` (English only).
The clock is frozen on Friday June 12, 2026 at 12:09 UTC.

| Family | Size | From |
| --- | --- | --- |
| `windows` | 2000 × 1245 | `stage.html?live=main/MFloat.scene`, 1440 × 810, in `frame.html` |
| `layout` | 2000 × 1245 | `layout/MLayout.scene`, the same way |
| `home` | 2000 × 1245 | `home/MHome.scene` |
| `presence` | 2000 × 1245 | `presence/MPresence.scene`, at the tick that puts the pointers in place (`presenceTick`) |
| `handoff` | 2000 × 1245 | `handoff/MHandoffSpatial.scene`, held at the edge of the screen |
| `site` | 2000 × 1245 | `index.html#/main/MFloat`, the documentation itself |
| `flow` | 2000 × 475 | a part of each of the five scenes above (`CROPS`), in `flow.html` |
| `banner` | 2000 × 750 | the windows scene, its map and its three windows shot apart, in `banner.html` |
| `hero` | 960 × 540, 10.5 s | three beats on the live scenes at 1200 × 675: a window dragged, the explode slider, the handoff |

`encode.py` writes the files with Pillow: stills stay under 160 kB and the animations under 1.3 MB. It puts the
animated WebP together itself, because Pillow's animation writer left patches of the previous beat after a cross-fade.

## Two things to know

- `make.cjs` adds `.mpg-nav.mhm__nav { position: absolute }` to the pages it shoots. In the built site the rule of
  `MPagesNav` comes after the one of `MHome` and pushes the home's page bar out of view. Remove the line once the
  components or the site no longer do that.
- A scene shot alone is 560 px tall by default; the script sets `--demo-h: 100vh` so it fills the window.
