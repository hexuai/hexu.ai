# hexu.ai

The website of [hexu](https://github.com/hexuai/hexu), a fast home for all your coding agents. GitHub Pages serves it at <https://hexu.ai>.

## Build

Install [Bun](https://bun.sh) 1.4.5 or newer. There are no packages to install.

```sh
bun test
bun run build       # runs bun build.ts and writes dist/
bun build.ts serve  # http://127.0.0.1:8080/, set PORT for another port
```

The build reads the list of releases from GitHub. Set `GITHUB_TOKEN` if GitHub limits your requests. It also copies `install.sh` from `main` of `hexuai/hexu-cli` to <https://hexu.ai/install.sh>.

## Change something

| To change | Edit |
| --- | --- |
| Home page | `index.html`. Keep it short: it is a pitch, and everything else belongs on the features page. |
| [Features page](https://hexu.ai/features/) | `features.html`. Old addresses such as `/#hive` lead to sections that moved there. |
| [Plugins page](https://hexu.ai/plugins/) | `plugins.html` and `assets/plugins.js`. Cards come from [hexu-plugins](https://github.com/hexuai/hexu-plugins) at build time and again in the browser. `src/plugins-snapshot.json` is the copy for tests and offline builds. |
| Recordings, themes and Visual Ask cards | `scenes.ts`, `demos/`, `images/` |
| Tour chapters | `tour.ts` |
| Quoted measurements | `src/benchmarks.ts` and the numbers in `index.html` and `features.html` |
| Links to guides | `src/guides.ts`. Each path and heading has to exist in the hexu repository. |
| Download names and release tags | `src/releases.ts` and `DOWNLOADS` in `build.ts` |
| [Architecture atlas](https://hexu.ai/architecture/) | `public/architecture/`. Check routes and component paths against the product repositories. Use Print all after changing a route and save the result as `architecture.pdf`. |
| Logo and font | The brand repository, `hexuai/hexu-brand`. Run `bun run sync site PATH` there, which also writes `brand-source.json`. Then remake `public/favicon.ico`, `public/apple-touch-icon.png` and `assets/card.png` (from `brand/card.html`) |

## Recordings

Each video is `demos/NAME.webm` with its poster, `demos/NAME.webp`. Film the real app, built from the current `hexu-ui`, with an empty `HEXU_HOME` and invented projects, people and machines. Show one thing per video.

- Size: 1152 × 752 points at twice the density, so 2304 × 1504 pixels. A video has to stay under 3 MB.
- Theme: the app's dark theme, unless the scene is about another one.
- Encoding: VP9 without sound, and a lossless WebP picture from a moment that explains the scene.

```sh
ffmpeg -i film.mkv -vf format=yuv420p -c:v libvpx-vp9 -b:v 0 -crf 21 -row-mt 1 -an demos/NAME.webm
ffmpeg -ss SECOND -i film.mkv -frames:v 1 -c:v libwebp -lossless 1 demos/NAME.webp
```

Describe the scene in `scenes.ts`, add `{{demo NAME}}` to `features.html` and set the clip length in `tour.ts`. Keep existing stop slugs so saved tour links still work.

Check the poster with reduced motion enabled. Play the recording through the loop and check the text in the window title, chat, menus and terminal.

## Downloads

| Part | Repository | Tags |
| --- | --- | --- |
| Desktop app | `hexuai/hexu-ui` | `hexu-ui-v*` |
| AppImage, Flatpak and DMG | `hexuai/hexu` | `hexu-packages-v*` |
| CLI | `hexuai/hexu-cli` | `hexu-v*` |
| Windows installer | `hexuai/hexu` | `hexu-installer-v*` |
| Background service | `hexuai/hexu-server` | `hexu-server-v*` |

The build reads each repository separately and ignores drafts, prereleases and releases with only checksums. Each platform gets its newest published CLI. The Windows installer comes from the newest published desktop or legacy installer release in `hexuai/hexu` that carries the executable. If neither has it, the site checks the CLI releases. An AppImage, Flatpak or DMG that no package release has comes from the desktop app's releases. Missing files have no download link.

## Publish

A push to `main` runs the [Website](.github/workflows/pages.yml) workflow, which tests, builds and deploys. It also runs every six hours to pick up new releases and changes to `install.sh`. Each file address ends with a fingerprint of the file, so browsers load changed files at once. To publish a release or a new `install.sh` at once, run `gh workflow run pages.yml -R hexuai/hexu.ai`. GitHub turns the schedule off after 60 days without a commit. Turn it on again under Actions.

Cloudflare adds its visitor counter to every page. The Content Security Policy of each page has to allow `https://static.cloudflareinsights.com` under `script-src` and `'self'` under `connect-src`.
