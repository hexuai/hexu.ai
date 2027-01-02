# hexu.ai

## Summary

Use this repository to maintain, test, locally preview, and deploy the official website for [hexu](https://github.com/hexuai/hexu), served via GitHub Pages at <https://hexu.ai>. The site publishes the landing page, feature tour, interactive plugin directory synced from `hexuai/hexu-plugins`, cross-platform release download links aggregated from GitHub releases, the installer script mirrored at <https://hexu.ai/install.sh>, and the architecture atlas.

## Table of Contents

- [Quickstart and local preview](#quickstart-and-local-preview)
- [Site structure and editing map](#site-structure-and-editing-map)
- [Live data sources](#live-data-sources)
- [Recordings and demos](#recordings-and-demos)
- [Deployment and CSP](#deployment-and-csp)

## Quickstart and local preview

Requires [Bun](https://bun.sh) 1.4.5 or newer (CI pins Bun 1.4.5). Zero third-party npm packages are required.

```sh
bun test              # run build and template tests (uses offline plugin snapshot)
bun run build         # run bun build.ts and write static output to dist/
bun build.ts serve    # preview dist/ at http://127.0.0.1:8080/ (override with PORT)
```

`bun run build` fetches published releases from GitHub, the live registry from `hexuai/hexu-plugins`, and `install.sh` from `hexuai/hexu-cli`. Set `GITHUB_TOKEN` in your environment if GitHub rate-limits unauthenticated API requests.

The build publishes [releases.json](https://hexu.ai/releases.json) for update clients. It lists the latest stable release on each track and the exact asset names attached to that release. A track with no published release is `null`. Older fallback files remain available through the download page.

## Site structure and editing map

| To change | Files to edit |
| --- | --- |
| Home page | `index.html` (keep concise; detailed feature walk-throughs belong on `features.html`) |
| [Features page](https://hexu.ai/features/) | `features.html` (legacy home anchors such as `/#hive` map into sections here) |
| [Plugins directory](https://hexu.ai/plugins/) | `plugins.html`, `assets/plugins.js`, and `src/plugins.ts` (`src/plugins-snapshot.json` provides the offline/test snapshot) |
| Recordings, themes, and Visual Ask cards | `scenes.ts`, `demos/`, and `images/` |
| Interactive tour chapters | `tour.ts` |
| Quoted performance measurements | `src/benchmarks.ts` plus corresponding figures in `index.html` and `features.html` |
| Documentation links (`"doc:..."` placeholders) | `src/guides.ts` (every referenced path and heading must exist in `hexuai/hexu`) |
| Download layout and release matching | `src/releases.ts` and `DOWNLOADS` in `build.ts` |
| [Architecture atlas](https://hexu.ai/architecture/) | `public/architecture/` (verify routes and component paths against product repos; export updated PDF to `public/architecture/architecture.pdf`) |
| Brand logo and font | Update in `hexuai/hexu-brand`, then run `bun run sync site /path/to/hexu.ai` there (which updates `brand-source.json`), and regenerate `public/favicon.ico`, `public/apple-touch-icon.png`, and `assets/card.png` from `brand/card.html` |

## Live data sources

`build.ts` assembles static pages into `dist/` from four upstream sources:

1. **Plugin registry (`hexuai/hexu-plugins`):** Fetches `https://hexuai.github.io/hexu-plugins` at build time (`src/plugins.ts`) to pre-render cards and filters into `dist/plugins/index.html`, and refreshes in the browser via `assets/plugins.js`. `bun test` and offline builds use `src/plugins-snapshot.json`.
2. **GitHub releases (`src/releases.ts`):** Queries each product repository independently (ignoring drafts, prereleases, and checksum-only releases) and selects the newest matching release assets:

   | Artifact | Repository | Release tag pattern |
   | --- | --- | --- |
   | Desktop app | `hexuai/hexu-ui` | `hexu-ui-v*` |
   | AppImage, Flatpak, and DMG packages | `hexuai/hexu` | `hexu-packages-v*` (falls back to `hexu-ui-v*` when absent) |
   | CLI | `hexuai/hexu-cli` | `hexu-v*` |
   | Windows installer (`hexu-installer-windows-x64.exe`) | `hexuai/hexu` | `hexu-installer-v*` or `hexu-packages-v*` (falls back to CLI releases when absent) |
   | Background service | `hexuai/hexu-server` | `hexu-server-v*` |

   Missing platform files omit their download link rather than linking to a 404.
3. **Install script (`src/install.ts`):** Copies `install.sh` from `main` of `hexuai/hexu-cli` to `dist/install.sh` (validated in CI with `sh -n dist/install.sh`).
4. **Brand assets (`brand-source.json`):** Tracks the synced `hexuai/hexu-brand` commit SHA and SHA-256 digests for `assets/hexu.svg`, `assets/archivo.woff2`, and `assets/archivo-OFL.txt`.

## Recordings and demos

Store each demo as `demos/NAME.webm` paired with a lossless poster `demos/NAME.webp`. Capture the real `hexu-ui` app with an empty `HEXU_HOME` and invented projects, people, and hosts. Focus each clip on one capability:

- **Dimensions and budget:** 1152 x 752 points at 2x scale (`2304 x 1504` pixels), under 3 MB per video.
- **Theme:** Use the app's dark theme unless demonstrating another theme.
- **Encoding:** Silent VP9 WebM plus lossless WebP poster:

```sh
ffmpeg -i film.mkv -vf format=yuv420p -c:v libvpx-vp9 -b:v 0 -crf 21 -row-mt 1 -an demos/NAME.webm
ffmpeg -ss SECOND -i film.mkv -frames:v 1 -c:v libwebp -lossless 1 demos/NAME.webp
```

Register the clip in `scenes.ts`, place `{{demo NAME}}` in `features.html`, and configure its duration in `tour.ts` while preserving existing stop slugs. Verify reduced-motion poster rendering, full-loop playback, and legible text across window titles, chat, menus, and terminals.

## Deployment and CSP

Every push to `main` runs [.github/workflows/pages.yml](.github/workflows/pages.yml), which executes `bun test`, runs `bun build.ts` with `GITHUB_TOKEN`, verifies required outputs (`dist/CNAME`, HTML pages, `install.sh`, fingerprinted assets, and `architecture.pdf`), and deploys `dist/` to GitHub Pages.

- **Scheduled refreshes:** The workflow runs every 6 hours (`17 */6 * * *`) to pick up new releases and `install.sh` updates. GitHub pauses scheduled workflows after 60 days without commits; re-enable under **Actions** if paused.
- **Manual trigger:** Publish a new release or `install.sh` immediately with:

  ```sh
  gh workflow run pages.yml -R hexuai/hexu.ai
  ```

- **Asset fingerprinting:** `build.ts` appends content-hash query strings (`?v=...`) to stylesheets, scripts, and fonts so browsers load updated assets immediately.
- **Cloudflare analytics CSP:** Cloudflare injects its beacon script on every page, so each page's Content Security Policy must allow `https://static.cloudflareinsights.com` under `script-src` and `'self'` under `connect-src`.
