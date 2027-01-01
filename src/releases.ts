// Finds the published files that the page links to.

/** Each part of hexu is released from a repository of its own. */
export const PART_REPOS = { ui: "maci0/hexu-ui", cli: "maci0/hexu-cli", daemon: "maci0/hexu-server" } as const;

/** Where all parts came from before, in order of preference. They serve a part until its own repository has files for it. */
export const OLD_REPOS = ["maci0/hexu", "maci0/turbopaseo"] as const;

export type Release = {
  /** The repository that published it, such as `maci0/hexu-ui`. */
  repo: string;
  tag_name: string;
  draft?: boolean;
  prerelease?: boolean;
  assets: { name: string; size: number; browser_download_url: string }[];
};

export type Releases = { daemon: Release; ui: Release; cliReleases: Release[] };

/** Stands for a part that has no release yet. */
const unpublished = (repo: string): Release => ({ repo, tag_name: "", assets: [] });
export const isPublished = ({ tag_name }: Release): boolean => tag_name !== "";

// Three release tracks: the desktop app, the CLI and the background service. Each pattern also accepts the names from before.
export const isUiTag = (tag: string): boolean => /^(hexu-ui|tpui)-v\d/.test(tag);
export const isCliTag = (tag: string): boolean => /^(hexu|tp)-v\d+\.\d+\.\d+(-[1-9]\d*)?$/.test(tag);
/** A release that can hold the files of every track, such as `v0.23.2-tp-11`. */
const isSharedTag = (tag: string): boolean => /^v[A-Za-z0-9._-]+$/.test(tag);
export const isDaemonTag = (tag: string): boolean => /^hexu-server-v\d/.test(tag) || isSharedTag(tag);

const isChecksum = (name: string) => name.endsWith(".sha256");
const isUiAsset = (name: string) => !isChecksum(name) && /^((hexu-ui|tpui)-(linux|macos|windows)|TurboPaseo\.exe$)/.test(name);
const isCliAsset = (name: string) => !isChecksum(name) && /^(hexu|tp)-(linux|darwin|windows)/.test(name);
const isDaemonAsset = (name: string) => !isChecksum(name) && /^(hexu-server|hexud|paseo-tp)-(linux|darwin|windows)/.test(name);

const OLD_NAMES: [now: string, before: string[]][] = [["hexu-ui-", ["tpui-"]], ["hexu-server-", ["hexud-", "paseo-tp-"]], ["hexu-", ["tp-"]]];

/** The names that a file had before, newest first. */
export function oldAssetNames(name: string): string[] {
  const [now, before] = OLD_NAMES.find(([now]) => name.startsWith(now)) ?? ["", []];
  return before.map((start) => start + name.slice(now.length));
}

export function isRenamed({ tag_name, assets }: Release): boolean {
  return tag_name.includes("hexu") || assets.some(({ name }) => name.startsWith("hexu"));
}

const versionNumbers = (tag: string) => (tag.match(/\d+/g) ?? []).map(Number);

/** Orders releases: renamed files come after all others, a track's own tags after shared ones, then the numbers decide. */
export function compareReleases(a: Release, b: Release): number {
  const renamed = Number(isRenamed(a)) - Number(isRenamed(b));
  if (renamed) return renamed;
  const dedicated = Number(!isSharedTag(a.tag_name)) - Number(!isSharedTag(b.tag_name));
  if (dedicated) return dedicated;
  const left = versionNumbers(a.tag_name);
  const right = versionNumbers(b.tag_name);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return left.length - right.length;
}

const newestFirst = (releases: Release[]): Release[] =>
  releases.filter((rel) => !rel.draft && !rel.prerelease).sort((a, b) => compareReleases(b, a));

/** The newest release of each track in a repository that serves all of them, or nothing while no daemon release has files. */
export function selectLatestReleases(releases: Release[]): Releases | undefined {
  const published = newestFirst(releases);
  const daemons = published.filter((rel) => isDaemonTag(rel.tag_name));
  // Without a daemon to download, the page marks it as unavailable and still links to the other files.
  const daemon = daemons.find((rel) => rel.assets.some((a) => isDaemonAsset(a.name))) ??
    daemons.find((rel) => rel.assets.some((a) => isUiAsset(a.name) || isCliAsset(a.name)));
  if (!daemon) return;
  // Daemon releases carry the app too.
  const ui = published.find((rel) => (isUiTag(rel.tag_name) || isSharedTag(rel.tag_name)) &&
    rel.assets.some((a) => isUiAsset(a.name))) ?? daemon;
  // The latest CLI tag may still be waiting for its macOS files. Old CLI files do not go with a renamed daemon.
  const cliReleases = published.filter((rel) => isCliTag(rel.tag_name) &&
    rel.assets.some((a) => isCliAsset(a.name)) && (isRenamed(rel) || !isRenamed(daemon)));
  return { daemon, ui, cliReleases };
}

/** Takes each part from its own repository, and from `old` while that has no files for it. */
function selectPartReleases(parts: Record<keyof typeof PART_REPOS, Release[]>, old?: Releases): Releases {
  const withFiles = (releases: Release[], isTag: (tag: string) => boolean, isAsset: (name: string) => boolean) =>
    newestFirst(releases).filter((rel) => isTag(rel.tag_name) && rel.assets.some((a) => isAsset(a.name)));
  const ui = withFiles(parts.ui, isUiTag, isUiAsset)[0] ?? old?.ui ?? unpublished(PART_REPOS.ui);
  const daemon = withFiles(parts.daemon, isDaemonTag, isDaemonAsset)[0] ?? old?.daemon ?? unpublished(PART_REPOS.daemon);
  const cli = withFiles(parts.cli, isCliTag, isCliAsset);
  const before = old?.cliReleases ?? [];
  // A CLI from before the rename does not go with renamed parts.
  return { ui, daemon, cliReleases: cli.length ? [...cli, ...before.filter(isRenamed)] : before };
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Reads the releases that the page offers. */
export async function latestReleases(get: Fetch = fetch, token = process.env.GITHUB_TOKEN): Promise<Releases> {
  const list = async (repo: string): Promise<Release[]> => {
    const response = await get(`https://api.github.com/repos/${repo}/releases?per_page=100`, {
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(20_000),
    });
    // A missing repository has no releases. Any other failure must not publish links to older files.
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for the releases of ${repo}`);
    return ((await response.json()) as Omit<Release, "repo">[]).map((rel) => ({ ...rel, repo }));
  };
  const [ui, cli, daemon] = await Promise.all([PART_REPOS.ui, PART_REPOS.cli, PART_REPOS.daemon].map(list));
  let old: Releases | undefined;
  for (const repo of OLD_REPOS) if (!old) old = selectLatestReleases(await list(repo));
  return selectPartReleases({ ui, cli, daemon }, old);
}
