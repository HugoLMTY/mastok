# Contributing

Mastok is a side project, and for now I keep the code in my own hands: **pull requests from outside are not accepted
yet**. What helps today:

- an issue, for a bug, a question or an idea;
- a fork: the project is MIT-licensed, so take it where you need it;
- telling what you built with it.

The rest of this page is for working on the code in a fork, and is also how the repository itself is worked on:
repository layout, commands, the playground, the docs site, releases and bug reports.

- [Repository layout](#repository-layout)
- [Develop](#develop)
- [Tests](#tests)
- [Type checking](#type-checking)
- [Playground](#playground)
- [Docs site](#docs-site)
- [Releasing](#releasing)
- [Reporting a bug](#reporting-a-bug)

## Repository layout

| Path | Content |
| --- | --- |
| `src/` | the library, published as sources; one folder per sub-entry (`mastok/layout`, `mastok/hands`…) |
| `tests/` | Vitest tests |
| `playground/` | demo app, not published |
| `site/` | online documentation of the components, not published |
| `docs/` | written documentation; start with [getting started](docs/getting-started.md) |
| `anubis.force.json` | classes anubis-ui must generate for consumers |
| `CHANGELOG.md` | release notes |

Mastok only draws. Gesture and state logic belongs to gesture-os.

## Develop

Node 24 is what CI uses.

```sh
git clone https://github.com/HugoLMTY/mastok.git
cd mastok
npm ci
```

gesture-os and anubis-ui come from npm.

To check a change:

```sh
npm run typecheck
npm test
```

CI runs both on this repository's branches. `npm pack` shows what would be published.

A change to a component's API (props, events, slots, exports) comes with its page in `docs/` in the same change.
Add a line about your change to `CHANGELOG.md`, under an *Unreleased* heading at the top (create it if it is not there),
and do not change `version` in `package.json` unless you are preparing a release. The current version lives on `main`; work for
the coming minor version goes to `next` (see [Releasing](#releasing)).

## Tests

`npm test` runs Vitest once. A change of behaviour comes with a test.

## Type checking

`npm run typecheck` runs `tsconfig.json` and `tsconfig.strict.json` (`noUncheckedIndexedAccess`), so an app that turns
that option on can import `mastok` and its sub-entries without errors.

The structural types of `mastok/presence` (`PresenceLike`, `PlacesLike`, `PlaceCanvasLike`…) are **not** checked against
gesture-os by the CI, because mastok imports nothing from `gesture-os/presence`. When a gesture-os release changes
`Places` or `PlaceCanvas`, compare them by hand: a small file outside the repository assigns a real `Places`,
`PlaceCanvas` and `Place` (from gesture-os's sources) to `PlacesLike`, `PlaceCanvasLike` and `PlaceLike`, and
`tsc --noEmit` on it must pass.

## Playground

```sh
playground/sync.sh      # packs the current version and installs it from the tarball, never a symlink
cd playground
npm run dev             # port 5199; also: npm run build, npm run typecheck
```

`sync.sh` also writes the tarball's name into `playground/package.json`.

`npm run typecheck` in `playground/` currently reports type errors on `data-*` attributes; it is not part of CI. The dev
server and the build may rewrite `playground/src/css/_anubis.scss`: leave that change out of your commit unless you meant
it.

`node shoot.cjs <dir>` takes screenshots and `node drive.cjs` sends real pointer events. Both need the dev server
on port 5199, and Playwright installed on your machine (it is not a dependency of the playground).

`?air=mouse` and `?air=hands` on any page put an air pointer over it (the mouse, or a drawn hand that aims at the mouse).
`node drive-air.cjs <dir>` checks this and takes screenshots. Both need a gesture-os with `createAirPointer` in
`playground/node_modules` (0.9.0-rc.10 or later).

`?crossing=real&side=left|right` is the cursor crossing between two windows over a real gesture-os (0.9.0-rc.16 or
later). `BASE=http://127.0.0.1:5199/ node drive-crossing.cjs <dir>` checks it with a real mouse under a real Pointer
Lock: it needs a headed Chromium (it restarts itself under `xvfb-run` when there is no display), python3 and libXtst.

A new `:hover` or `:active` rule needs its `[data-gos-air]` twin: `tests/air-twins.test.ts` says which one is missing.

The address picks the page. The default one shows `MFloat`. `#hands` shows the hands components with made-up data
(`?light` for the light theme) and `#layout` shows `MLayout`. `?pages=1`, `?apps=1`, `?home=1`, `?space=1`, `?drag=1`,
`?handoff=1`, `?spatial=1`, `?placement=1`, `?bridge=1`, `?presence=1` and `?places=1` show the matching entry, and
`?stress=1` stresses the windows.

## Docs site

```sh
cd site
npm install
npm run dev             # http://localhost:5198
```

Each push to `main` builds it and puts it on [GitHub Pages](https://hugolmty.github.io/mastok/)
([`site.yml`](.github/workflows/site.yml)). The site reads the library's own sources and the playground's scenes: nothing to pack first.

The animated scenes of its home page are in `site/src/home/scenes`. A scene is a list of beats named after components
(`scenes/index.ts`): when an entry gets a new component, give it a beat there, or its link never lights up.

## Releasing

Bump `version` in `package.json` and move the CHANGELOG's *Unreleased* notes under that version, in a pull request.
Once it is merged on `main`, the *CI and publish* workflow ([`release.yml`](.github/workflows/release.yml)) publishes
the version to npm, tags the commit `v<version>` and makes a GitHub release from its CHANGELOG section. Pull requests
get the same checks (type check, tests) without publishing.

A version with a hyphen (`0.4.0-rc.1`) goes out under the dist-tag `next`: an app tries it with
`npm install mastok@next` before the release, and a range like `^0.3.5` never picks it. A published version can never
be replaced: fix forward with the next one.

The coming minor lives on the branch `next` while `main` keeps releasing the current one. Pull requests for it target
`next`, whose `package.json` carries a release candidate (`0.5.0-rc.1`). A push to `next` publishes that version under
the dist-tag `next`, and never a version without a hyphen. Merge `main` into `next` after each release of `main` (keep
the release candidate's version). The minor is released by merging `next` into `main` with its final version.

The workflow holds no npm token: it is the package's *trusted publisher* (npm, OIDC). The very first version of a
package is published by hand (`npm publish` from a clone of `main`, with two-factor authentication). Then, on the
package's npm page, *Settings* → *Trusted publishing*: GitHub Actions, the repository and the workflow `release.yml`.

## Reporting a bug

Use the bug report form. What helps most: the versions of `mastok`, `gesture-os` and Vue; the browser, the device and
the input (mouse, touch, pen, hands); the smallest component that shows the problem, and the steps; what you expected,
and what happened instead. The known bugs are listed in [`TODO.md`](TODO.md).

For a security problem, do not open an issue: see [`SECURITY.md`](SECURITY.md).
