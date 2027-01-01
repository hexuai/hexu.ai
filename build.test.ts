import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  addFingerprints,
  addImportFingerprints,
  benchmarks,
  demo,
  downloads,
  fromFolder,
  latestDownloadReleases,
  movedSections,
  race,
  renameNote,
  renderLooks,
  renderPause,
  renderSlices,
  renderTour,
  renderVisualAsk,
  unpublishedNote,
  validateTour,
  windowsDownload,
} from "./build.ts";
import { detectSystem, macChip } from "./assets/install.js";
import { demos, looks, slices, visualAskWidgets } from "./scenes.ts";
import { docUrl } from "./src/guides.ts";
import { installScript } from "./src/install.ts";
import { latestReleases, selectLatestReleases, type Release, type Releases } from "./src/releases.ts";
import { tour } from "./tour.ts";

const page = readFileSync(join(import.meta.dir, "index.html"), "utf8");
const features = readFileSync(join(import.meta.dir, "features.html"), "utf8");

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
  for (const file of readdirSync(dir)) {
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
  const words = (html: string) => html.replace(/TurboPaseo/g, "").replace(/<[^>]+>/g, " ").match(/\bPaseo\b/g)?.length ?? 0;
  // Install: already running it, the backend of hexud. Documentation: moving from it. Footer: the credit.
  expect(words(page)).toBe(4);
  // The backend of hexud, the measured version and the footer.
  expect(words(features)).toBe(3);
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
});

test("old addresses of the home page lead to the features page", () => {
  const moved = movedSections(page, features);
  for (const id of ["features", "manager", "visual-ask", "hive", "microvm", "quick-terminal", "vertical-tabs", "remote", "timeline", "suspend",
    "sortie", "resources", "frame-timing", "hosts", "past-chat", "local-dictation", "organize-tabs", "zen", "parts", "benchmarks"]) {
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
  for (const same of ['href="assets/archivo.woff2"', 'href="features/"', 'href="https://hexu.ai/assets/card.png"', "the assets/ folder"]) {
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

test("the tour has 65 stops on one stage and no recording loads by itself", () => {
  const html = renderTour();
  const steps = tour.flatMap(chapter => chapter.steps);
  expect(steps.length).toBe(65);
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
    expect(text?.replace(/<[^>]+>/g, "")).toContain("newer than 1.1.14-2");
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
  opts: { draft?: boolean; prerelease?: boolean; repo?: string } = {},
): Release => ({
  repo: opts.repo ?? "maci0/hexu",
  tag_name,
  draft: opts.draft,
  prerelease: opts.prerelease,
  assets: names.map((name) => ({
    name,
    size: 5_000_000,
    browser_download_url: `https://github.com/${opts.repo ?? "maci0/hexu"}/releases/download/${tag_name}/${name}`,
  })),
});

const release = (...names: string[]): Release => releaseWithTag("v1.0.0", names);

/** One release that serves all three tracks. */
const bundle = (rel: Release): Releases => ({ daemon: rel, ui: rel, cliReleases: [] });

test("the OS selector defaults to Linux and keeps the shell installer on macOS", () => {
  const html = page.split('id="install"')[1].split("</section>")[0];
  expect(html).toContain('role="radiogroup" aria-label="Operating system"');
  expect(html.match(/name="os" id="\w+"(?: checked)?/g)).toEqual([
    'name="os" id="linux" checked', 'name="os" id="macos"', 'name="os" id="windows"',
  ]);
  expect(html).toContain('class="unix"');
  expect(html).toContain("curl -fsSL https://hexu.ai/install.sh | sh");
  expect(html).toContain("{{windows-download}}");
  expect(html).not.toMatch(/rename it|powershell/i);
  expect(html).toContain("<h3><code>hexu-ui</code></h3>");
  expect(html).toContain("<h3><code>hexu</code></h3>");
  expect(html).toContain("hexu term");
  expect(html).toContain("hexu events");
  expect(html).toContain("<h3>Background service</h3>");
  expect(html).toContain("Its backend is Paseo, compiled with Porffor.");
});

test("platform hints detect desktop systems and leave the default alone when unknown", () => {
  expect(detectSystem({ platform: "Win32" })).toBe("windows");
  expect(detectSystem({ platform: "MacIntel" })).toBe("macos");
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

test("the Windows button and the direct link offer the same file under each name it had", () => {
  for (const [name, old] of [["hexu-ui-windows-x64.exe", "tpui-windows-x64.exe"], ["TurboPaseo.exe", "tpui-windows-x64.exe"], ["tpui-windows-x64.exe", ""]]) {
    const ui = releaseWithTag("tpui-v1.0.0", [old, name, name + ".sha256"].filter(Boolean));
    const html = downloads({ ...bundle(release("hexud-windows-x64.exe", "hexu-windows-x64.exe")), ui });
    expect(windowsDownload(bundle(ui))).toContain(`tpui-v1.0.0/${name}">Download hexu for Windows</a>`);
    expect(html).toContain(`tpui-v1.0.0/${name}">${name}</a>`);
    expect(html).toContain(`tpui-v1.0.0/${name}.sha256`);
    if (old) expect(html).not.toContain(old);
    expect(html).toContain("v1.0.0/hexu-windows-x64.exe");
    expect(html).toContain("v1.0.0/hexud-windows-x64.exe");
  }
  expect(windowsDownload(bundle(release()))).not.toContain(".exe");
});

test("only files of the release get a link", () => {
  const html = downloads(bundle(release("hexu-linux-x64")));
  expect(html).toContain('href="https://github.com/maci0/hexu/releases/download/v1.0.0/hexu-linux-x64"');
  expect(html).not.toContain("v1.0.0/hexu-ui-macos.dmg");
  expect(html).toContain('<li class="missing">Background service<small>Unavailable in v1.0.0</small></li>');
});

test("each track gets its newest published release", () => {
  const list: Release[] = [
    releaseWithTag("hexu-ui-v1.2.2", ["hexu-ui-linux-x64"], { draft: true }),
    releaseWithTag("hexu-ui-v1.2.2-rc1", ["hexu-ui-linux-x64"], { prerelease: true }),
    releaseWithTag("hexu-ui-v1.2.9", ["hexu-ui-linux-x64"]),
    releaseWithTag("hexu-ui-v1.2.10", ["hexu-ui-linux-x64", "hexu-ui-macos.dmg"]),
    releaseWithTag("hexu-v1.0.0", ["hexu-darwin-arm64", "hexu-linux-x64"]),
    releaseWithTag("hexu-v1.0.1", ["hexu-linux-x64"]),
    releaseWithTag("v0.24.0-hexu-1", ["hexud-linux-x64", "hexu-linux-x64", "hexu-darwin-x64", "hexu-ui-linux-x64"]),
  ];
  const found = selectLatestReleases(list)!;
  expect(found.daemon.tag_name).toBe("v0.24.0-hexu-1");
  expect(found.ui.tag_name).toBe("hexu-ui-v1.2.10");
  expect(found.cliReleases.map(rel => rel.tag_name)).toEqual(["hexu-v1.0.1", "hexu-v1.0.0"]);

  // The newest CLI release may lack files for some systems.
  const html = downloads(found);
  expect(html).toContain("hexu-ui-v1.2.10/hexu-ui-macos.dmg");
  expect(html).toContain("hexu-v1.0.1/hexu-linux-x64");
  expect(html).toContain("hexu-v1.0.0/hexu-darwin-arm64");
  expect(html).toContain("v0.24.0-hexu-1/hexu-darwin-x64");
  expect(html).toContain("v0.24.0-hexu-1/hexud-linux-x64");

  // The daemon release serves the app until the app has its own.
  expect(selectLatestReleases(list.slice(-1))?.ui.tag_name).toBe("v0.24.0-hexu-1");
  expect(selectLatestReleases(list.slice(0, 6))).toBeUndefined();
});

test("a renamed release wins over every release from before the rename", () => {
  const before = [
    releaseWithTag("tpui-v1.1.14", ["tpui-linux-x64"]),
    releaseWithTag("tp-v1.0.0", ["tp-linux-x64"]),
    releaseWithTag("v0.23.2-tp-11", ["paseo-tp-linux-x64", "tp-linux-x64", "tpui-linux-x64"]),
  ];
  const old = selectLatestReleases(before)!;
  expect([old.ui.tag_name, old.cliReleases[0].tag_name, old.daemon.tag_name]).toEqual(["tpui-v1.1.14", "tp-v1.0.0", "v0.23.2-tp-11"]);
  const html = downloads(old);
  expect(html).toContain("tpui-v1.1.14/tpui-linux-x64");
  expect(html).toContain("tp-v1.0.0/tp-linux-x64");
  expect(html).toContain("v0.23.2-tp-11/paseo-tp-linux-x64");
  expect(renameNote(old)).toContain("<code>tpui</code>");

  for (const tag of ["v0.23.2-hexu-1", "v0.23.3"]) {
    const found = selectLatestReleases([...before, releaseWithTag(tag, ["hexud-linux-x64", "hexu-linux-x64", "hexu-ui-linux-x64"])])!;
    expect([found.ui.tag_name, found.daemon.tag_name, found.cliReleases.length]).toEqual([tag, tag, 0]);
    expect(renameNote(found)).toBe("");
  }
});

const answer = (answers: Record<string, Release[] | number>) => async (url: string) => {
  const body = answers[url.match(/repos\/maci0\/([\w-]+)\//)![1]] ?? [];
  return typeof body === "number" ? new Response("", { status: body }) : Response.json(body);
};

test("downloads come from maci0/turbopaseo only while maci0/hexu has no release", async () => {
  const old = [releaseWithTag("v0.23.2-tp-11", ["paseo-tp-linux-x64"], { repo: "maci0/turbopaseo" })];
  const renamed = [releaseWithTag("v0.24.0-hexu-1", ["hexud-linux-x64"])];
  for (const hexu of [404, [], [{ ...renamed[0], draft: true }]]) {
    const found = await latestReleases(answer({ hexu, turbopaseo: old }));
    expect(found.daemon).toMatchObject({ repo: "maci0/turbopaseo", tag_name: "v0.23.2-tp-11" });
    expect(downloads(found)).toContain("github.com/maci0/turbopaseo/releases/download/v0.23.2-tp-11/paseo-tp-linux-x64");
  }
  expect((await latestReleases(answer({ hexu: renamed, turbopaseo: old }))).daemon.repo).toBe("maci0/hexu");
  await expect(latestReleases(answer({ hexu: 403, turbopaseo: old }))).rejects.toThrow("403");
});

test("the page says which parts are not published yet instead of linking to them", async () => {
  const ui = [releaseWithTag("hexu-ui-v1.2.0", ["hexu-ui-linux-x64", "hexu-ui-windows-x64.exe"], { repo: "maci0/hexu-ui" })];
  const cli = [releaseWithTag("hexu-v1.1.7", ["hexu-linux-x64", "hexu-installer-windows-x64.exe"], { repo: "maci0/hexu-cli" })];
  const daemon = [releaseWithTag("hexu-server-v1.0.0", ["hexu-server-linux-x64"], { repo: "maci0/hexu-server" })];

  const none = await latestDownloadReleases(answer({ "hexu-cli": cli }));
  expect(unpublishedNote(none)).toContain("The desktop app and the background service are not published yet.");
  expect(unpublishedNote(none)).toContain('href="#source"');
  expect(windowsDownload(none)).toBe("");
  expect(renameNote(none)).toBe("");
  expect(downloads(none)).toContain('<li class="missing">Desktop app<small>Not published yet</small></li>');
  expect(downloads(none)).toContain("hexu-v1.1.7/hexu-linux-x64");
  expect(downloads(none)).not.toMatch(/releases\/download\/[^"]*(hexu-ui|hexu-server)-/);

  const app = await latestDownloadReleases(answer({ "hexu-cli": cli, "hexu-ui": ui }));
  expect(unpublishedNote(app)).toContain("The background service is not published yet.");
  expect(unpublishedNote(app)).toContain("the installers add the app and the CLI");
  expect(unpublishedNote(app)).toContain('href="#connect"');
  expect(windowsDownload(app)).toContain("hexu-installer-windows-x64.exe");
  expect(downloads(app)).toContain("hexu-ui-v1.2.0/hexu-ui-linux-x64");

  expect(unpublishedNote(await latestReleases(answer({ "hexu-cli": cli, "hexu-ui": ui, "hexu-server": daemon })))).toBe("");
  for (const id of ["source", "connect"]) expect(page).toContain(`id="${id}"`);
});

test("each part comes from its own repository as soon as that has files for it", async () => {
  const own = {
    "hexu-ui": [releaseWithTag("hexu-ui-v1.2.0", ["hexu-ui-linux-x64", "hexu-ui-windows-x64.exe"], { repo: "maci0/hexu-ui" })],
    "hexu-cli": [releaseWithTag("hexu-v1.2.0", ["hexu-linux-x64", "hexu-installer-windows-x64.exe", "hexu-installer-windows-x64.exe.sha256"], { repo: "maci0/hexu-cli" })],
    "hexu-server": [releaseWithTag("hexu-server-v1.0.0", ["hexu-server-linux-x64"], { repo: "maci0/hexu-server" }), releaseWithTag("v0.24.0-hexu-1", ["hexu-server-linux-x64"], { repo: "maci0/hexu-server" })],
  };
  const shared = [
    releaseWithTag("tpui-v1.1.14", ["tpui-linux-x64", "tpui-windows-x64.exe"]),
    releaseWithTag("hexu-v1.1.7-1", ["hexu-linux-x64", "hexu-darwin-arm64"]),
    releaseWithTag("tp-v1.1.7", ["tp-linux-x64", "tp-darwin-x64"]),
    releaseWithTag("v0.23.2-tp-11", ["paseo-tp-linux-x64"]),
  ];
  const tags = ({ ui, cliReleases, daemon }: Releases) => [ui.tag_name, cliReleases[0].tag_name, daemon.tag_name];

  const all = await latestReleases(answer({ ...own, hexu: shared }));
  expect(tags(all)).toEqual(["hexu-ui-v1.2.0", "hexu-v1.2.0", "hexu-server-v1.0.0"]);
  const html = downloads(all);
  expect(html).toContain("maci0/hexu-ui/releases/download/hexu-ui-v1.2.0/hexu-ui-linux-x64");
  expect(html).toContain("maci0/hexu-cli/releases/download/hexu-v1.2.0/hexu-installer-windows-x64.exe");
  expect(html).toContain("maci0/hexu-server/releases/download/hexu-server-v1.0.0/hexu-server-linux-x64");
  // Until the new CLI release has its macOS files, the last renamed one serves them. Files from before the rename do not.
  expect(html).toContain("maci0/hexu/releases/download/hexu-v1.1.7-1/hexu-darwin-arm64");
  expect(html).not.toContain("tp-v1.1.7");
  expect(html).toContain('<li class="missing">CLI · Intel<small>Unavailable in hexu-v1.2.0</small></li>');
  expect(windowsDownload(all)).toContain("hexu-installer-windows-x64.exe");
  expect(windowsDownload(all)).toContain("It installs the app");
  expect(renameNote(all)).toBe("");

  // Each repository can publish at its own time.
  expect(tags(await latestReleases(answer({ ...own, "hexu-ui": [], hexu: shared })))).toEqual(["tpui-v1.1.14", "hexu-v1.2.0", "hexu-server-v1.0.0"]);
  const before = await latestReleases(answer({ hexu: shared }));
  expect(tags(before)).toEqual(["tpui-v1.1.14", "hexu-v1.1.7-1", "v0.23.2-tp-11"]);
  expect(downloads(before)).not.toContain("Installer");
  expect(windowsDownload(before)).toContain("Install hexu</strong> under Settings");
  // The old repositories are not needed once every part has its own release.
  expect(tags(await latestReleases(answer(own)))).toEqual(tags(all));
  await expect(latestReleases(answer({ ...own, "hexu-server": 500, hexu: shared }))).rejects.toThrow("500 for the releases of maci0/hexu-server");
});

test("both Windows links prefer the newest published umbrella installer and fall back to the CLI", async () => {
  const exe = "hexu-installer-windows-x64.exe";
  const files = [exe, exe + ".sha256"];
  const own = {
    "hexu-ui": [releaseWithTag("hexu-ui-v1.2.0", ["hexu-ui-windows-x64.exe"], { repo: "maci0/hexu-ui" })],
    "hexu-server": [releaseWithTag("hexu-server-v1.0.0", ["hexu-server-linux-x64"], { repo: "maci0/hexu-server" })],
    "hexu-cli": [
      releaseWithTag("hexu-v1.2.1", ["hexu-windows-x64.exe"], { repo: "maci0/hexu-cli" }),
      releaseWithTag("hexu-v1.2.0", ["hexu-windows-x64.exe", ...files], { repo: "maci0/hexu-cli" }),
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
    [404, `https://github.com/maci0/hexu-cli/releases/download/hexu-v1.2.0/${exe}`],
    [ignored, `https://github.com/maci0/hexu-cli/releases/download/hexu-v1.2.0/${exe}`],
    [[...ignored, ...published], `https://github.com/maci0/hexu/releases/download/hexu-installer-v1.0.10/${exe}`],
  ] as const) {
    const releases = await latestDownloadReleases(answer({ ...own, hexu: typeof hexu === "number" ? hexu : [...hexu] }));
    expect(windowsDownload(releases)).toContain(`href="${url}"`);
    expect(downloads(releases)).toContain(`href="${url}"`);
    expect(downloads(releases)).toContain(`href="${url}.sha256"`);
    expect(downloads(releases)).toContain("maci0/hexu-cli/releases/download/hexu-v1.2.1/hexu-windows-x64.exe");
  }
});

test("the page still builds after the daemon files were removed from every release", () => {
  const list = [
    releaseWithTag("tpui-v1.1.14", ["tpui-linux-x64", "tpui-windows-x64.exe"]),
    releaseWithTag("tp-v1.1.7", ["tp-linux-x64"]),
    releaseWithTag("v0.23.2-tp-11", ["tp-linux-x64", "tpui-linux-x64"]),
  ];
  const found = selectLatestReleases(list)!;
  expect(windowsDownload(found)).toContain("tpui-v1.1.14/tpui-windows-x64.exe");
  const html = downloads(found);
  expect(html).toContain("tp-v1.1.7/tp-linux-x64");
  expect(html).toContain('<li class="missing">Background service<small>Unavailable in v0.23.2-tp-11</small></li>');
  expect(html).not.toContain("paseo-tp-");

  // An older release that still has the daemon wins over a newer one without it.
  const older = releaseWithTag("v0.23.2-tp-10", ["paseo-tp-linux-x64"]);
  expect(selectLatestReleases([...list, older])?.daemon.tag_name).toBe("v0.23.2-tp-10");
});

test("only a shell script from the CLI repository is served as install.sh", async () => {
  const script = "#!/bin/sh\nset -eu\n";
  let asked = "";
  expect(await installScript(async (url) => { asked = url; return new Response(script); })).toBe(script);
  expect(asked).toBe("https://raw.githubusercontent.com/maci0/hexu-cli/main/install.sh");
  await expect(installScript(async () => new Response("", { status: 404 }))).rejects.toThrow("404");
  await expect(installScript(async () => new Response("<!doctype html>"))).rejects.toThrow("not a shell script");
  expect(page + features).not.toContain("raw.githubusercontent.com");
});

test("an address outside the repository is refused", () => {
  const bad = release("hexu-linux-x64");
  bad.assets[0].browser_download_url = "https://example.com/hexu-linux-x64";
  expect(() => downloads(bundle(bad))).toThrow("Unexpected address");
});

test("a guide or heading that is not listed fails", () => {
  expect(docUrl("README.md#quickstart")).toBe("https://github.com/maci0/hexu/blob/main/README.md#quickstart");
  expect(docUrl("docs/README.md")).toEndWith("/blob/main/docs/README.md");
  for (const [, target] of (page + features).matchAll(/"doc:([^"]+)"/g)) expect(docUrl(target)).toStartWith("https://github.com/maci0/hexu/");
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
  // Only the notes about the recordings and the older files may name the old brand.
  const sources = ["index.html", "features.html", "scenes.ts", "tour.ts", "src/guides.ts", "public/architecture/index.html"].map(name => readFileSync(join(import.meta.dir, name), "utf8"));
  const text = sources.join("\n").replaceAll("predate the rename from TurboPaseo", "");
  expect(text).not.toMatch(/turbopaseo|tpui|paseo-tp|\btp\b/i);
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
