// Builds https://hexu.ai into dist: `bun build.ts`, then `bun build.ts serve` to look at it.
//
// The build checks guide links, pictures and recordings, links downloads from GitHub releases, copies the install script
// and renders the plugin directory.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { BLINK, FIRST_FRAME, MEASURED, METRICS, STACKS } from "./src/benchmarks.ts";
import { docUrl } from "./src/guides.ts";
import { installScript } from "./src/install.ts";
import { latestRegistry, snapshot, type Registry } from "./src/plugins.ts";
import { renderCards, renderFilters, signature } from "./assets/plugins.js";
import { desktopPackage, isPublished, latestReleases, newestFirst, releaseManifest, PART_REPOS, unpublished, versionOf, WINDOWS_INSTALLER, type Release, type Releases } from "./src/releases.ts";
import { demos, looks, pauses, slices, vibe, visualAskWidgets, type Demo, type Pause } from "./scenes.ts";
import { tour, type Chapter } from "./tour.ts";

const DOMAIN = "hexu.ai";
const ROOT = import.meta.dir;
const OUT = join(ROOT, "dist");

const escapeHtml = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);

function findPicture(name: string): string | undefined {
  return ["webp", "png"].map((ext) => join(ROOT, "images", `${name}.${ext}`)).find((file) => existsSync(file));
}

// Multiple sections may request the same picture concurrently.
const pictures = new Map<string, ReturnType<typeof writePicture>>();
function picture(name: string) {
  if (!pictures.has(name)) pictures.set(name, writePicture(name));
  return pictures.get(name)!;
}

/** Writes the picture in full and smaller widths and returns what an `<img>` needs to choose one. */
async function writePicture(name: string, posterOnly = false): Promise<{ full: string; srcset: string; width: number; height: number }> {
  const file = findPicture(name);
  if (!file) throw new Error(`images/ has no ${name}`);
  const data = await Bun.file(file).arrayBuffer();
  const { width, height } = await new Bun.Image(data).metadata();
  const sizes = posterOnly ? [width] : [640, 1000, 1800, width].filter((size, i, all) => size <= width && all.indexOf(size) === i);
  for (const size of sizes) {
    const output = join(OUT, `images/${name}-${size}.webp`);
    if (size === width && file.endsWith(".webp")) await Bun.write(output, data);
    else if (size === width) await Bun.write(output, await new Bun.Image(data).webp({ lossless: true }).bytes());
    else await Bun.write(output, await new Bun.Image(data).resize(size).webp({ quality: 94 }).bytes());
  }
  const url = (size: number) => `images/${name}-${size}.webp`;
  return { full: url(width), srcset: sizes.map((size) => `${url(size)} ${size}w`).join(", "), width, height };
}

/** Use `shot` for a full-size link, `frame` beneath interactive controls or `hero` for the first screen. */
async function shot(name: string, alt: string, sizes: string, link = true, eager = false): Promise<string> {
  const { full, srcset, width, height } = await picture(name);
  const image = `<img src="${full}" srcset="${srcset}" sizes="${sizes}" width="${width}" height="${height}" alt="${escapeHtml(alt)}"${eager ? "" : ' loading="lazy"'} decoding="async">`;
  return link ? `<a class="shot" href="${full}">${image}</a>` : image;
}

function checkDemo(name: string): asserts name is Demo {
  if (!Object.hasOwn(demos, name)) throw new Error(`Unknown demo: ${name}`);
  for (const ext of ["webm", "webp"]) {
    const path = `demos/${name}.${ext}`;
    if (!existsSync(join(import.meta.dir, path))) throw new Error(`Missing demo asset: ${path}`);
  }
}

const fullscreenIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z"/></svg>`;

export function demo(name: string, inTour = false) {
  checkDemo(name);
  const path = `demos/${name}`;
  const label = escapeHtml(demos[name]);
  const video = `<video width="2304" height="1504" muted playsinline loop loading="lazy" preload="none" poster="${path}.webp" data-src="${path}.webm" aria-label="${label}"></video>`;
  if (inTour) return video;
  return `<div class="demo">${video}
    <div class="controls">
      <button type="button" aria-label="Play demo" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4v16l14-8z"/><path d="M5 4h5v16H5zm9 0h5v16h-5z"/></svg></button>
      <input type="range" min="0" max="1" step="any" value="0" aria-label="Seek. ${label}" disabled hidden>
      <a href="${path}.webm" aria-label="Open video. ${label}" title="Open full-size video">${fullscreenIcon}</a>
    </div>
  </div>`;
}

/** The measured medians as bar charts. */
export function benchmarks(startupOnly = false): string {
  return METRICS
    .filter(({ startup }) => startup || !startupOnly)
    .map(({ title, unit, values }) => {
      const rows = values.map((n, i) => {
        const width = ((100 * n) / Math.max(...values)).toFixed(1);
        const time = unit === "ms" ? ` data-ms="${n}"` : "";
        const value = n.toLocaleString("en-US", { minimumFractionDigits: 1 });
        return `<tr${time}><th scope="row">${STACKS[i]}</th><td><svg class="bar" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><rect width="${width}" height="1"/></svg></td><td class="value">${value} ${unit}</td></tr>`;
      });
      const [before, , after] = values;
      const gain = unit === "ms" ? `${(before / after).toFixed(1)} times faster` : `${Math.round(100 - (100 * after) / before)}% less`;
      return `<table class="bars"><caption>${title} <span>${gain}</span></caption><tbody>${rows.join("")}</tbody></table>`;
    })
    .join("\n");
}

/** An eye blink and the start of hexu as bars that grow at the same speed. */
export function race(start: number): string {
  const [shortest, longest] = BLINK;
  const row = (kind: string, ms: number, label: string, bars: number[], value: string) => `<tr class="${kind}" data-ms="${ms}"><th scope="row">${label}</th><td><svg class="bar" viewBox="0 0 100 1" preserveAspectRatio="none" aria-hidden="true"><g>${
    bars.map((bar) => `<rect width="${((100 * bar) / Math.max(longest, start)).toFixed(1)}" height="1"/>`).join("")}</g></svg></td><td class="value">${value} ms</td></tr>`;
  return `<table class="bars race"><tbody>${row("blink", longest, "Eye blink", [longest, shortest], BLINK.join("–"))}${row("hexu", start, "hexu", [start], String(start))}</tbody></table>`;
}

/** A table that shows what a paused agent keeps. */
export function renderPause(kind: Pause): string {
  const { caption, pause, resume, rows } = pauses[kind];
  const icon = (shape: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${shape}</svg>`;
  const drive = icon('<path d="M3 13h18v6H3zM3 13l4-8h10l4 8M7 16h.01"/>');
  const [stop, go] = kind === "disk" ? [drive, drive]
    : ['<path d="M10 9v6M14 9v6"/>', '<path d="m10 8 6 4-6 4z"/>'].map((mark) => icon(`<circle cx="12" cy="12" r="9"/>${mark}`));
  const cell = (state: string) => state === "-" ? "<td></td>"
    : `<td class="${state.startsWith("-") ? "ended" : state.startsWith("~") ? "waiting" : "on"}">${escapeHtml(state.replace(/^[-~]/, ""))}</td>`;
  return `<table class="waits"><caption>${escapeHtml(caption)}</caption>
      <thead><tr><td></td><th scope="col">Before</th><th scope="col">${stop}${escapeHtml(pause)}</th><th scope="col">${go}${escapeHtml(resume)}</th></tr></thead>
      <tbody>${rows.map(([name, ...states]) => `<tr><th scope="row">${escapeHtml(name)}</th>${states.map(cell).join("")}</tr>`).join("")}</tbody></table>`;
}

export function validateTour(chapters: Chapter[]) {
  if (!chapters.length) throw new Error("Empty tour");
  const chapterSlugs = new Set<string>();
  const stopSlugs = new Set<string>();
  const validateSlug = (slugs: Set<string>, slug: string) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slugs.has(slug)) {
      throw new Error(`Invalid or duplicate tour slug: ${slug}`);
    }
    slugs.add(slug);
  };
  for (const chapter of chapters) {
    validateSlug(chapterSlugs, chapter.slug);
    if (!chapter.steps.length) throw new Error(`Empty chapter: ${chapter.label}`);
    docUrl(chapter.guide);
    for (const step of chapter.steps) {
      validateSlug(stopSlugs, step.slug);
      if (!Number.isFinite(step.seconds) || step.seconds <= 0) throw new Error(`Invalid timing: ${step.label}`);
      if ("demo" in step) checkDemo(step.demo);
      if ("shot" in step && !findPicture(step.shot)) throw new Error(`Missing screenshot: ${step.shot}`);
    }
  }
}

function renderGallery() {
  return tour.flatMap(chapter => chapter.steps.flatMap(step => {
    if (!("shot" in step) || !step.gallery) return [];
    return [`<figure>{{shot ${step.shot} | ${step.alt} | (min-width: 704px) 590px, 94vw}}
      <figcaption><h3>${escapeHtml(step.label)}</h3></figcaption></figure>`];
  })).join("");
}

export function renderTour(): string {
  validateTour(tour);
  const total = tour.reduce((sum, { steps }) => sum + steps.length, 0);
  const chapters = tour.map(({ label, slug }) => `<button type="button" data-slug="${escapeHtml(slug)}">${escapeHtml(label)}</button>`);
  const stories = tour.map(({ title, summary, guide, steps }) => {
    const buttons = steps.map(step => {
      const theme = step.theme ? ` data-theme="${escapeHtml(step.theme)}"` : "";
      const clip = "demo" in step ? " data-demo" : "";
      const mode = "vibe" in step ? ` data-mode="${step.vibe}"` : "";
      return `<div class="step"><button type="button" data-seconds="${step.seconds}" data-slug="${escapeHtml(step.slug)}"${theme}${mode}${clip}>${escapeHtml(step.label)}</button>
        <button type="button" class="copy-stop" aria-label="Copy link to current tour stop" title="Copy link"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a4 4 0 0 0 5.7 0l4-4a4 4 0 0 0-5.7-5.7l-2 2M14 11a4 4 0 0 0-5.7 0l-4 4a4 4 0 0 0 5.7 5.7l2-2"/></svg><span></span></button></div>`;
    });
    return `<article class="chapter"><h3>${escapeHtml(title)}</h3><p>${escapeHtml(summary)}</p>
      <div class="steps">${buttons.join("")}</div>
      <a href="${docUrl(guide)}">Read the guide</a></article>`;
  });
  const views = tour.flatMap(({ steps }) => steps).flatMap((step, index) => {
    if ("vibe" in step) return [];
    let content: string;
    if ("shot" in step) content = `{{shot ${step.shot} | ${step.alt} | (min-width: 1200px) 800px, (min-width: 860px) 60vw, 94vw}}`;
    else if ("demo" in step) content = demo(step.demo, true);
    else if ("visualAsk" in step) content = renderVisualAsk(true);
    else if ("pause" in step) content = `<div class="numbers">${renderPause(step.pause)}</div>`;
    else content = `<div class="numbers">${benchmarks(true)}
        <p>Linux VM medians. Shorter is better. <a href="features/#benchmarks">Test setup</a></p>
        <p>In a separate <a href="doc:performance-hexu-ui.md#1-whole-frame-latency-retained-gpu-panels-paners">Linux frame test</a>, median UI CPU time was under 1 ms at load 9 to 13.</p></div>`;
    const flag = step.theme ? `<code>hexu-ui --theme ${escapeHtml(step.theme)}</code>` : "";
    const kind = "shot" in step || "demo" in step ? "capture" : "visualAsk" in step ? "visual-ask" : "chart";
    return [`<div class="view" data-scene="${kind}"${step.theme ? ` data-look="${escapeHtml(step.theme)}"` : ""} data-view="${index}" hidden>${content}${flag}</div>`];
  });
  return `<p class="count"><span>Stop <b>1</b> of ${total}</span> <span class="clock"></span></p>
    <div class="chapters" role="group" aria-label="Chapters">${chapters.join("")}</div>
    <div class="player"><div class="stories">${stories.join("")}</div><div class="stage">${views.join("")}${vibe}</div></div>`;
}

const WINDOWS_APP = "hexu-ui-windows-x64.exe";
function windowsInstallerRelease({ installerRelease, cliReleases }: Releases): Release | undefined {
  return installerRelease ?? cliReleases.find((release) =>
    release.repo === PART_REPOS.cli && release.assets.some(({ name }) => name === WINDOWS_INSTALLER)
  );
}

const DOWNLOADS = [
  {
    system: "linux",
    title: "Linux x64",
    files: [
      ["hexu-ui-linux-x64", "Desktop app"],
      ["hexu-ui-linux-x64.AppImage", "Desktop app as AppImage"],
      ["hexu-ui-linux-x64.flatpak", "Desktop app as Flatpak"],
      ["hexu-linux-x64", "CLI"],
      ["hexu-server-linux-x64", "Background service"],
    ],
    note: "Requires glibc 2.28 or newer, Vulkan or OpenGL, and Wayland or X11.",
  },
  {
    system: "macos",
    title: "macOS",
    files: [
      ["hexu-ui-macos.dmg", "Desktop app for Apple silicon and Intel"],
      ["hexu-darwin-arm64", "CLI · Apple silicon"],
      ["hexu-darwin-x64", "CLI · Intel"],
      ["hexu-server-darwin-arm64", "Background service · Apple silicon", "macOS on Apple silicon"],
      ["hexu-server-darwin-x64", "Background service · Intel", "macOS on Intel"],
    ],
    note: "Requires macOS 13 or newer. The app is not notarized. If the first launch fails, allow it in System Settings > Privacy & Security.",
  },
  {
    system: "windows",
    title: "Windows x64",
    files: [
      [WINDOWS_INSTALLER, "Windows installer"],
      ["hexu-ui-windows-x64.exe", "Desktop app"],
      ["hexu-windows-x64.exe", "CLI"],
      ["hexu-server-windows-x64.exe", "Background service"],
    ],
    note: "",
  },
];

function downloadAsset(release: Release, ...names: string[]) {
  for (const name of names) {
    const asset = release.assets.find((a) => a.name === name);
    if (!asset) continue;
    if (!asset.browser_download_url.startsWith(`https://github.com/${release.repo}/releases/download/`)) {
      throw new Error(`Unexpected address of ${name}`);
    }
    return { name, url: escapeHtml(asset.browser_download_url), size: (asset.size / 1e6).toFixed(1) };
  }
}

/** The newest of the releases that has the file, or else the newest one. */
function releaseWith(file: string, releases: Release[]): Release {
  return releases.find((release) => release.assets.some(({ name }) => name === file)) ?? releases[0]!;
}

function releaseLinks(release: Release, label?: string) {
  if (!isPublished(release)) return `<small>Not published yet · <a href="https://github.com/${release.repo}">Source</a></small>`;
  const tag = escapeHtml(release.tag_name);
  const sums = downloadAsset(release, "SHA256SUMS")?.url;
  const title = label ? escapeHtml(versionOf(release)) : tag;
  const name = label ? ` aria-label="${escapeHtml(label)} background service ${title}"` : "";
  return `<small>${label ? `${escapeHtml(label)} · ` : ""}<a href="https://github.com/${release.repo}/releases/tag/${tag}"${name}>${title}</a>${sums ? ` · <a href="${sums}">SHA256SUMS</a>` : ""}</small>`;
}

function windowsButton(release: Release, asset: NonNullable<ReturnType<typeof downloadAsset>>) {
  const sum = downloadAsset(release, asset.name + ".sha256");
  const checksum = sum ? `<p><a href="${sum.url}">Download the SHA-256 checksum</a> and follow <a href="${docUrl("getting-started.md#windows-x64")}">Windows setup</a> to verify the file.</p>` : "";
  return `<a class="button" href="${asset.url}">Download hexu for Windows</a>${checksum}`;
}

/** The Windows download button and setup instructions for the available file. */
export function windowsDownload(releases: Releases): string {
  const { ui } = releases;
  // Setup resolves the app independently from the installer download.
  if (!isPublished(ui)) return "";
  const source = windowsInstallerRelease(releases);
  const installer = source && downloadAsset(source, WINDOWS_INSTALLER);
  if (source && installer) {
    return `${windowsButton(source, installer)}
            <p>Double-click the downloaded file. It installs the app and CLI, adds hexu to the Start menu and checks for the background service.</p>`;
  }
  const appRelease = releaseWith(WINDOWS_APP, [ui, ...releases.earlier ?? []]);
  const app = downloadAsset(appRelease, WINDOWS_APP);
  return app ? `${windowsButton(appRelease, app)}
            <p>Double-click the downloaded file to run hexu. <strong>Install hexu</strong> under Settings → Updates adds it to the Start menu. Keep the file in a writable folder for updates.</p>`
    : `<a href="https://github.com/${PART_REPOS.ui}/releases">Check releases for the Windows app</a>`;
}

/** Show the service releases that actually supply files for the selected platform. */
export function daemonReleaseLinks({ daemon, earlier = [] }: Releases): string {
  const releases = [daemon, ...earlier.filter(release => release.repo === daemon.repo)];
  return DOWNLOADS.map(({ system, files }) => {
    const entries = files.filter(([file]) => file.startsWith("hexu-server-")).map(([file, label]) => ({
      source: releases.find(release => release.assets.some(asset => asset.name === file)),
      chip: label.split(" · ")[1] ?? label,
    }));
    const first = entries[0]?.source;
    const split = entries.some(({ source }) => source !== first);
    const links = split
      ? entries.map(({ source, chip }) => source
        ? releaseLinks(source, chip)
        : `<small>${escapeHtml(chip)} · No service download</small>`).join("")
      : first ? releaseLinks(first) : "<small>No service download for this platform</small>";
    return `<div class="service-releases ${system}">${links}</div>`;
  }).join("");
}

/** Link each file to its own release and list missing files without a link. */
export function downloads(releases: Releases): string {
  const { daemon, ui, earlier = [], cliReleases } = releases;
  const installer = windowsInstallerRelease(releases);
  const columns = DOWNLOADS.map(({ system, title, files, note }) => {
    const items = files.map(([file, label]) => {
      const isInstaller = file === WINDOWS_INSTALLER;
      if (isInstaller && !installer) return "";
      const newest = isInstaller && installer ? installer
        : file.startsWith("hexu-ui-") ? ui
        : file.startsWith("hexu-server-") ? daemon
        : cliReleases[0] ?? unpublished(PART_REPOS.cli);
      const previous = newest === ui || newest === daemon ? earlier : cliReleases;
      const candidates = [newest, ...previous.filter(release => release.repo === newest.repo)];
      const source = releaseWith(file, desktopPackage.test(file)
        ? [...releases.packages ?? [], ...candidates].sort(newestFirst)
        : candidates);
      const asset = downloadAsset(source, file);
      if (!asset) return `<li class="missing">${label}<small>${isPublished(source) ? `Unavailable in ${escapeHtml(source.tag_name)}` : "Not published yet"}</small></li>`;
      const sum = downloadAsset(source, asset.name + ".sha256")?.url;
      const chip = file.split("-darwin-")[1];
      const checksum = sum ? ` · <a class="checksum" href="${sum}" aria-label="SHA-256 for ${asset.name}">SHA-256</a>` : "";
      const showVersion = file.startsWith("hexu-server-") || versionOf(source) !== versionOf(newest);
      const version = showVersion ? ` · ${escapeHtml(versionOf(source))}` : "";
      return `<li${chip ? ` data-chip="${chip}"` : ""}>
        <strong>${label}</strong><small><a href="${asset.url}">${asset.name}</a>${version} · ${asset.size} MB${checksum}</small>
      </li>`;
    });
    return `<div class="files ${system}"><h3 class="files-platform">${title}</h3><ul>${items.join("")}</ul>${note ? `<p>${escapeHtml(note)}</p>` : ""}</div>`;
  });
  return columns.join("");
}

const ids = (html: string) => [...html.matchAll(/ id="([\w-]+)"/g)].map((match) => match[1]);

/** The sections that the home page no longer has. assets/moved.js forwards their old addresses. */
export function movedSections(home: string, features: string): string[] {
  const stay = new Set(ids(home));
  return ids(features).filter((id) => !stay.has(id) && !id.endsWith("-title"));
}

/** Points the files of a page in a folder of its own to the root of the site. */
export function fromFolder(html: string): string {
  return html.replace(/\b(href|src|srcset|poster|data-src)="([^"]*)"/g, (_, name: string, value: string) =>
    `${name}="${value.replace(/(^|, )(?=(?:assets|images|demos)\/|favicon\.ico|apple-touch-icon\.png)/g, "$1../")}"`);
}

/**
 * Adds each file's fingerprint to its address. Browsers keep files for hours, so a page would otherwise show old ones after an update.
 */
export function addFingerprints(html: string, fingerprint: (path: string) => string): string {
  return html.replace(/\b(href|src|srcset|poster|data-src|content)="([^"]*)"/g, (_, name, value: string) =>
    `${name}="${value.replace(/(?<=^|, )(https:\/\/hexu\.ai\/)?((?:assets|images|demos)\/[^\s,?#]+|favicon\.ico|apple-touch-icon\.png)/g,
      (_, origin, path) => `${origin ?? ""}${path}?v=${fingerprint(path)}`)}"`);
}

/** Does the same for the scripts that a script imports from its own folder. */
export function addImportFingerprints(script: string, fingerprint: (path: string) => string): string {
  return script.replace(/(?<=^import .* from "\.\/)[\w-]+\.js(?=";$)/gm, (file) => `${file}?v=${fingerprint(`assets/${file}`)}`);
}

/** Describes missing downloads without assuming what is already installed. */
export function unpublishedNote({ daemon, ui, earlier = [], packages = [] }: Releases): string {
  const available = new Set([daemon, ...earlier].flatMap(({ assets }) => assets.map(({ name }) => name)));
  const without = DOWNLOADS.flatMap(({ title, files }) => {
    const services = files.filter(([file]) => file.startsWith("hexu-server-"));
    const missing = services.filter(([file]) => !available.has(file));
    return missing.length === services.length ? [title] : missing.map(([, , platform]) => platform ?? title);
  });
  const service = `background service${isPublished(daemon) ? ` for ${without.join(" and ")}` : ""}`;
  const hasApp = isPublished(ui) || packages.some(isPublished);
  const missing = [hasApp ? "" : "desktop app", without.length ? service : ""].filter(Boolean);
  if (!missing.length) return "";
  const next = hasApp ? 'You can <a href="#connect">connect the desktop app to a daemon you already have</a>.'
    : 'You can <a href="#source">build the desktop app from source</a>.';
  return `<p class="notice"><strong>The ${missing.join(" and the ")} ${missing.length > 1 ? "are" : "is"} not published yet.</strong> ${next}</p>`;
}

/** The hero: the same window in several themes, each cut to its own strip. The first picture names the window. */
export function renderSlices(): string {
  const strips = slices.map(({ id, short }, i) => {
    const look = looks.find((look) => look.id === id);
    if (!look) throw new Error(`Unknown theme: ${id}`);
    const alt = i ? " " : "The same checkout conversation and its diff in three hexu themes";
    return `<div class="slice ${id}">{{hero ${look.shot} |${alt}| (min-width: 62rem) 60vw, 150vw}}
      <div class="bar-of-system"><button type="button" aria-label="${look.name}" aria-pressed="false" disabled><span>${look.name}</span><span>${short}</span></button></div></div>`;
  });
  const cuts = slices.slice(1).map(({ id }, i) => {
    const [left, right] = [slices[i].id, id].map((id) => looks.find((look) => look.id === id)?.name);
    return `<div class="cut" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Divider between ${left} and ${right}" data-needs-script hidden></div>`;
  });
  return [...strips, ...cuts].join("\n    ");
}

/** Renders the interactive Visual Ask 7-widget showcase with Liquid Glass, Dark, and Light theme previews. */
export function renderVisualAsk(compact = false): string {
  const widgetPreview = (id: string): string => {
    switch (id) {
      case "annotator":
        return `<svg class="va-svg" viewBox="0 0 240 132" role="img" aria-label="Screenshot annotator with bounding box, arrow, and numbered pin">
          <rect x="8" y="8" width="224" height="116" rx="8" class="va-surface"/>
          <rect x="18" y="20" width="96" height="12" rx="4" class="va-muted-bar"/>
          <rect x="18" y="42" width="106" height="66" rx="6" class="va-card-bar"/>
          <rect x="134" y="24" width="84" height="36" rx="6" class="va-accent-box"/>
          <path d="M98 76 C116 62, 126 52, 146 44" class="va-stroke-coral"/>
          <circle cx="176" cy="42" r="11" class="va-pin"/>
          <text x="176" y="46" text-anchor="middle" class="va-pin-text">1</text>
        </svg>`;
      case "nudger":
        return `<div class="va-mini-nudger" data-va-nudger>
          <div class="va-nudger-stage"><div class="va-nudger-card" data-va-card><strong>Order card</strong><span>18px pad · 12px r</span></div></div>
          <label class="va-slider-row"><span>Padding</span><input type="range" min="8" max="28" value="18" data-va-pad aria-label="Preview card padding"></label>
        </div>`;
      case "tradeoff":
        return `<div class="va-mini-pad" data-va-tradeoff>
          <svg class="va-svg va-pad-svg" viewBox="0 0 180 120" role="group" aria-label="2D tradeoff grid with draggable crosshair puck">
            <rect x="10" y="10" width="160" height="100" rx="8" class="va-surface"/>
            <line x1="90" y1="10" x2="90" y2="110" class="va-grid-line"/>
            <line x1="10" y1="60" x2="170" y2="60" class="va-grid-line"/>
            <line x1="120" y1="10" x2="120" y2="110" class="va-cross" data-va-cross-x/>
            <line x1="10" y1="36" x2="170" y2="36" class="va-cross" data-va-cross-y/>
            <circle cx="120" cy="36" r="7" tabindex="0" role="slider" aria-label="Move point with arrow keys" aria-valuemin="0" aria-valuemax="100" aria-valuenow="69" aria-valuetext="x 0.69, y 0.74" class="va-puck" data-va-puck/>
          </svg>
          <span class="va-readout" data-va-xy aria-live="polite">(0.69, 0.74)</span>
        </div>`;
      case "ab_picker":
        return `<div class="va-mini-swipe" data-va-swipe>
          <svg class="va-svg" viewBox="0 0 240 110" role="img" aria-label="Before and after swipe diff preview">
            <rect x="8" y="8" width="112" height="94" rx="6" class="va-surface" data-va-before/>
            <rect x="120" y="8" width="112" height="94" rx="6" class="va-accent-fill" data-va-after/>
            <line x1="120" y1="6" x2="120" y2="104" class="va-divider" data-va-divider/>
            <circle cx="120" cy="55" r="9" class="va-puck" data-va-knob/>
          </svg>
          <input type="range" min="15" max="85" value="50" data-va-split aria-label="Swipe diff divider">
        </div>`;
      case "sketchpad":
        return `<svg class="va-svg" viewBox="0 0 240 132" role="img" aria-label="Interactive flow sketchpad with nodes, curved wires, sticky note, and crossed out step">
          <rect x="8" y="8" width="224" height="116" rx="8" class="va-surface"/>
          <path d="M84 44 C104 44, 104 44, 124 44" class="va-wire"/>
          <path d="M188 44 C198 68, 178 86, 152 94" class="va-wire"/>
          <rect x="18" y="28" width="66" height="30" rx="6" class="va-node"/>
          <rect x="124" y="28" width="66" height="30" rx="6" class="va-node va-node-active"/>
          <rect x="82" y="80" width="70" height="28" rx="6" class="va-node va-node-crossed"/>
          <line x1="88" y1="84" x2="146" y2="104" class="va-stroke-coral"/>
          <rect x="124" y="10" width="58" height="14" rx="3" class="va-sticky"/>
        </svg>`;
      case "priority_board":
        return `<div class="va-mini-board" aria-label="Priority board columns Now, Next, and Skip">
          <div class="va-col"><strong>Do Now</strong><span>Fix WS race</span><span>TP3 tests</span></div>
          <div class="va-col"><strong>Next</strong><span>Glass blur</span></div>
          <div class="va-col"><strong>Skip</strong><span>Old shim</span></div>
        </div>`;
      default:
        return `<div class="va-mini-motion" data-va-motion>
          <svg class="va-svg" viewBox="0 0 240 100" role="group" aria-label="Cubic bezier easing curve with draggable control handles">
            <rect x="8" y="8" width="224" height="84" rx="8" class="va-surface"/>
            <path d="M32 78 C67.2 27.6, 76 22, 208 22" class="va-wire" data-va-curve/>
            <line x1="32" y1="78" x2="67.2" y2="27.6" class="va-grid-line"/>
            <line x1="208" y1="22" x2="76" y2="22" class="va-grid-line"/>
            <circle cx="67.2" cy="27.6" r="6.5" tabindex="0" role="slider" aria-label="Start handle, use arrow keys" aria-valuemin="0" aria-valuemax="100" aria-valuenow="20" aria-valuetext="(0.2, 0.9)" class="va-puck"/>
            <circle cx="76" cy="22" r="6.5" tabindex="0" role="slider" aria-label="End handle, use arrow keys" aria-valuemin="0" aria-valuemax="100" aria-valuenow="25" aria-valuetext="(0.25, 1)" class="va-puck"/>
          </svg>
          <div class="va-motion-track"><span class="va-motion-dot" data-va-dot></span></div>
        </div>`;
    }
  };

  const cards = visualAskWidgets
    .map(
      (w, index) => `<article class="va-card" data-va-widget="${w.id}">
      <div class="va-card-head"><span class="va-num">${index + 1}</span><div><h3>${escapeHtml(w.name)}</h3><p class="va-sub">${escapeHtml(w.subtitle)}</p></div></div>
      <div class="va-preview">${widgetPreview(w.id)}</div>
      <p class="va-desc">${escapeHtml(w.summary)}</p>
      <code class="va-json">${escapeHtml(w.sample)}</code>
    </article>`,
    )
    .join("\n");

  const switcher = compact
    ? ""
    : `<div class="va-themes" role="group" aria-label="Preview Visual Ask theme" data-needs-script hidden>
        <button type="button" data-va-theme="glass" aria-pressed="true">Liquid Glass</button>
        <button type="button" data-va-theme="dark" aria-pressed="false">Dark</button>
        <button type="button" data-va-theme="light" aria-pressed="false">Light</button>
      </div>`;

  return `<div class="va-showcase va-theme-glass" data-va-root>${switcher}<div class="va-grid${compact ? " va-grid-compact" : ""}">${cards}</div></div>`;
}

/** Each theme as a desktop of its own system, with the picker as its taskbar. */
export function renderLooks(): string {
  const desks = looks.map(({ id, name, shot, alt, text }) => `<article class="look ${id}"><div class="wrap">
      <div class="dialog"><h3>${name}</h3><div class="body"><p>${text}</p>
        <div class="command"><pre><code>hexu-ui --theme ${id}</code></pre></div></div></div>
      {{shot ${shot} | ${alt} | (min-width: 1000px) 800px, 92vw}}
    </div></article>`);
  const choices = looks.map(({ id, name }, i) =>
    `<label data-theme="${id}"><input type="radio" name="theme" value="${id}"${i ? "" : " checked"}>${name}</label>`);
  return `${desks.join("\n")}
    <fieldset class="taskbar"><legend>Theme</legend>${choices.join("")}</fieldset>`;
}

async function replaceAsync(text: string, pattern: RegExp, make: (...groups: string[]) => string | Promise<string>) {
  const parts = await Promise.all([...text.matchAll(pattern)].map(([, ...groups]) => make(...groups.map((g) => g.trim()))));
  return text.replace(pattern, () => parts.shift() ?? "");
}

export async function build(releases: Releases, installer: string, registry: Registry = snapshot()): Promise<void> {
  const { ui, cliReleases } = releases;
  rmSync(OUT, { recursive: true, force: true });
  pictures.clear();
  mkdirSync(join(OUT, "images"), { recursive: true });
  cpSync(join(ROOT, "assets"), join(OUT, "assets"), { recursive: true });
  cpSync(join(ROOT, "demos"), join(OUT, "demos"), { recursive: true });
  cpSync(join(ROOT, "public"), OUT, { recursive: true });
  writeFileSync(join(OUT, "CNAME"), `${DOMAIN}\n`);
  writeFileSync(join(OUT, "install.sh"), installer);
  writeFileSync(join(OUT, "releases.json"), JSON.stringify(releaseManifest(releases)));

  const fingerprints = new Map<string, string>();
  const fingerprint = (path: string) => {
    let value = fingerprints.get(path);
    if (!value) fingerprints.set(path, value = Bun.hash(readFileSync(join(OUT, path))).toString(36));
    return value;
  };
  // Match the font preload to the stylesheet, then hash the finished stylesheet.
  const style = join(OUT, "assets/style.css");
  writeFileSync(style, readFileSync(style, "utf8").replace("archivo.woff2", `archivo.woff2?v=${fingerprint("assets/archivo.woff2")}`));
  for (const file of readdirSync(join(OUT, "assets"))) {
    if (!file.endsWith(".js")) continue;
    const path = join(OUT, "assets", file);
    writeFileSync(path, addImportFingerprints(readFileSync(path, "utf8"), fingerprint));
  }

  const ready = (stack: number) => `${Math.round(METRICS[0].values[stack]).toLocaleString("en-US")} ms`;

  const source = (name: string) => readFileSync(join(ROOT, name), "utf8");
  const home = source("index.html");
  const features = source("features.html");

  async function render(html: string): Promise<string> {
    html = html
      .replace("{{moved}}", () => movedSections(home, features).join(" "))
      .replace("{{tour}}", renderTour)
      .replace("{{visual-ask}}", () => renderVisualAsk())
      .replace("{{gallery}}", renderGallery)
      .replace("{{slices}}", renderSlices)
      .replace("{{race}}", () => race(FIRST_FRAME))
      .replaceAll("{{first-frame}}", `${Math.round(FIRST_FRAME)} ms`)
      .replace("{{looks}}", renderLooks)
      .replace("{{plugin-filters}}", () => renderFilters(registry))
      .replace("{{plugins}}", () => `<div class="plugins" data-signature="${signature(registry)}">${renderCards(registry)}</div>`)
      .replace(/\{\{pause (memory|disk)\}\}/g, (_, kind: Pause) => renderPause(kind));
    html = await replaceAsync(html, /\{\{(shot|frame|hero) ([^|}]+)\|([^|}]+)\|([^|}]+)\}\}/g,
      (kind, name, alt, sizes) => shot(name, alt, sizes, kind === "shot", kind === "hero"));
    html = await replaceAsync(html, /\{\{poster ([^}]+)\}\}/g, async name => (await writePicture(name, true)).full);
    html = await replaceAsync(html, /\{\{demo ([^}]+)\}\}/g, name => demo(name));
    html = await replaceAsync(html, /"doc:([^"]+)"/g, (target) => `"${docUrl(target)}"`);
    html = html
      .replace("{{fullscreen-icon}}", fullscreenIcon)
      .replace("{{benchmarks}}", () => benchmarks())
      .replaceAll("{{ready-electron}}", ready(0))
      .replaceAll("{{ready-hexu}}", ready(2))
      .replace("{{downloads}}", () => downloads(releases))
      .replace("{{unpublished-note}}", () => unpublishedNote(releases))
      .replace("{{windows-download}}", () => windowsDownload(releases))
      .replace("{{ui-release}}", () => releaseLinks(ui))
      .replace("{{cli-release}}", () => releaseLinks(cliReleases[0] ?? unpublished(PART_REPOS.cli)))
      .replace("{{daemon-release}}", () => daemonReleaseLinks(releases))
      .replaceAll("{{measured-paseo}}", MEASURED.paseo)
      .replaceAll("{{measured-hexu}}", MEASURED.hexu);
    const left = html.match(/\{\{[^}]*\}\}|"doc:[^"]*"/);
    if (left) throw new Error(`A page has an unknown placeholder: ${left[0]}`);
    return html;
  }

  writeFileSync(join(OUT, "index.html"), addFingerprints(await render(home), fingerprint));
  mkdirSync(join(OUT, "features"));
  writeFileSync(join(OUT, "features/index.html"), fromFolder(addFingerprints(await render(features), fingerprint)));
  mkdirSync(join(OUT, "plugins"));
  writeFileSync(join(OUT, "plugins/index.html"), fromFolder(addFingerprints(await render(source("plugins.html")), fingerprint)));
}

if (import.meta.main) {
  if (process.argv[2] === "serve") {
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: Number(process.env.PORT ?? 8080),
      async fetch(request) {
        const { pathname } = new URL(request.url);
        const file = Bun.file(join(OUT, pathname.endsWith("/") ? `${pathname}index.html` : pathname));
        if (await file.exists()) return new Response(file);
        return new Response("Not found", { status: 404 });
      },
    });
    console.log(`http://127.0.0.1:${server.port}/`);
  } else {
    await build(await latestReleases(), await installScript(), await latestRegistry());
    console.log(`Built ${relative(process.cwd(), OUT)}`);
  }
}
