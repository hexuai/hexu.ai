// The guides that the page links to, in `docs/` and `plugins/` of the product repository.
// The build refuses a guide or heading that is not listed here. Check that it exists there before adding it.

export const REPO = "hexuai/hexu";
export const GITHUB = `https://github.com/${REPO}`;

const GUIDES: Record<string, { path: string; headings: string[] }> = {
  "README.md": {
    path: "README.md",
    headings: [
      "quickstart",
      "service-management",
    ],
  },
  "agent-microvms.md": {
    path: "docs/research/agent-microvms.md",
    headings: [
      "keep-a-smolvm-machine",
    ],
  },
  "daemon.md": {
    path: "docs/guides/daemon.md",
    headings: [
      "connect-over-ssh-hexu-ssh",
      "git-executable",
      "installation",
      "memory-and-cpu-limits",
      "migrate-from-paseo-or-paseo-bun",
      "scriptable-terminals-and-events",
      "side-by-side-trial",
    ],
  },
  "docs/README.md": {
    path: "docs/README.md",
    headings: [],
  },
  "getting-started.md": {
    path: "docs/user/getting-started.md",
    headings: ["connect-to-an-existing-backend", "windows-x64"],
  },
  "performance-network.md": {
    path: "docs/performance/performance-network.md",
    headings: [
      "session-traffic",
    ],
  },
  "performance-runtime.md": {
    path: "docs/performance/performance-runtime.md",
    headings: [],
  },
  "performance-hexu-ui.md": {
    path: "docs/performance/performance-hexu-ui.md",
    headings: [
      "1-whole-frame-latency-retained-gpu-panels-paners",
      "full-stack-comparison-electron-ui-vs-hexu-ui-sortie-vm",
    ],
  },
  "performance.md": {
    path: "docs/performance/performance.md",
    headings: [
      "isolated-operations",
      "release-frame-measurements",
      "hexu-ui-cold-start",
    ],
  },
  "plugins/agent-freeze/README.md": {
    path: "plugins/agent-freeze/README.md",
    headings: [
      "engines",
      "setup-and-use",
    ],
  },
  "plugins/manager/README.md": {
    path: "plugins/manager/README.md",
    headings: [
      "action-reference",
    ],
  },
  "plugins/visual-ask/README.md": {
    path: "plugins/visual-ask/README.md",
    headings: [
      "supported-widgets",
    ],
  },
  "plugins/sortie/README.md": {
    path: "plugins/sortie/README.md",
    headings: [
      "install",
      "live-stats",
    ],
  },
  "hexu-ui.md": {
    path: "docs/guides/hexu-ui.md",
    headings: [
      "agent-arena",
      "agent-graph",
      "agent-profiles",
      "agents-and-changes",
      "appearance-and-motion",
      "budgets-and-voice",
      "bug-reports",
      "computer-use",
      "connect-to-a-daemon",
      "daemon-compatibility",
      "finding-a-workspace",
      "hive",
      "importing-sessions",
      "install-or-build",
      "manager",
      "plugins-and-yolo-mode",
      "resources-and-cleanup",
      "schedules",
      "setup-wizard",
      "skills",
      "statistics",
      "stroll",
      "subscriptions",
      "sweep",
      "terminals-and-browser-tabs",
      "vibe-mode",
      "workspace-board",
    ],
  },
};

/** The GitHub address of `guide.md#heading`. */
export function docUrl(target: string): string {
  const [name, heading] = target.split("#");
  const guide = Object.hasOwn(GUIDES, name) ? GUIDES[name] : undefined;
  if (!guide) throw new Error(`src/guides.ts has no ${name}`);
  if (heading && !guide.headings.includes(heading)) throw new Error(`${name} has no heading #${heading}`);
  return `${GITHUB}/blob/main/${guide.path}${heading ? `#${heading}` : ""}`;
}
