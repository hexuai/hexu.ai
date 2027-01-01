// Each part publishes independently. Only offer files that are still on its release.
export const PART_REPOS = {
  ui: "hexuai/hexu-ui",
  cli: "hexuai/hexu-cli",
  daemon: "hexuai/hexu-server",
  installer: "hexuai/hexu",
} as const;

export const WINDOWS_INSTALLER = "hexu-installer-windows-x64.exe";

export type Release = {
  repo: string;
  tag_name: string;
  draft?: boolean;
  prerelease?: boolean;
  assets: { name: string; size: number; browser_download_url: string }[];
};

/** `earlier` holds the other releases of the app and the service, newest first. They fill in for a release that does not have all files yet. */
export type Releases = { daemon: Release; ui: Release; earlier?: Release[]; cliReleases: Release[]; installerRelease?: Release };

export const unpublished = (repo: string): Release => ({ repo, tag_name: "", assets: [] });
export const isPublished = ({ tag_name }: Release): boolean => tag_name !== "";

const tracks = {
  ui: ["hexu-ui", /^hexu-ui-(linux|macos|windows)/],
  cli: ["hexu", /^hexu-(linux|darwin|windows)/],
  daemon: ["hexu-server", /^hexu-server-(linux|darwin|windows)/],
  installer: ["hexu-installer", /^hexu-installer-windows-x64\.exe$/],
} as const;

function newestFirst(a: Release, b: Release) {
  const version = (release: Release) => release.tag_name.match(/\d+/g)!.map(Number);
  const left = version(a);
  const right = version(b);
  for (let i = 0; i < 4; i++) {
    const order = (right[i] ?? 0) - (left[i] ?? 0);
    if (order) return order;
  }
  return 0;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export async function latestReleases(get: Fetch = fetch, token = process.env.GITHUB_TOKEN): Promise<Releases> {
  const list = async (part: keyof typeof PART_REPOS): Promise<Release[]> => {
    const repo = PART_REPOS[part];
    const response = await get(`https://api.github.com/repos/${repo}/releases?per_page=100`, {
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for the releases of ${repo}`);
    const [prefix, file] = tracks[part];
    const tag = new RegExp(`^${prefix}-v[0-9]+\\.[0-9]+\\.[0-9]+(-[1-9][0-9]*)?$`);
    const releases = await response.json() as Release[];
    return releases
      .filter(rel => !rel.draft && !rel.prerelease && tag.test(rel.tag_name) &&
        rel.assets.some(a => !a.name.endsWith(".sha256") && file.test(a.name)))
      .map(rel => ({ ...rel, repo }))
      .sort(newestFirst);
  };
  const [ui, cliReleases, daemon, installers] = await Promise.all([list("ui"), list("cli"), list("daemon"), list("installer")]);
  return {
    ui: ui[0] ?? unpublished(PART_REPOS.ui),
    daemon: daemon[0] ?? unpublished(PART_REPOS.daemon),
    earlier: [...ui.slice(1), ...daemon.slice(1)],
    cliReleases,
    installerRelease: installers[0],
  };
}
