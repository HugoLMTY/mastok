# Contributing

How to work on mastok: repository layout, commands, the playground, the docs site and releases.

- [Repository layout](#repository-layout)
- [Develop](#develop)
- [Tests](#tests)
- [Type checking](#type-checking)
- [Playground](#playground)
- [Docs site](#docs-site)
- [Releasing](#releasing)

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

```sh
npm install
npm test
npm run typecheck
npm pack
```

gesture-os and anubis-ui come from npm.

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

`node shoot.cjs <dir>` takes screenshots and `node drive.cjs` sends real pointer events. Both need the dev server
on port 5199.

The address picks the page. The default one shows `MFloat`. `#hands` shows the hands components with made-up data
(`?light` for the light theme) and `#layout` shows `MLayout`. `?pages=1`, `?apps=1`, `?home=1`, `?space=1`, `?drag=1`,
`?handoff=1`, `?spatial=1`, `?placement=1`, `?bridge=1`, `?presence=1` and `?places=1` show the matching entry.

## Docs site

```sh
cd site
npm install
npm run dev             # http://localhost:5198
```

Each push to `main` builds it and puts it on [GitHub Pages](https://hugolmty.github.io/mastok/)
([`site.yml`](.github/workflows/site.yml)). The site reads the library's own sources and the playground's scenes: nothing to pack first.

The animated scenes of its home page are in `site/src/home/scenes`. A scene is a list of beats named after components
(`scenes/index.ts`): when an entry gets a new component, give it a beat there, or its link never lights up. The public page
(`/discover/`, in `site/src/discover`) works the same way, on a wider stage.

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
