import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  addFingerprints,
  addImportFingerprints,
  benchmarks,
  build,
  demo,
  downloads,
  fromFolder,
  movedSections,
  race,
  renderLooks,
  renderPause,
  renderSlices,
  renderTour,
  renderVisualAsk,
  unpublishedNote,
  validateTour,
  windowsDownload,
  daemonReleaseLinks,
} from "./build.ts";
import { detectSystem, macChip } from "./assets/install.js";
import { demos, looks, slices, visualAskWidgets } from "./scenes.ts";
import { docUrl } from "./src/guides.ts";
import { installScript } from "./src/install.ts";
import { latestReleases, releaseManifest, type Release, type Releases } from "./src/releases.ts";
import { latestRegistry, snapshot } from "./src/plugins.ts";
import { installCommand, installUrl, matches, readRegistry, renderCards, renderFilters, signature } from "./assets/plugins.js";
import { tour } from "./tour.ts";

const page = readFileSync(join(import.meta.dir, "index.html"), "utf8");
const features = readFileSync(join(import.meta.dir, "features.html"), "utf8");
const plugins = readFileSync(join(import.meta.dir, "plugins.html"), "utf8");

test("every tour stop has a valid duration and every screenshot and guide heading exists", () => {
  validateTour(tour);
  expect(new Set(tour.map(chapter => chapter.label)).size).toBe(tour.length);
  for (const chapter of tour) {
    expect(chapter.guide).toMatch(/\.md#.+/);
    for (const step of chapter.steps) {
      if ("shot" in step) expect(step.alt.trim()).not.toBe("");
    }
  }
});

test("every tour stop has a unique, rendered URL slug", () => {
  const slugs = tour.flatMap(chapter => chapter.steps.map(step => step.slug));
  expect(new Set(slugs).size).toBe(slugs.length);
  const html = renderTour();
  const stops = tour.flatMap(chapter => chapter.steps.map(step => chapter.slug + "/" + step.slug));
  for (const [, target] of (page + features).matchAll(/href="(?:\.\.\/)?#tour\/([^"]+)"/g)) {
    expect(stops).toContain(target);
  }
  for (const chapter of tour) {
    expect(html).toContain(`data-slug="${chapter.slug}"`);
    for (const step of chapter.steps) {
      expect(step.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(html).toContain(`data-seconds="${step.seconds}" data-slug="${step.slug}"`);
    }
  }
  expect(html).toContain('aria-label="Copy link to current tour stop"');
});

test("screenshots have enough resolution for the full-window tour", async () => {
  const dir = join(import.meta.dir, "images");
  const templates = [page, features, renderTour(), renderLooks(), renderSlices()].join("\n");
  const used = new Set([...templates.matchAll(/\{\{(?:shot|frame|hero|poster) ([\w-]+)/g)].map(match => match[1]));
  const files = readdirSync(dir);
  expect(files.map(file => file.replace(/\.(webp|png)$/, "")).sort()).toEqual([...used].sort());
  for (const file of files) {
    const data = await Bun.file(join(dir, file)).arrayBuffer();
    const { width, height } = await new Bun.Image(data).metadata();
    expect(width, file).toBeGreaterThanOrEqual(1920);
    expect(height, file).toBeGreaterThanOrEqual(1254);
  }
});

test("MicroVM Isolation links the showcase and tour to the smolvm setup guide", () => {
  const html = features;
  const guide = "agent-microvms.md#keep-a-smolvm-machine";
  const card = html.match(/<article [^>]*id="microvm"[^>]*>[\s\S]*?<\/article>/)?.[0];
  const chapter = tour.find(chapter => chapter.label === "MicroVM Isolation");
  expect(card).toContain("{{demo microvm}}");
  expect(card).toContain("doc:" + guide);
  expect(chapter?.guide).toBe(guide);
  expect(chapter?.steps).toContainEqual(expect.objectContaining({ demo: "microvm" }));
});

test("the showcase and tour share HD video and poster pairs", async () => {
  const html = features;
  const cards = [...html.matchAll(/\{\{demo ([\w-]+)\}\}/g)].map(match => match[1]);
  const clips = tour.flatMap(chapter => chapter.steps.flatMap(step => "demo" in step ? [step.demo] : []));
  const names = Object.keys(demos).sort();
  expect(readdirSync(join(import.meta.dir, "demos")).sort()).toEqual(
    names.flatMap(name => [name + ".webm", name + ".webp"]).sort(),
  );
  expect(names).toContain("hosts");
  expect(names).toContain("dictation");
  expect(names).toContain("zen");
  expect(names).toContain("microvm");
  expect(names).toContain("spydr");
  expect(names).toContain("triage");
  expect(names).toContain("quick-terminal");
  expect(names).toContain("past-chat");
  expect(names).toContain("tab-groups");
  expect(html).not.toContain("{{shot spydr");
  expect(cards.sort()).toEqual(names);
  expect(clips.sort()).toEqual(names);
  for (const name of names) {
    const path = join(import.meta.dir, "demos", name);
    const clip = demo(name, true);
    expect(clip).toContain('width="2304" height="1504"');
    expect(clip).toContain(`preload="none" poster="demos/${name}.webp" data-src="demos/${name}.webm"`);
    expect(clip).not.toContain(" src=");
    expect(demo(name)).toContain(clip);
    expect(demo(name)).toContain(`href="demos/${name}.webm"`);
    const video = Bun.file(path + ".webm");
    expect(video.size, name).toBeLessThan(3 * 1024 * 1024);
    expect(await video.slice(0, 4).bytes(), name).toEqual(Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3));
    const image = await Bun.file(path + ".webp").arrayBuffer();
    expect(new TextDecoder().decode(image.slice(12, 16)), name).toBe("VP8L");
    const poster = await new Bun.Image(image).metadata();
    expect(poster.format, name).toBe("webp");
    expect([poster.width, poster.height], name).toEqual([2304, 1504]);
  }
});

test("the home page shows seven features and leaves the rest to the features page", () => {
  expect(page.match(/<article class="tile/g)?.length).toBe(7);
  expect(features.match(/<article class="tile/g)!.length).toBeGreaterThan(30);
  for (const part of ["{{gallery}}", "{{visual-ask}}", "{{benchmarks}}"]) {
    expect(page).not.toContain(part);
    expect(features).toContain(part);
  }
});

test("the pages name Paseo only as a backend, for migration and in measurements", () => {
  const words = (html: string) => html.replace(/<[^>]+>/g, " ").match(/\bPaseo\b/g)?.length ?? 0;
  // Install: already running it. Documentation: moving from it. Footer: the credit.
  expect(words(page)).toBe(3);
  // The measured version and the footer.
  expect(words(features)).toBe(2);
  expect(words(renderTour())).toBe(0);
});

test("every link within and between the two pages has a target", () => {
  const ids = (html: string) => new Set([...(html + renderTour()).matchAll(/ id="([\w-]+)"/g)].map(match => match[1]));
  const check = (from: string, prefix: string, to: string) => {
    const links = [...from.matchAll(new RegExp(`href="${prefix}#([\\w-]+)"`, "g"))].map(match => match[1]);
    expect(links.length, prefix).toBeGreaterThan(0);
    for (const link of links) expect(ids(to).has(link), `${prefix}#${link}`).toBe(true);
  };
  const home = page.replace("{{tour}}", renderTour);
  check(home, "", page);
  check(home, "features/", features);
  check(features, "", features);
  check(features, "../", page);
  check(plugins, "../", page);
});

test("old addresses of the home page lead to the features page", () => {
  const moved = movedSections(page, features);
  for (const id of ["features", "manager", "visual-ask", "hive", "microvm", "quick-terminal", "vertical-tabs", "remote", "timeline", "suspend",
    "resources", "frame-timing", "hosts", "past-chat", "local-dictation", "organize-tabs", "zen", "parts", "benchmarks"]) {
    expect(moved).toContain(id);
  }
  for (const id of ["main", "tour", "themes", "install", "downloads", "source", "docs"]) expect(moved).not.toContain(id);
});

test("a page in a folder finds the files at the root", () => {
  expect(fromFolder('<img src="images/a-640.webp" srcset="images/a-640.webp 640w, images/a-1000.webp 1000w">'))
    .toBe('<img src="../images/a-640.webp" srcset="../images/a-640.webp 640w, ../images/a-1000.webp 1000w">');
  expect(fromFolder('<video poster="demos/a.webp" data-src="demos/a.webm">')).toBe('<video poster="../demos/a.webp" data-src="../demos/a.webm">');
  for (const same of ['href="#hive"', 'href="../#install"', 'href="https://hexu.ai/assets/card.png"']) expect(fromFolder(same)).toBe(same);
});

test("a changed file gets a new address", () => {
  const add = (html: string) => addFingerprints(html, path => path.length.toString());
  expect(add('<link href="assets/style.css"><video poster="demos/a.webp" data-src="demos/a.webm">'))
    .toBe('<link href="assets/style.css?v=16"><video poster="demos/a.webp?v=12" data-src="demos/a.webm?v=12">');
  const picture = add('<img src="images/a-640.webp" srcset="images/a-640.webp 640w, images/a-1000.webp 1000w">');
  expect(picture).toBe('<img src="images/a-640.webp?v=17" srcset="images/a-640.webp?v=17 640w, images/a-1000.webp?v=18 1000w">');
  expect(fromFolder(picture)).toContain('srcset="../images/a-640.webp?v=17 640w, ../images/a-1000.webp?v=18 1000w"');
  expect(add('href="assets/archivo.woff2"')).toContain("archivo.woff2?v=");
  expect(add('href="favicon.ico"')).toContain("favicon.ico?v=");
  expect(add('content="https://hexu.ai/assets/card.png"')).toContain("assets/card.png?v=");
  for (const same of ['href="features/"', "the assets/ folder"]) {
    expect(add(same)).toBe(same);
  }
  // Every import has to match, or a new script would run with an old one.
  const dir = join(import.meta.dir, "assets");
  for (const file of readdirSync(dir).filter(name => name.endsWith(".js"))) {
    const script = readFileSync(join(dir, file), "utf8");
    const marked = addImportFingerprints(script, () => "1");
    expect(marked.match(/\.js\?v=1"/g)?.length ?? 0, file).toBe(script.match(/^import /gm)?.length ?? 0);
    expect(marked.replaceAll("?v=1", ""), file).toBe(script);
  }
});

test("the tour has 67 stops on one stage and no recording loads by itself", () => {
  const html = renderTour();
  const steps = tour.flatMap(chapter => chapter.steps);
  expect(steps.length).toBe(67);
  expect(html).toContain(`Stop <b>1</b> of ${steps.length}`);
  expect(html.match(/data-seconds="/g)?.length).toBe(steps.length);
  expect(html.match(/class="stage"/g)?.length).toBe(1);
  // Vibe Mode shares one scene. Every other stop has a view with its number.
  const views = [...html.matchAll(/data-view="(\d+)" hidden>/g)].map(match => Number(match[1]));
  expect(views).toEqual(steps.flatMap((step, i) => "vibe" in step ? [] : [i]));
  expect(html).not.toMatch(/<video[^>]* src=/);
  expect(html).not.toContain("autoplay");
  expect(html).toContain('poster="{{poster vibe-full}}" data-src="demos/vibe.webm"');
});

test("suspending an agent is shown as an experiment, with what it does not keep", () => {
  const chapter = tour.find(({ slug }) => slug === "suspend-and-resume");
  const tile = (html: string) => html.split("<article").find(part => part.includes("{{pause disk}}"));
  for (const text of [chapter?.summary, tile(page), tile(features)]) {
    expect(text).toContain("This is an experiment.");
    expect(text).toContain("It needs a plugin");
  }
  expect(tile(features)).toContain("Commands that were running end.");
  const disk = renderPause("disk");
  expect(disk).toContain("Resume from disk</th>");
  expect(disk).toContain('<tr><th scope="row">Running commands</th><td class="on">Active</td><td class="ended">End</td><td></td></tr>');
  expect(renderPause("memory")).toContain('<tr><th scope="row">Computer</th><td class="on">On</td><td class="on">Stays on</td><td class="on">On</td></tr>');
});

test("Visual Ask highlights all 7 interactive widgets with Liquid Glass, Dark, Light, and reduced motion", () => {
  const html = features;
  const css = readFileSync(join(import.meta.dir, "assets/style.css"), "utf8");
  expect(html).toContain('id="visual-ask"');
  expect(html).toContain("{{visual-ask}}");
  expect(html).toContain("doc:plugins/visual-ask/README.md#supported-widgets");
  expect(visualAskWidgets.length).toBe(7);

  const rendered = renderVisualAsk();
  for (const widget of visualAskWidgets) {
    expect(rendered).toContain(`data-va-widget="${widget.id}"`);
    expect(rendered).toContain(widget.name.replaceAll("&", "&amp;"));
  }
  expect(rendered).toContain('data-va-theme="glass"');
  expect(rendered).toContain('data-va-theme="dark"');
  expect(rendered).toContain('data-va-theme="light"');
  expect(css).toContain(".va-theme-glass");
  expect(css).toContain(".va-theme-dark");
  expect(css).toContain(".va-theme-light");
  expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  const chapter = tour.find(c => c.slug === "visual-ask");
  expect(chapter?.guide).toBe("plugins/visual-ask/README.md#supported-widgets");
});

test("the pages name one number of themes", () => {
  const counts = [...(page + features).matchAll(/(\d+)(?: built-in)? themes/g)].map(match => match[1]);
  expect(counts.length).toBeGreaterThan(0);
  expect(new Set(counts)).toEqual(new Set(["27"]));
});

test("each theme has a real screenshot, its documented launch option and a place on the page", () => {
  const html = renderLooks();
  const css = readFileSync(join(import.meta.dir, "assets/style.css"), "utf8");
  expect(looks.map(look => look.name)).toEqual([
    "Mac OS 9 Platinum", "Windows Vista Aero", "macOS Liquid Glass", "Windows XP Luna", "Windows 2000", "Light", "Dark",
  ]);
  expect(html.match(/ checked>/g)?.length).toBe(1);
  for (const { id, shot } of looks) {
    expect(html).toContain(`<code>hexu-ui --theme ${id}</code>`);
    expect(tour.find(chapter => chapter.slug === "themes")?.steps).toContainEqual(expect.objectContaining({ theme: id, shot }));
    expect(html).toContain(`{{shot ${shot} | `);
    expect(html).toContain(`value="${id}"`);
    expect(css).toContain(`.desks:has([value="${id}"]:checked) .${id}`);
  }
});

test("the filter covers every feature, and controls that need a script start hidden", () => {
  const html = features;
  const topics = [...html.matchAll(/<button type="button" data-topic="(\w*)"/g)].map(match => match[1]);
  const tiles = [...html.matchAll(/<article class="tile[^"]*" data-topic="(\w+)"/g)].map(match => match[1]);
  expect(tiles.length).toBe(html.match(/<article class="tile/g)?.length ?? 0);
  expect(new Set(tiles)).toEqual(new Set(topics.filter(Boolean)));
  for (const [tag] of (page + html).matchAll(/<[^>]*data-needs-script[^>]*>/g)) expect(tag).toEndWith(" hidden>");
  expect(demo("manager")).toMatch(/<input type="range"[^>]* disabled hidden>/);
});

test("bad tour references and empty stops fail before publishing", () => {
  const chapter = tour[0];
  expect(() => validateTour([{ ...chapter, guide: "hexu-ui.md#missing-tour-section" }])).toThrow("no heading");
  expect(() => validateTour([{ ...chapter, steps: [] }])).toThrow("Empty chapter");
  const step = { label: "Preview", seconds: 4, shot: "missing", alt: "Missing screenshot" };
  expect(() => validateTour([{ ...chapter, steps: [step] }])).toThrow("Missing screenshot");
  expect(() => validateTour([{ ...chapter, steps: [{ ...step, seconds: 0 }] }])).toThrow("Invalid timing");
});

const releaseWithTag = (
  tag_name: string,
  names: string[],
  opts: Pick<Release, "draft" | "prerelease" | "published_at"> & { repo?: string } = {},
): Release => ({
  repo: opts.repo ?? "hexuai/hexu",
  tag_name,
  draft: opts.draft,
  prerelease: opts.prerelease,
  published_at: opts.published_at,
  assets: names.map((name) => ({
    name,
    size: 5_000_000,
    browser_download_url: `https://github.com/${opts.repo ?? "hexuai/hexu"}/releases/download/${tag_name}/${name}`,
  })),
});

const release = (...names: string[]): Release => releaseWithTag("v1.0.0", names);

/** One release that serves all three tracks. */
const bundle = (rel: Release): Releases => ({ daemon: rel, ui: rel, cliReleases: [] });

test("the OS selector starts without a choice and offers a shell installer on macOS", () => {
  const html = page.split('id="install"')[1].split("</section>")[0];
  expect(html).toContain('role="radiogroup" aria-label="Operating system"');
  expect(html.match(/name="os" id="\w+"(?: checked)?/g)).toEqual([
    'name="os" id="linux"', 'name="os" id="macos"', 'name="os" id="windows"',
  ]);
  expect(html).toContain('class="platform-prompt"');
  expect(html).toContain('class="unix"');
  expect(html.replace(/<[^>]+>/g, "")).toContain("curl -fsSL https://hexu.ai/install.sh | sh");
  expect(html).toContain("{{windows-download}}");
  expect(html).toMatch(/<details class="fold">\s*<summary>Direct downloads and checksums<\/summary>\s*<div id="direct" tabindex="-1">\{\{downloads\}\}<\/div>/);
  expect(html).not.toMatch(/rename it|powershell/i);
  expect(html).toContain("<h3><code>hexu-ui</code></h3>");
  expect(html).toContain("<h3><code>hexu</code></h3>");
  expect(html).toContain("hexu term");
  expect(html).toContain("hexu events");
  expect(html).toContain("<h3>Background service</h3>");
  expect(html).toContain("It runs your agents and terminals, and starts without Node.js or a compiler.");
  for (const text of [page, features]) expect(text).not.toMatch(/tokio|porffor/i);
});

test("platform hints detect desktop systems and leave the choice open for other devices", () => {
  expect(detectSystem({ platform: "Win32" })).toBe("windows");
  expect(detectSystem({ platform: "MacIntel", maxTouchPoints: 0 })).toBe("macos");
  expect(detectSystem({ platform: "MacIntel", maxTouchPoints: 5 })).toBeUndefined();
  expect(detectSystem({ platform: "Linux x86_64", userAgent: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)" })).toBeUndefined();
  expect(detectSystem({ platform: "Linux x86_64", userAgentData: { mobile: true } })).toBeUndefined();
  expect(detectSystem({ platform: "Linux x86_64", userAgentData: { platform: "Windows" } })).toBe("windows");
  expect(detectSystem({ userAgentData: { platform: "macOS" } })).toBe("macos");
  expect(detectSystem({ userAgent: "Mozilla/5.0 (X11; Linux x86_64)" })).toBe("linux");
  expect(detectSystem({ platform: "Linux armv8l", userAgentData: { platform: "Android" } })).toBeUndefined();
  expect(detectSystem({ platform: "Linux", userAgent: "Mozilla/5.0 (Linux; Android 14)" })).toBeUndefined();
  expect(detectSystem({ platform: "Unknown" })).toBeUndefined();
  expect(detectSystem({})).toBeUndefined();
  expect(macChip("arm", "MacIntel")).toBe("arm64");
  expect(macChip("x86", "MacIntel")).toBe("x64");
  expect(macChip(undefined, "MacARM64")).toBe("arm64");
  expect(macChip(undefined, "MacIntel")).toBeUndefined();
});

test("the standalone Windows app remains available without an installer", () => {
  const ui = releaseWithTag("hexu-ui-v1.0.0", ["hexu-ui-windows-x64.exe", "hexu-ui-windows-x64.exe.sha256"]);
  expect(windowsDownload(bundle(ui))).toContain('hexu-ui-v1.0.0/hexu-ui-windows-x64.exe">Download hexu for Windows</a>');
  expect(windowsDownload(bundle(ui))).toContain('hexu-ui-v1.0.0/hexu-ui-windows-x64.exe.sha256">Download the SHA-256 checksum</a>');
  expect(windowsDownload(bundle(ui))).toContain(`href="${docUrl("getting-started.md#windows-x64")}">Windows setup</a>`);
  expect(downloads(bundle(ui))).toContain("hexu-ui-v1.0.0/hexu-ui-windows-x64.exe.sha256");
  expect(windowsDownload(bundle(release()))).not.toContain(".exe");
});

const answer = (answers: Record<string, Release[] | number>) => async (url: string) => {
  const body = answers[url.match(/repos\/hexuai\/([\w-]+)\//)![1]] ?? [];
  return typeof body === "number" ? new Response("", { status: body }) : Response.json(body);
};

test("the page says which parts are not published yet instead of linking to them", async () => {
  const ui = [releaseWithTag("hexu-ui-v1.2.0", ["hexu-ui-linux-x64", "hexu-ui-windows-x64.exe"], { repo: "hexuai/hexu-ui" })];
  const cli = [releaseWithTag("hexu-v1.1.7", ["hexu-linux-x64", "hexu-installer-windows-x64.exe"], { repo: "hexuai/hexu-cli" })];
  const daemon = [releaseWithTag("hexu-server-v1.0.0", ["hexu-server-linux-x64"], { repo: "hexuai/hexu-server" })];

  const none = await latestReleases(answer({ "hexu-cli": cli }));
  expect(unpublishedNote(none)).toContain("The desktop app and the background service are not published yet.");
  expect(unpublishedNote(none)).toContain('href="#source"');
  expect(windowsDownload(none)).toBe("");
  expect(downloads(none)).toContain('<li class="missing">Desktop app<small>Not published yet</small></li>');
  expect(downloads(none)).toContain("hexu-v1.1.7/hexu-linux-x64");
  expect(downloads(none)).not.toMatch(/releases\/download\/[^"]*(hexu-ui|hexu-server)-/);

  const app = await latestReleases(answer({ "hexu-cli": cli, "hexu-ui": ui }));
  expect(unpublishedNote(app)).toContain("The background service is not published yet.");
  expect(unpublishedNote(app)).toContain("connect the desktop app to a daemon you already have");
  expect(unpublishedNote(app)).not.toContain("ends with an error");
  expect(unpublishedNote(app)).toContain('href="#connect"');
  expect(windowsDownload(app)).toContain("hexu-installer-windows-x64.exe");
  expect(downloads(app)).toContain("hexu-ui-v1.2.0/hexu-ui-linux-x64");

  expect(unpublishedNote(await latestReleases(answer({ "hexu-cli": cli, "hexu-ui": ui, "hexu-server": daemon })))).toContain("The background service for macOS and Windows x64 is not published yet.");
  const everywhere = [releaseWithTag("hexu-server-v1.0.0", ["hexu-server-linux-x64", "hexu-server-darwin-arm64", "hexu-server-darwin-x64", "hexu-server-windows-x64.exe"], { repo: "hexuai/hexu-server" })];
  expect(unpublishedNote(await latestReleases(answer({ "hexu-cli": cli, "hexu-ui": ui, "hexu-server": everywhere })))).toBe("");
  for (const id of ["source", "connect"]) expect(page).toContain(`id="${id}"`);
});

test("each part comes from its own repository as soon as that has files for it", async () => {
  const own = {
    "hexu-ui": [releaseWithTag("hexu-ui-v1.2.0", ["hexu-ui-linux-x64", "hexu-ui-windows-x64.exe"], { repo: "hexuai/hexu-ui" })],
    "hexu-cli": [releaseWithTag("hexu-v1.2.0", ["hexu-linux-x64", "hexu-installer-windows-x64.exe", "hexu-installer-windows-x64.exe.sha256"], { repo: "hexuai/hexu-cli" })],
    "hexu-server": [releaseWithTag("hexu-server-v1.0.0", ["hexu-server-linux-x64"], { repo: "hexuai/hexu-server" }), releaseWithTag("v0.24.0-hexu-1", ["hexu-server-linux-x64"], { repo: "hexuai/hexu-server" })],
  };
  const shared = [releaseWithTag("hexu-ui-v9.0.0", ["hexu-ui-linux-x64"])];
  own["hexu-cli"].push(
    releaseWithTag("hexu-v1.1.9", ["hexu-darwin-arm64"], { repo: "hexuai/hexu-cli" }),
    releaseWithTag("hexu-v1.1.10-2", ["hexu-darwin-arm64"], { repo: "hexuai/hexu-cli" }),
    releaseWithTag("hexu-v1.2.1", ["hexu-darwin-x64.sha256"]),
  );
  const tags = ({ ui, cliReleases, daemon }: Releases) => [ui.tag_name, cliReleases[0].tag_name, daemon.tag_name];

  const all = await latestReleases(answer({ ...own, hexu: shared }));
  expect(tags(all)).toEqual(["hexu-ui-v1.2.0", "hexu-v1.2.0", "hexu-server-v1.0.0"]);
  const html = downloads(all);
  expect(html).toContain("hexuai/hexu-ui/releases/download/hexu-ui-v1.2.0/hexu-ui-linux-x64");
  expect(html).toContain("hexuai/hexu-cli/releases/download/hexu-v1.2.0/hexu-installer-windows-x64.exe");
  expect(html).toContain("hexuai/hexu-server/releases/download/hexu-server-v1.0.0/hexu-server-linux-x64");
  // A platform can still use its last published CLI while a newer one builds.
  expect(html).toContain("hexuai/hexu-cli/releases/download/hexu-v1.1.10-2/hexu-darwin-arm64");
  expect(html).toContain('<li class="missing">CLI · Intel<small>Unavailable in hexu-v1.2.0</small></li>');
  expect(windowsDownload(all)).toContain("hexu-installer-windows-x64.exe");
  expect(windowsDownload(all)).toContain("It installs the app");
  const missing = await latestReleases(answer({ ...own, "hexu-ui": [], hexu: shared }));
  expect(missing.ui.tag_name).toBe("");
  expect(downloads(missing)).not.toContain("v9.0.0");
  await expect(latestReleases(answer({ ...own, "hexu-server": 500, hexu: shared }))).rejects.toThrow("500 for the releases of hexuai/hexu-server");
});

test("a release that has only some files yet leaves the others on the release before it", async () => {
  const server = (version: string, ...files: string[]) => releaseWithTag(`hexu-server-v${version}`, files, { repo: "hexuai/hexu-server" });
  const app = (version: string, ...files: string[]) => releaseWithTag(`hexu-ui-v${version}`, files, { repo: "hexuai/hexu-ui" });
  const found = await latestReleases(answer({
    "hexu-ui": [app("1.1.15", "hexu-ui-linux-x64"), app("1.1.14-2", "hexu-ui-linux-x64", "hexu-ui-macos.dmg", "hexu-ui-windows-x64.exe", "hexu-ui-windows-x64.exe.sha256"), app("1.1.13", "hexu-ui-macos.dmg")],
    "hexu-server": [server("1.0.1", "hexu-server-linux-x64", "hexu-server-darwin-x64.sha256"), server("1.0.0", "hexu-server-linux-x64", "hexu-server-darwin-arm64", "SHA256SUMS")],
  }));
  const html = downloads(found);
  expect(html).toContain("hexu-ui-v1.1.15/hexu-ui-linux-x64");
  expect(html).not.toContain("hexu-ui-v1.1.14-2/hexu-ui-linux-x64");
  expect(html).toContain('hexu-ui-v1.1.14-2/hexu-ui-macos.dmg">hexu-ui-macos.dmg</a> · 1.1.14-2 · ');
  expect(html).toContain("hexu-ui-v1.1.14-2/hexu-ui-windows-x64.exe.sha256");
  expect(html).not.toContain("hexu-ui-v1.1.13");
  expect(html).toContain("hexu-server-v1.0.1/hexu-server-linux-x64");
  expect(html).toContain("hexu-server-v1.0.0/hexu-server-darwin-arm64");
  const summaries = daemonReleaseLinks(found);
  expect(summaries).toContain('class="service-releases linux"><small><a href="https://github.com/hexuai/hexu-server/releases/tag/hexu-server-v1.0.1"');
  expect(summaries).toContain('class="service-releases macos"><small>Apple silicon · <a href="https://github.com/hexuai/hexu-server/releases/tag/hexu-server-v1.0.0"');
  expect(summaries).toContain("<small>Intel · No service download</small>");
  expect(summaries).toContain('hexu-server-v1.0.0/SHA256SUMS');
  expect(summaries).toContain('class="service-releases windows"><small>No service download for this platform</small>');
  expect(html).toContain("Background service · Intel<small>Unavailable in hexu-server-v1.0.1</small>");
  expect(windowsDownload(found)).toContain("hexu-ui-v1.1.14-2/hexu-ui-windows-x64.exe.sha256");
  expect(unpublishedNote(found)).toContain("The background service for macOS on Intel and Windows x64 is not published yet.</strong> You can");
  expect(unpublishedNote(found)).not.toContain("macOS on Apple silicon");
});

test("Mac service downloads identify the release for each chip when releases differ", async () => {
  const server = (version: string, ...files: string[]) => releaseWithTag(`hexu-server-v${version}`, files, { repo: "hexuai/hexu-server" });
  const releases = await latestReleases(answer({
    "hexu-server": [
      server("1.0.5", "hexu-server-darwin-x64", "hexu-server-darwin-x64.sha256"),
      server("1.0.0", "hexu-server-darwin-arm64", "hexu-server-darwin-arm64.sha256"),
    ],
  }));
  const summary = daemonReleaseLinks(releases);
  expect(summary).toContain('<small>Apple silicon · <a href="https://github.com/hexuai/hexu-server/releases/tag/hexu-server-v1.0.0"');
  expect(summary).toContain('<small>Intel · <a href="https://github.com/hexuai/hexu-server/releases/tag/hexu-server-v1.0.5" aria-label="Intel background service 1.0.5">1.0.5</a>');
  const html = downloads(releases);
  expect(html).toContain('hexu-server-darwin-arm64</a> · 1.0.0 ·');
  expect(html).toContain('hexu-server-darwin-x64</a> · 1.0.5 ·');
  expect(html).toContain('hexu-server-v1.0.0/hexu-server-darwin-arm64.sha256');
  expect(html).toContain('hexu-server-v1.0.5/hexu-server-darwin-x64.sha256');
  const common = await latestReleases(answer({
    "hexu-server": [server("1.0.6", "hexu-server-darwin-x64", "hexu-server-darwin-arm64")],
  }));
  expect(daemonReleaseLinks(common)).not.toContain("Apple silicon ·");
  expect(daemonReleaseLinks(common)).not.toContain("Intel ·");
});

test("both Windows links prefer the newest published umbrella installer and fall back to the CLI", async () => {
  const exe = "hexu-installer-windows-x64.exe";
  const files = [exe, exe + ".sha256"];
  const own = {
    "hexu-ui": [releaseWithTag("hexu-ui-v1.2.0", ["hexu-ui-windows-x64.exe"], { repo: "hexuai/hexu-ui" })],
    "hexu-server": [releaseWithTag("hexu-server-v1.0.0", ["hexu-server-linux-x64"], { repo: "hexuai/hexu-server" })],
    "hexu-cli": [
      releaseWithTag("hexu-v1.2.1", ["hexu-windows-x64.exe"], { repo: "hexuai/hexu-cli" }),
      releaseWithTag("hexu-v1.2.0", ["hexu-windows-x64.exe", ...files], { repo: "hexuai/hexu-cli" }),
    ],
  };
  const ignored = [
    releaseWithTag("hexu-installer-v2.0.0", files, { draft: true }),
    releaseWithTag("hexu-installer-v2.0.0-rc1", files, { prerelease: true }),
    releaseWithTag("hexu-installer-v1.9.0", [exe + ".sha256"]),
    releaseWithTag("hexu-v9.0.0", files),
  ];
  const published = [
    releaseWithTag("hexu-installer-v1.0.9", files),
    releaseWithTag("hexu-installer-v1.0.10", files),
  ];
  for (const [hexu, url] of [
    [404, `https://github.com/hexuai/hexu-cli/releases/download/hexu-v1.2.0/${exe}`],
    [ignored, `https://github.com/hexuai/hexu-cli/releases/download/hexu-v1.2.0/${exe}`],
    [[...ignored, ...published], `https://github.com/hexuai/hexu/releases/download/hexu-installer-v1.0.10/${exe}`],
  ] as const) {
    const releases = await latestReleases(answer({ ...own, hexu: typeof hexu === "number" ? hexu : [...hexu] }));
    expect(windowsDownload(releases)).toContain(`href="${url}"`);
    expect(windowsDownload(releases)).toContain(`href="${url}.sha256"`);
    expect(downloads(releases)).toContain(`href="${url}"`);
    expect(downloads(releases)).toContain(`href="${url}.sha256"`);
    expect(downloads(releases)).toContain("hexuai/hexu-cli/releases/download/hexu-v1.2.1/hexu-windows-x64.exe");
  }
});

test("removed files leave no download links or cross-track fallbacks", async () => {
  const found = await latestReleases(answer({
    "hexu-server": [releaseWithTag("hexu-server-v1.0.0", ["hexu-server-linux-x64.sha256", "hexu-linux-x64"])],
    "hexu-ui": [releaseWithTag("hexu-ui-v1.1.14-2", ["hexu-ui-linux-x64"], { repo: "hexuai/hexu-ui" })],
  }));
  expect(downloads(found)).toContain("hexu-ui-v1.1.14-2/hexu-ui-linux-x64");
  expect(downloads(found)).not.toContain("releases/download/hexu-server");
  expect(downloads(found)).toContain('CLI<small>Not published yet</small>');
});

test("only a shell script from the CLI repository is served as install.sh", async () => {
  const script = "#!/bin/sh\nset -eu\n";
  let asked = "";
  expect(await installScript(async (url) => { asked = url; return new Response(script); })).toBe(script);
  expect(asked).toBe("https://raw.githubusercontent.com/hexuai/hexu-cli/main/install.sh");
  await expect(installScript(async () => new Response("", { status: 404 }))).rejects.toThrow("404");
  await expect(installScript(async () => new Response("<!doctype html>"))).rejects.toThrow("not a shell script");
  expect(page + features).not.toContain("raw.githubusercontent.com");
});

test("an address outside the repository is refused", () => {
  const bad = release("hexu-linux-x64");
  bad.assets[0].browser_download_url = "https://example.com/hexu-linux-x64";
  expect(() => downloads({ ...bundle(bad), cliReleases: [bad] })).toThrow("Unexpected address");
});

test("a guide or heading that is not listed fails", () => {
  expect(docUrl("README.md#quickstart")).toBe("https://github.com/hexuai/hexu/blob/main/README.md#quickstart");
  expect(docUrl("docs/README.md")).toEndWith("/blob/main/docs/README.md");
  for (const [, target] of (page + features).matchAll(/"doc:([^"]+)"/g)) expect(docUrl(target)).toStartWith("https://github.com/hexuai/hexu/");
  expect(() => docUrl("hexu-ui.md#no-such-heading")).toThrow("no heading");
  expect(() => docUrl("no-such-guide.md")).toThrow("has no no-such-guide.md");
});

test("the page carries the hexu name, address and icons", () => {
  const head = page.split("</head>")[0];
  expect(head).toContain("<title>hexu: ");
  expect(head).toContain('<link rel="canonical" href="https://hexu.ai/">');
  for (const name of ["og:title", "og:url", "og:image", "og:site_name"]) expect(head).toContain(`property="${name}"`);
  for (const [, path] of head.matchAll(/<link rel="(?:icon|apple-touch-icon)"[^>]* href="([^"]+)"/g)) {
    const file = Bun.file(join(import.meta.dir, path.startsWith("assets/") ? path : `public/${path}`));
    expect(file.size, path).toBeGreaterThan(0);
  }
  expect(features).toContain('<link rel="canonical" href="https://hexu.ai/features/">');
  const sources = ["index.html", "features.html", "scenes.ts", "tour.ts", "src/guides.ts"].map(name => readFileSync(join(import.meta.dir, name), "utf8"));
  const text = sources.join("\n");
  for (const [, owner, repo] of text.matchAll(/github\.com\/(maci0|hexuai)\/([\w.-]+)/g)) {
    const own = owner === "hexuai" ? ["hexu", "hexu-cli", "hexu-ui", "hexu-server"] : ["win2kcss"];
    expect(own, `${owner}/${repo}`).toContain(repo.replace(/\.git$/, ""));
  }
  expect(text).not.toContain("\u2014");
});

test("the race draws a blink and the measured start to one scale", () => {
  const html = race(20.5);
  expect([...html.matchAll(/data-ms="([\d.]+)"/g)].map(match => match[1])).toEqual(["400", "20.5"]);
  expect([...html.matchAll(/<rect width="([\d.]+)"/g)].map(match => match[1])).toEqual(["100.0", "25.0", "5.1"]);
});

test("the hero strips name their themes and load captures of one size at once", async () => {
  const html = renderSlices();
  const css = readFileSync(join(import.meta.dir, "assets/style.css"), "utf8");
  expect(html.match(/class="cut"/g)?.length).toBe(slices.length - 1);
  for (const { id } of slices) {
    const look = looks.find(look => look.id === id)!;
    expect(html).toContain(`{{hero ${look.shot} |`);
    expect(html).toContain(`aria-label="${look.name}"`);
    expect(css).toContain(`.slice.${id} `);
    const capture = new Bun.Glob(`${look.shot}.*`).scanSync(join(import.meta.dir, "images")).next().value!;
    const { width, height } = await new Bun.Image(await Bun.file(join(import.meta.dir, "images", capture)).arrayBuffer()).metadata();
    expect([width, height], id).toEqual([2880, 1840]);
  }
});

test("bars show the measured medians", () => {
  const html = benchmarks();
  expect(html).toContain('<tr data-ms="1512.8"><th scope="row">Node + Electron</th>');
  expect(html).toContain("1,512.8 ms");
  expect(html).toContain('width="8.8"');
  expect(html).toContain("11.3 times faster");
  expect(html).toContain("58% less");
  expect(html).toContain("299.5 MB");
  expect(benchmarks(true)).not.toContain("MB");
});

const listing = {
  id: "studio/build-tool",
  name: "Build <tool> {{tour}}",
  description: "Runs checks",
  categories: ["automation"],
  runtime: "ts",
  permissions: ["commands", "auto-approve"],
  media: ["https://hexuai.github.io/hexu-plugins/media/studio/build-tool/a.png", "https://elsewhere.example/b.png"],
  artifact: { kind: "git", remote: "https://github.com/studio/tools", commit: "a".repeat(40), contentSha256: "b".repeat(64) },
};
const index = (...entries: object[]) => ({
  schemaVersion: 1,
  categories: [{ slug: "automation", label: "Automation" }, { slug: "unused", label: "Unused" }],
  plugins: entries,
});

test("every page lets Cloudflare's visitor counter load and report", () => {
  for (const html of [page, features, plugins]) {
    const policy = html.match(/Content-Security-Policy" content="([^"]+)"/)![1];
    expect(policy).toContain("script-src 'self' https://static.cloudflareinsights.com;");
    expect(policy).toMatch(/connect-src 'self'[ ;]/);
  }
});

test("every page has the same navigation in the same order", () => {
  for (const html of [page, features, plugins]) {
    const nav = html.match(/<nav aria-label="Main">([\s\S]*?)<\/nav>/)![1];
    expect([...nav.matchAll(/>([^<]+)<\/a>/g)].map(match => match[1]))
      .toEqual(["Tour", "Features", "Plugins", "Themes", "Docs", "GitHub", "Install"]);
  }
});

test("a plugin card links the deep link, the pinned command and escapes registry text", () => {
  const registry = readRegistry(index(listing));
  expect(registry.categories).toEqual([{ slug: "automation", label: "Automation" }]);
  const html = renderCards(registry);
  expect(html).toContain('href="hexu://plugin/install/studio/build-tool"');
  expect(installCommand(registry.plugins[0])).toBe(`hexu plugin add 'https://github.com/studio/tools#${"a".repeat(40)}' --enable`);
  expect(installCommand({ ...registry.plugins[0], path: "plugins/notes" })).toContain("tools?path=plugins%2Fnotes#");
  expect(html).toContain("Awaiting review");
  expect(html).toContain('<li class="risk" title="High risk">auto-approve</li>');
  expect(html).toContain("<li>commands</li>");
  expect(html).not.toContain("<tool>");
  expect(html).not.toContain("{{");
  expect(html).not.toContain("elsewhere.example");
  expect(html).toContain("plugins/studio/build-tool\">Registry entry");
  expect(renderFilters(registry)).toContain('data-topic="automation"');
  expect(installUrl("a/b")).toBe("hexu://plugin/install/a/b");
  const reviewed = { ...listing, scorecardSummary: { review: { status: "passed" } } };
  expect(renderCards(readRegistry(index(reviewed)))).toContain('<li class="reviewed">Reviewed</li>');
  expect(signature(readRegistry(index(reviewed)))).not.toBe(signature(registry));
});

test("entries that cannot be linked or installed safely are left out", () => {
  const bad = [
    { ...listing, id: "../x" },
    { ...listing, id: "Studio/Tool" },
    { ...listing, artifact: { ...listing.artifact, kind: "npm" } },
    { ...listing, artifact: { ...listing.artifact, remote: "https://github.com/a/b';id;'" } },
    { ...listing, artifact: { ...listing.artifact, commit: "main" } },
    { ...listing, artifact: { ...listing.artifact, pluginPath: "a/../../b" } },
  ];
  expect(readRegistry(index(...bad)).plugins).toEqual([]);
  expect(renderCards(readRegistry(index()))).toContain("lists no plugins");
  expect(() => readRegistry({ plugins: [] })).toThrow("Unknown registry format");
});

test("search and category narrow the directory", () => {
  const data = { categories: "automation accounts", search: "build tool studio/build-tool" };
  expect(matches(data, "", "")).toBe(true);
  expect(matches(data, "accounts", "  BUILD ")).toBe(true);
  expect(matches(data, "interface", "")).toBe(false);
  expect(matches(data, "", "absent")).toBe(false);
});

test("a build that cannot reach the registry uses the snapshot", async () => {
  expect(snapshot().plugins.length).toBeGreaterThan(0);
  for (const get of [async () => new Response("", { status: 503 }), async () => { throw new Error("offline"); }]) {
    expect(await latestRegistry(get)).toEqual(snapshot());
  }
  expect((await latestRegistry(async () => Response.json(index(listing)))).plugins[0].id).toBe("studio/build-tool");
});

test("bundled plugins offer their settings and reserve the CLI command for separate installs", () => {
  const note = "Included with hexu-server.";
  for (const id of ["maci0/alias", "maci0/subscriptions", "maci0/yolo"]) {
    const card = renderCards(readRegistry(index({ ...listing, id })));
    expect(card).toContain(note);
    expect(card).toContain("Settings → Plugins");
    expect(card).not.toContain(installUrl(id));
    expect(card).toContain("For a compatible daemon that needs a separate install");
    expect(card).toContain("hexu plugin add");
  }
  expect(renderCards(readRegistry(index(listing)))).not.toContain(note);
});

test("the plugin page is built with its cards, fingerprints and registry access", async () => {
  const none = (repo: string): Release => ({ repo, tag_name: "", assets: [] });
  await build({ ui: none("hexuai/hexu-ui"), daemon: none("hexuai/hexu-server"), cliReleases: [] }, "#!/bin/sh\n", readRegistry(index(listing)));
  const json = readFileSync(join(import.meta.dir, "dist/releases.json"), "utf8");
  expect(Buffer.byteLength(json)).toBeLessThan(4096);
  expect(JSON.parse(json)).toEqual({
    schema: "hexu.releases@1",
    generatedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    packages: null,
    ui: null,
    cli: null,
    server: null,
  });
  const html = readFileSync(join(import.meta.dir, "dist/plugins/index.html"), "utf8");
  expect(html).toContain('href="hexu://plugin/install/studio/build-tool"');
  expect(html).toMatch(/src="\.\.\/assets\/plugins\.js\?v=\w+"/);
  expect(html).toMatch(/href="\.\.\/assets\/style\.css\?v=\w+"/);
  expect(html).toContain("connect-src 'self' https://hexuai.github.io");
  expect(html).toContain('<a href="../features/">Features</a>');
  expect(readFileSync(join(import.meta.dir, "dist/index.html"), "utf8")).toContain('href="plugins/"');
}, 120_000);

const windowsUi = [releaseWithTag("hexu-ui-v1.1.22", ["hexu-ui-windows-x64.exe"], { repo: "hexuai/hexu-ui" })];

test("the unified desktop release supplies all four downloads and checksums", async () => {
  const files = [
    "hexu-installer-windows-x64.exe",
    "hexu-ui-linux-x64.AppImage",
    "hexu-ui-linux-x64.flatpak",
    "hexu-ui-macos.dmg",
  ];
  const assets = files.flatMap(file => [file, file + ".sha256"]);
  const tag = "hexu-packages-v1.1.22";
  const installerFiles = assets.slice(0, 2);
  const releases = await latestReleases(answer({ "hexu-ui": windowsUi, hexu: [
    releaseWithTag("hexu-packages-v1.1.23", assets, { draft: true }),
    releaseWithTag("hexu-packages-v1.1.24", assets, { prerelease: true }),
    releaseWithTag("hexu-installer-v1.0.7", installerFiles),
    releaseWithTag(tag, [...assets, "SHA256SUMS"]),
  ] }));
  const root = `https://github.com/hexuai/hexu/releases/download/${tag}`;
  const html = downloads(releases);
  for (const asset of assets) expect(html).toContain(`href="${root}/${asset}"`);
  for (const asset of installerFiles) expect(windowsDownload(releases)).toContain(`href="${root}/${asset}"`);
  expect(html).not.toContain("hexu-installer-v1.0.7");
});

test("Windows keeps using the legacy installer until a desktop release carries the executable", async () => {
  const exe = "hexu-installer-windows-x64.exe";
  const legacy = releaseWithTag("hexu-installer-v1.0.7", [exe, exe + ".sha256"]);
  const packages = releaseWithTag("hexu-packages-v1.1.21", [
    "hexu-ui-linux-x64.AppImage", "hexu-ui-linux-x64.flatpak", "hexu-ui-macos.dmg", exe + ".sha256",
  ]);
  const releases = await latestReleases(answer({ "hexu-ui": windowsUi, hexu: [packages, legacy] }));
  for (const html of [windowsDownload(releases), downloads(releases)]) {
    for (const { browser_download_url } of legacy.assets) {
      expect(html).toContain(`href="${browser_download_url}"`);
    }
    expect(html).not.toContain(`hexu-packages-v1.1.21/${exe}`);
  }
});

test("the newest publication carrying the installer wins across tag families", async () => {
  const exe = "hexu-installer-windows-x64.exe";
  const legacy = { ...releaseWithTag("hexu-installer-v1.0.7", [exe]), published_at: "2026-12-30T00:00:00Z" };
  const unified = { ...releaseWithTag("hexu-packages-v1.1.22", [exe]), published_at: "2026-12-31T00:00:00Z" };
  for (const [old, recent] of [[legacy, unified], [unified, legacy]]) {
    const newest = { ...recent, published_at: "2027-01-01T00:00:00Z" };
    const releases = await latestReleases(answer({ "hexu-ui": windowsUi, hexu: [old, newest] }));
    expect(windowsDownload(releases)).toContain(`href="${recent.assets[0].browser_download_url}"`);
  }
});

test("desktop packages fall back per file while raw downloads stay on the UI release", async () => {
  const files = ["hexu-ui-linux-x64.AppImage", "hexu-ui-linux-x64.flatpak", "hexu-ui-macos.dmg"];
  const assets = files.flatMap(file => [file, file + ".sha256"]);
  const ui = releaseWithTag("hexu-ui-v1.2.0", ["hexu-ui-linux-x64", ...assets], { repo: "hexuai/hexu-ui" });
  const preview = releaseWithTag("hexu-packages-v1.3.0", assets, { prerelease: true });
  const stable = releaseWithTag("hexu-packages-v1.2.0", assets);
  const render = async (hexu: Release[]) => downloads(await latestReleases(answer({ "hexu-ui": [ui], hexu })));
  const before = await render([preview]);
  const after = await render([preview, stable]);
  for (const asset of assets) {
    expect(before).toContain(`hexuai/hexu-ui/releases/download/hexu-ui-v1.2.0/${asset}"`);
    expect(after).toContain(`hexuai/hexu/releases/download/hexu-packages-v1.2.0/${asset}"`);
  }
  expect(after).not.toContain("AppImage</a> · 1.2.0 ·");
  const partial = await render([releaseWithTag("hexu-packages-v1.1.9", assets.slice(0, 4))]);
  for (const asset of assets) {
    expect(partial).toContain(`hexuai/hexu-ui/releases/download/hexu-ui-v1.2.0/${asset}"`);
  }
  const newer = await render([releaseWithTag("hexu-packages-v1.2.1", assets.slice(0, 4))]);
  for (const asset of assets.slice(0, 4)) {
    expect(newer).toContain(`hexuai/hexu/releases/download/hexu-packages-v1.2.1/${asset}"`);
  }
  expect(newer).toContain("hexu-ui-v1.2.0/hexu-ui-macos.dmg");
  expect(after).toContain('hexuai/hexu-ui/releases/download/hexu-ui-v1.2.0/hexu-ui-linux-x64"');
});

test("release manifest lists exact files of the newest published stable releases", async () => {
  const date = "2027-01-02T07:45:00Z";
  const metadata = { published_at: date };
  const installers = ["hexu-installer-linux-x64", "hexu-installer-windows-x64.exe", "hexu-ui-macos.dmg"];
  const releases = await latestReleases(answer({
    hexu: [
      releaseWithTag("hexu-packages-v1.1.24", installers, { draft: true }),
      releaseWithTag("hexu-packages-v1.1.23", installers, { prerelease: true }),
      releaseWithTag("hexu-packages-v1.1.22", [...installers, "SHA256SUMS", "hexu-ui-macos.dmg.sha256"], metadata),
    ],
    "hexu-ui": [releaseWithTag("hexu-ui-v1.1.21-2", ["hexu-ui-linux-x64", "hexu-ui-linux-x64-licenses.txt"], metadata)],
    "hexu-cli": [releaseWithTag("hexu-v1.1.19", ["hexu-darwin-arm64"], metadata)],
    "hexu-server": [
      releaseWithTag("hexu-server-v1.0.7", ["hexu-server-linux-x64"], metadata),
      releaseWithTag("hexu-server-v1.0.5", ["hexu-server-darwin-arm64"], metadata),
    ],
  }));
  const entry = (tag: string, version: string, assets: string[]) => ({
    tag, version, publishedAt: date, prerelease: false, assets,
  });
  expect(releaseManifest(releases, date)).toEqual({
    schema: "hexu.releases@1",
    generatedAt: date,
    packages: entry("hexu-packages-v1.1.22", "1.1.22", installers),
    ui: entry("hexu-ui-v1.1.21-2", "1.1.21-2", ["hexu-ui-linux-x64"]),
    cli: entry("hexu-v1.1.19", "1.1.19", ["hexu-darwin-arm64"]),
    server: entry("hexu-server-v1.0.7", "1.0.7", ["hexu-server-linux-x64"]),
  });
});

test("public pages exclude internal diagrams and exports", () => {
  expect(readdirSync(join(import.meta.dir, "public"))).not.toContain("architecture");
  for (const page of ["index.html", "features.html", "plugins.html"]) {
    expect(readFileSync(join(import.meta.dir, page), "utf8")).not.toMatch(/href="[^"]*architecture\//);
  }
});
