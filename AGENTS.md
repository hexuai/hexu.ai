# Rules for this repository

This repository holds the website <https://hexu.ai>. [README.md](README.md) explains how to build it and which file holds what.

- Run `bun test` and `bun build.ts` before a commit. Look at a changed page in light and dark, at desktop and phone width.
- Follow the brand guide, `docs/brand/BRAND.md` in the private repository `hexuai/hexu-brand`. Change the logo, font and colors there, never here.
- Keep the home page short. Details belong on the features page or in the guides.
- Describe a feature as available only when a published release has it.
- Show the real app with invented projects, people and agents.
- Work on a branch and open a pull request. Never force-push a shared branch.

## GitHub Issues

- When you find a bug, missing feature, or mismatch in another `hexuai/*` component, open a GitHub issue in that repository (`gh issue create -R hexuai/<repo>`) with repro steps and expected vs actual behavior (check existing open issues first to avoid duplicates).
- Regularly check this repository's open GitHub issues (`gh issue list`) and fix issues in scope.

## Documentation standards

| Rule | In practice |
| --- | --- |
| Short README | 60 to 90 lines: what it is, a command to start, where things are, links to the rest |
| One home per fact | One document in `docs/` owns each rule, procedure or table. Other documents link to it |
| Tables and commands | Use a table for options, files and comparisons. Give commands that run as written |
| hexu first | Describe hexu and what it does for the reader. Name Paseo only as a backend, for compatibility or for migration |
| Current state | Describe what works today. Put history in commits and release notes |
| Checked claims | Run each command and open each link before you commit. Link relatively inside the repository |
| Plain style | Short sentences, one term per thing, American spelling, no em dashes, no exclamation marks |
| Human authors | Never credit a tool or a model in a file, commit or pull request |

A short repository needs no `docs/` folder. Add one when a topic no longer fits the README.

## Release notes and changelog standards

Use these headings in this order and leave out the empty ones:

```markdown
### New Features

- Workspaces can now hold several local folders. by @handle

### Improvements

- Failed turns now show their cause in your language. by @handle

### Bug Fixes

- Fixed the fork button missing after you stop a turn by hand. by @handle

### Migration & Chores

- `old.setting` is now `new.setting`. Follow the [migration steps](https://example.com) before you update. by @handle

Full Changelog: https://github.com/OWNER/REPO/compare/PREVIOUS_TAG...NEW_TAG
```

- Write one bullet per change, in one or two sentences. Say what the user sees. For a fix, name the symptom and what caused it to appear.
- Name the affected system or component. Put commands, settings and file names in backticks.
- Write the notes by hand. Never paste commit subjects or hashes.
- For a breaking change, name the old and the new form and link to the steps.
- Publish a SHA-256 checksum with each file. Download the files and compare them before you announce the release.
- Credit the people who contributed. Never credit a tool or a model.
- End with the `Full Changelog:` link. The first release of a repository has none.
