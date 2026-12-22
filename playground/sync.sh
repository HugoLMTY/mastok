#!/bin/sh
# Re-packs mastok and re-installs it in the playground from the tarball (never a symlink).
set -e
cd "$(dirname "$0")/.."
npm pack --silent >/dev/null
VERSION=$(node -p "require('./package.json').version")
mkdir -p playground/vendor
cp "mastok-$VERSION.tgz" playground/vendor/
cd playground
# The playground's dependency names the tarball of the version being packed.
sed -i.bak "s|vendor/mastok-[^\"]*\.tgz|vendor/mastok-$VERSION.tgz|" package.json && rm -f package.json.bak
rm -rf node_modules/mastok node_modules/.vite package-lock.json
npm install --silent
