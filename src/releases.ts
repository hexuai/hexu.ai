// Finds the published files that the page links to.

/** Where releases come from, in order of preference. The second entry serves the builds from before the rename. */
export const RELEASE_REPOS = ["maci0/hexu", "maci0/turbopaseo"] as const;

export type Release = {
  /** The repository that published it, such as `maci0/hexu`. */
  repo: string;
  tag_name: string;
  draft?: boolean;
  prerelease?: boolean;
  assets: { name: string; size: number; browser_download_url: string }[];
};

export type Releases = { daemon: Release; ui: Release; cliReleases: Release[] };

// Three release tracks: the desktop app, the CLI and the daemon. Each pattern also accepts the name from before the rename.
export const isUiTag = (tag: string): boolean => /^(hexu-ui|tpui)-v\d/.test(tag);
export const isCliTag = (tag: string): boolean => /^(hexu|tp)-v\d+\.\d+\.\d+(-[1-9]\d*)?$/.test(tag);
export const isDaemonTag = (tag: string): boolean => /^v[A-Za-z0-9._-]+$/.test(tag);

const isChecksum = (name: string) => name.endsWith(".sha256");
const isUiAsset = (name: string) => !isChecksum(name) && /^((hexu-ui|tpui)-(linux|macos|windows)|TurboPaseo\.exe$)/.test(name);
const isCliAsset = (name: string) => !isChecksum(name) && /^(hexu|tp)-(linux|darwin|windows)/.test(name);
const isDaemonAsset = (name: string) => !isChecksum(name) && /^(hexud|paseo-tp)-(linux|darwin|windows)/.test(name);

/** The name that a file had before the rename. */
export function oldAssetName(name: string): string {
  return name.replace(/^hexu-ui-/, "tpui-").replace(/^hexud-/, "paseo-tp-").replace(/^hexu-/, "tp-");
}

export function isRenamed({ tag_name, assets }: Release): boolean {
  return tag_name.includes("hexu") || assets.some(({ name }) => name.startsWith("hexu"));
}

const versionNumbers = (tag: string) => (tag.match(/\d+/g) ?? []).map(Number);

/** Orders releases: renamed files come after all others, a track's own tags after the daemon's, then the numbers decide. */
export function compareReleases(a: Release, b: Release): number {
  const renamed = Number(isRenamed(a)) - Number(isRenamed(b));
  if (renamed) return renamed;
  const dedicated = Number(!isDaemonTag(a.tag_name)) - Number(!isDaemonTag(b.tag_name));
  if (dedicated) return dedicated;
  const left = versionNumbers(a.tag_name);
  const right = versionNumbers(b.tag_name);
  for (let i = 0; i < Math.min(left.length, right.length); i++) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return left.length - right.length;
}

/** The newest release of each track, or nothing while no daemon release has files. */
export function selectLatestReleases(releases: Release[]): Releases | undefined {
  const published = releases.filter((rel) => !rel.draft && !rel.prerelease).sort((a, b) => compareReleases(b, a));
  const daemons = published.filter((rel) => isDaemonTag(rel.tag_name));
  // Without a daemon to download, the page marks it as unavailable and still links to the other files.
  const daemon = daemons.find((rel) => rel.assets.some((a) => isDaemonAsset(a.name))) ??
    daemons.find((rel) => rel.assets.some((a) => isUiAsset(a.name) || isCliAsset(a.name)));
  if (!daemon) return;
  // Daemon releases carry the app too.
  const ui = published.find((rel) => (isUiTag(rel.tag_name) || isDaemonTag(rel.tag_name)) &&
    rel.assets.some((a) => isUiAsset(a.name))) ?? daemon;
  // The latest CLI tag may still be waiting for its macOS files. Old CLI files do not go with a renamed daemon.
  const cliReleases = published.filter((rel) => isCliTag(rel.tag_name) &&
    rel.assets.some((a) => isCliAsset(a.name)) && (isRenamed(rel) || !isRenamed(daemon)));
  return { daemon, ui, cliReleases };
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Reads the releases of the first repository that has published any. */
export async function latestReleases(get: Fetch = fetch, token = process.env.GITHUB_TOKEN): Promise<Releases> {
  for (const repo of RELEASE_REPOS) {
    const response = await get(`https://api.github.com/repos/${repo}/releases?per_page=100`, {
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(20_000),
    });
    // A missing repository has no releases. Any other failure must not publish links to older files.
    if (response.status === 404) continue;
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for the releases of ${repo}`);
    const list = (await response.json()) as Omit<Release, "repo">[];
    const found = selectLatestReleases(list.map((rel) => ({ ...rel, repo })));
    if (found) return found;
  }
  throw new Error(`No published daemon release in ${RELEASE_REPOS.join(" or ")}`);
}
