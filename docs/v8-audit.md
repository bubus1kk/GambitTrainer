# Version 8.0 — audit and integration
Base commit: 77c91223fc7dbeab41d0b7c2423370a7124aa5c8. Scope: GambitTrainer only. Main / Pages deployment is not modified until reviewed.

## Existing implementation
- index.html: static section markup, seven existing tabs.
- styles.css: shared board, adaptive layout, SVG artwork and 180ms overlay animation.
- app.js: IIFE containing lessons, UI, localStorage and hand-written move rules.
- localStorage key gambit-academy-v2 is kept unchanged; the new analysis board does not write to it.
- moveBoard / parseMate represent pieces only; no castling rights, en passant state, move clocks, history, or arbitrary underpromotion. Existing scripted lessons and tactical exercises remain unchanged, not silently migrated.
- No package manager, engine, tests or CI existed at base. GitHub Pages branch-root static serving uses .nojekyll.

## Architecture
An eighth tab uses lazy-loaded chess.js 1.4.0 for complete move generation and game status. UCI adapter owns a single Worker, serializes initialization and one search, times out and terminates on cancellation / hidden tab, normalizes evaluation to White's perspective. Use original starting FEN and UCI history for repetition context. UI reuses SVG artwork and animation through a tiny CustomEvent bridge, with no global data mutation. Rules and UCI are DOM-independent modules. Default manual analysis; opt-in auto; depth 8/12/16 plus 300/800/1500 ms limits, Hash 16 MiB. No external API or runtime CDN. Draw by repetition / 50 moves is automatic in the trainer (rather than a FIDE claim flow). FEN import cannot reconstruct prior repetitions.

## Dependencies
Pinned Stockfish.js 19.0.1 lite single-threaded (JS 28,230 B + WASM 1,845,971 B), GPL-3.0; 19.0.2 is newer but 19.0.1 is selected as an established release with independently published checksums. No SharedArrayBuffer / cross-origin isolation required, upstream lists iOS 16+ modern browsers. chess.js 1.4.0 BSD-2-Clause. Exact unmodified binaries and notices must be present in vendor/ before merging, see scripts/vendor.sh. Source and licenses linked in docs/third-party.html. No network use at runtime beyond same-origin static files. Source distribution compliance must be verified before production.

## Review gates
1. Fetch pinned files and verify SHA-256, store the exact source/provenance and license.
2. Run rule tests, UCI fake-worker and real worker smoke tests, desktop/mobile browser UI regression checks.
3. Test Safari on iPhone (real device), check load latency, thermal impact and background cancellation. 
4. Only then mark draft PR ready and merge into main; no deployment from feature branch.

Next stage after 8.0: reuse chess.js and UCI interfaces for tactical modules, then PGN analysis.

## CI evidence
Run 48915387936 succeeded: verified Stockfish hashes, JS syntax, 8/8 node tests; real WASM returned +0.34 and e5 after e4 at depth 12 on Chromium and WebKit. UI integration checked mobile/desktop geometry, promotion, cancellation, arrow, animation, old storage and legacy navigation. Assets committed at b9f62fc. Previous failures: unsupported ubuntu-latest (26.04) with pinned Playwright, then Stop test raced completed search in WebKit. Both fixed. Physical iPhone and production Pages deployment remain unverified. A further full legacy-task regression and corresponding-source packaging check are included in the next CI run.
