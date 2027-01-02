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
  published_at?: string;
  assets: { name: string; size: number; browser_download_url: string }[];
};

/** `earlier` holds the other releases of the app and the service, newest first. They fill in for a release that does not have all files yet. */
export type Releases = { daemon: Release; ui: Release; earlier?: Release[]; cliReleases: Release[]; packages?: Release[]; installerRelease?: Release };

export const unpublished = (repo: string): Release => ({ repo, tag_name: "", assets: [] });
export const versionOf = ({ tag_name }: Release) => tag_name.replace(/^.*-v(?=\d)/, "");
export const isPublished = ({ tag_name }: Release): boolean => tag_name !== "";

export const desktopPackage = /^hexu-ui-(linux-x64\.(AppImage|flatpak)|macos\.dmg)$/;

const tracks = {
  packages: ["hexu-packages", desktopPackage],
  ui: ["hexu-ui", /^hexu-ui-(linux|macos|windows)/],
  cli: ["hexu", /^hexu-(linux|darwin|windows)/],
  daemon: ["hexu-server", /^hexu-server-(linux|darwin|windows)/],
  installer: ["(?:hexu-installer|hexu-packages)", /^hexu-installer-windows-x64\.exe$/],
} as const;

export function newestFirst(a: Release, b: Release) {
  const version = (release: Release) => (release.tag_name.match(/\d+/g) ?? []).map(Number);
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
  const fetchPart = async (part: keyof typeof PART_REPOS): Promise<Release[]> => {
    const repo = PART_REPOS[part];
    const response = await get(`https://api.github.com/repos/${repo}/releases?per_page=100`, {
      headers: { Accept: "application/vnd.github+json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 404) return [];
    if (!response.ok) throw new Error(`GitHub answered ${response.status} for the releases of ${repo}`);
    return await response.json() as Release[];
  };
  const list = (part: keyof typeof tracks, releases: Release[]) => {
    const repo = PART_REPOS[part === "packages" ? "installer" : part];
    const [prefix, file] = tracks[part];
    const tag = new RegExp(`^${prefix}-v[0-9]+\\.[0-9]+\\.[0-9]+(-[1-9][0-9]*)?$`);
    return releases
      .filter(rel => !rel.draft && !rel.prerelease && tag.test(rel.tag_name) &&
        rel.assets.some(a => !a.name.endsWith(".sha256") && file.test(a.name)))
      .map(rel => ({ ...rel, repo }))
      .sort(newestFirst);
  };
  const [apps, tools, servers, distribution] = await Promise.all([
    fetchPart("ui"), fetchPart("cli"), fetchPart("daemon"), fetchPart("installer"),
  ]);
  const ui = list("ui", apps);
  const daemon = list("daemon", servers);
  // The legacy installer and desktop release tags have independent version sequences.
  const installers = list("installer", distribution);
  installers.sort((a, b) => {
    const published = (b.published_at ?? "").localeCompare(a.published_at ?? "");
    return published || newestFirst(a, b);
  });
  return {
    packages: list("packages", distribution),
    ui: ui[0] ?? unpublished(PART_REPOS.ui),
    daemon: daemon[0] ?? unpublished(PART_REPOS.daemon),
    earlier: [...ui.slice(1), ...daemon.slice(1)],
    cliReleases: list("cli", tools),
    installerRelease: installers[0],
  };
}

/** Publishes only the assets attached to each selected stable release. */
export function releaseManifest(releases: Releases, generatedAt = new Date().toISOString()) {
  const entry = (release?: Release) => {
    if (!release || !isPublished(release) || release.draft || release.prerelease) return null;
    return {
      tag: release.tag_name,
      version: versionOf(release),
      publishedAt: release.published_at ?? null,
      prerelease: false,
      assets: release.assets
        .map(({ name }) => name)
        .filter(name => name !== "SHA256SUMS" && !name.endsWith(".sha256") && !name.endsWith(".txt")),
    };
  };
  return {
    schema: "hexu.releases@1",
    generatedAt,
    packages: entry(releases.packages?.[0]),
    ui: entry(releases.ui),
    cli: entry(releases.cliReleases[0]),
    server: entry(releases.daemon),
  };
}
