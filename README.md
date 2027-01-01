# hexu.ai

The website of [hexu](https://github.com/maci0/hexu), a fast home for all your coding agents. GitHub Pages serves it at <https://hexu.ai>.

## Build

Install [Bun](https://bun.sh) 1.4.5 or newer. There are no packages to install.

```sh
bun test
bun build.ts        # writes dist/
bun build.ts serve  # http://127.0.0.1:8080/, set PORT for another port
```

The build reads the list of releases from GitHub. Set `GITHUB_TOKEN` if GitHub limits your requests. It also copies `install.sh` from `main` of `maci0/hexu-cli` to <https://hexu.ai/install.sh>.

## Change something

| To change | Edit |
| --- | --- |
| Home page | `index.html`. Keep it short: it is a pitch, and everything else belongs on the features page. |
| [Features page](https://hexu.ai/features/) | `features.html`. Old addresses such as `/#hive` lead to sections that moved there. |
| Recordings, themes and Visual Ask cards | `scenes.ts`, `demos/`, `images/` |
| Tour chapters | `tour.ts` |
| Quoted measurements | `src/benchmarks.ts` and the numbers in `index.html` and `features.html` |
| Links to guides | `src/guides.ts`. Each path and heading has to exist in the hexu repository. |
| Download names and release tags | `src/releases.ts` and `DOWNLOADS` in `build.ts` |
| [Architecture atlas](https://hexu.ai/architecture/) | `public/architecture/`. Mirror the HTML from `docs/research/daemon-atlas/` in the hexu repository. Print from the pages to export current diagrams. |
| Logo and font | The brand repository, `maci0/hexu-brand`. Run `bun run sync site PATH` there, which also writes `brand-source.json`. Then remake `public/favicon.ico`, `public/apple-touch-icon.png` and `assets/card.png` (from `brand/card.html`) |

## Recordings

Each video is `demos/NAME.webm` with its first picture, `demos/NAME.webp`. Film the real app, built from the current `hexu-ui`, with an empty `HEXU_HOME` and invented projects, people and machines. Show one thing per video.

- Size: 1152 × 752 points at twice the density, so 2304 × 1504 pixels. A video has to stay under 3 MB.
- Theme: the app's dark theme, unless the scene is about another one.
- Encoding: VP9 without sound, and a lossless WebP picture from a moment that explains the scene.

```sh
ffmpeg -i film.mkv -vf format=yuv420p -c:v libvpx-vp9 -b:v 0 -crf 21 -row-mt 1 -an demos/NAME.webm
ffmpeg -ss SECOND -i film.mkv -frames:v 1 -c:v libwebp -lossless 1 demos/NAME.webp
```

Then describe what happens in `scenes.ts`, and set the length in `tour.ts`.

## Downloads

| Part | Repository | Tags |
| --- | --- | --- |
| Desktop app | `maci0/hexu-ui` | `hexu-ui-v*` |
| CLI and Windows installer | `maci0/hexu-cli` | `hexu-v*` |
| Background service | `maci0/hexu-server` | `hexu-server-v*`, `v*-hexu-*` |

Links point to the newest release of each part. Until a repository has files for its part, the build takes them from `maci0/hexu`, then `maci0/turbopaseo`, and the page explains the old command names. A part without any release is shown as not published yet.

## Publish

A push to `main` runs the [Website](.github/workflows/pages.yml) workflow, which tests, builds and deploys. It also runs every six hours to pick up new releases and changes to `install.sh`. Each file address ends with a fingerprint of the file, so browsers load changed files at once. To publish a release or a new `install.sh` at once, run `gh workflow run pages.yml -R maci0/hexu.ai`. GitHub turns the schedule off after 60 days without a commit. Turn it on again under Actions.
