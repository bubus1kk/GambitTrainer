#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p vendor/stockfish vendor/chess
base=https://github.com/nmrugg/stockfish.js/releases/download/v19.0.1
for suffix in js wasm; do
  curl --fail --location --retry 3 "$base/stockfish-19-lite-single.$suffix" -o "$tmp/stockfish-19-lite-single.$suffix"
done
(cd "$tmp"; printf '%s\n' \
  'ccb130d7ff29408531c47d859a49f91d59d4f482d05a53eb1a3231a4f624c91a  stockfish-19-lite-single.js' \
  'ee4f115bdb2d32cadf96cada104a05b5ec257d7ad6f57582190b49bc71f096de  stockfish-19-lite-single.wasm' | sha256sum --check)
cp "$tmp"/stockfish-19-lite-single.* vendor/stockfish/
curl --fail --location --retry 3 https://raw.githubusercontent.com/nmrugg/stockfish.js/0d5dd7944f88c817c07a26bc4fb1905d5f9c46d6/Copying.txt -o vendor/stockfish/Copying.txt
npm pack chess.js@1.4.0 --pack-destination "$tmp" --ignore-scripts >/dev/null
tar -xzf "$tmp/chess.js-1.4.0.tgz" -C "$tmp" package/dist/esm/chess.js package/LICENSE
cp "$tmp/package/dist/esm/chess.js" vendor/chess/chess.mjs
cp "$tmp/package/LICENSE" vendor/chess/LICENSE
# Preserve corresponding source and the exact Lite network alongside binaries.
mkdir -p vendor/stockfish/source
revision=0d5dd7944f88c817c07a26bc4fb1905d5f9c46d6
network=nn-61e7af4bb97d.nnue
curl --fail --location --retry 3 "https://codeload.github.com/nmrugg/stockfish.js/tar.gz/$revision" -o "$tmp/source.tar.gz"
tar -xzf "$tmp/source.tar.gz" -C "$tmp"
grep -F '#define EvalFileLiteName "nn-61e7af4bb97d.nnue"' "$tmp/stockfish.js-$revision/src/evaluate.h"
test -f "$tmp/stockfish.js-$revision/build.js"
curl --fail --location --retry 3 "https://tests.stockfishchess.org/api/nn/$network" -o "$tmp/$network" ||
  curl --fail --location --retry 3 "https://github.com/official-stockfish/networks/raw/master/$network" -o "$tmp/$network"
test "$(sha256sum "$tmp/$network" | cut -c1-12)" = '61e7af4bb97d'
cp "$tmp/source.tar.gz" vendor/stockfish/source/stockfish-js-v19.0.1.tar.gz
cp "$tmp/$network" vendor/stockfish/source/
(cd vendor/stockfish/source; sha256sum stockfish-js-v19.0.1.tar.gz "$network" > SHA256SUMS)
printf 'Pinned assets and corresponding source prepared.\n'
