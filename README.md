# hexu.ai

The website of [hexu](https://github.com/maci0/hexu), served by GitHub Pages at <https://hexu.ai>.

## Build

Install [Bun](https://bun.sh) 1.4.5 or newer. There are no packages to install.

```sh
bun test
bun build.ts        # writes dist/
bun build.ts serve  # http://127.0.0.1:8080/, set PORT for another port
```

The build reads the list of releases from GitHub. Set `GITHUB_TOKEN` if GitHub limits your requests. It also copies `install.sh` from `main` of the hexu repository to <https://hexu.ai/install.sh>.

## Change something

| To change | Edit |
| --- | --- |
| Text and sections | `index.html` |
| Recordings, themes and Visual Ask cards | `scenes.ts`, `demos/`, `images/` |
| Tour chapters | `tour.ts` |
| Quoted measurements | `src/benchmarks.ts` and the numbers in `index.html` |
| Links to guides | `src/guides.ts`. Each path and heading has to exist in the hexu repository. |
| Download names and release tags | `src/releases.ts` and `DOWNLOADS` in `build.ts` |
| [Architecture atlas](https://hexu.ai/architecture/) | `public/architecture/`, a copy of `docs/research/daemon-atlas/` in the hexu repository |
| Logo and font | The brand repository, `maci0/hexu-brand`. Run `bun run sync site PATH` there, which also writes `brand-source.json`. Then remake `public/favicon.ico`, `public/apple-touch-icon.png` and `assets/card.png` (from `brand/card.html`) |

## Downloads

| Part | Repository | Tags |
| --- | --- | --- |
| Desktop app | `maci0/hexu-ui` | `hexu-ui-v*` |
| CLI and Windows installer | `maci0/hexu-cli` | `hexu-v*` |
| Background service | `maci0/hexu-server` | `hexu-server-v*`, `v*-hexu-*` |

Links point to the newest release of each part. Until a repository has files for its part, the build takes them from `maci0/hexu`, then `maci0/turbopaseo`, and the page explains the old command names.

## Publish

A push to `main` runs the [Website](.github/workflows/pages.yml) workflow, which tests, builds and deploys. It also runs every six hours to pick up new releases and changes to `install.sh`. To publish either at once, run `gh workflow run pages.yml -R maci0/hexu.ai`. GitHub turns the schedule off after 60 days without a commit. Turn it on again under Actions.
