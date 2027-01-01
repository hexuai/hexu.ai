// The plugin directory. build.ts renders the cards with these functions, and the browser renders them
// again when the registry has changed since the build.
export const REGISTRY = "https://hexuai.github.io/hexu-plugins";
const LISTING = "https://github.com/hexuai/hexu-plugins/tree/main/plugins";
const HIGH_RISK = ["auto-approve", "credentials", "dynamic-code", "process"];
// Built into hexu-server 1.0.0. A second copy would run beside the built-in one.
const INCLUDED = ["maci0/alias", "maci0/subscriptions", "maci0/yolo"];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*\/[a-z0-9]+(-[a-z0-9]+)*$/;
const RUNTIMES = { wasm: "WASM", ts: "TS", native: "Native" };

// Braces too, so that registry text cannot look like a placeholder of the build.
export const escape = value =>
  String(value).replace(/[&<>"'{}]/g, c => `&#${c.charCodeAt(0)};`);

const text = value => (typeof value === "string" ? value : "");
const list = value => (Array.isArray(value) ? value.filter(item => typeof item === "string") : []);

/** Keeps what the page shows and drops every entry it could not link or install safely. */
export function readRegistry(index) {
  if (index?.schemaVersion !== 1 || !Array.isArray(index.plugins)) throw new Error("Unknown registry format");
  const plugins = index.plugins.flatMap(entry => {
    const artifact = entry?.artifact;
    if (!ID.test(text(entry?.id)) || artifact?.kind !== "git") return [];
    const remote = text(artifact.remote);
    const commit = text(artifact.commit);
    const path = text(artifact.pluginPath);
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(remote) || !/^[0-9a-f]{40}$/.test(commit)) return [];
    if (path && !/^(?!.*(^|\/)\.\.?(\/|$))[\w./-]+$/.test(path)) return [];
    const digest = text(artifact.contentSha256);
    return [{
      id: entry.id,
      name: text(entry.name) || entry.id,
      description: text(entry.description),
      license: text(entry.license),
      author: text(entry.author?.name) || text(entry.author?.github),
      categories: list(entry.categories),
      runtime: Object.hasOwn(RUNTIMES, entry.runtime) ? RUNTIMES[entry.runtime] : "",
      reviewed: ["passed", "passed_with_notes"].includes(entry.scorecardSummary?.review?.status),
      permissions: list(entry.permissions),
      requires: Object.entries(entry.requirements ?? {})
        .filter(([key, value]) => (key === "paseo" || key === "app") && typeof value === "string")
        .map(([key, value]) => `${key === "paseo" ? "Daemon" : "App"} ${value}`),
      media: list(entry.media).filter(url => url.startsWith(`${REGISTRY}/media/`) && !url.includes("..")),
      remote,
      commit,
      path: path === "." ? "" : path,
      digest: /^[0-9a-f]{64}$/.test(digest) ? digest : "",
    }];
  });
  const categories = (Array.isArray(index.categories) ? index.categories : [])
    .filter(({ slug, label } = {}) => /^[a-z0-9-]+$/.test(text(slug)) && text(label))
    .filter(({ slug }) => plugins.some(plugin => plugin.categories.includes(slug)))
    .map(({ slug, label }) => ({ slug, label }));
  return { categories, plugins };
}

export const installUrl = id => `hexu://plugin/install/${id.split("/").map(encodeURIComponent).join("/")}`;

/** `hexu plugin add` reads a bare `owner/slug` as a GitHub repository, so it gets the pinned commit. */
export function installCommand({ remote, path, commit }) {
  return `hexu plugin add '${remote}${path ? `?path=${encodeURIComponent(path)}` : ""}#${commit}' --enable`;
}

const copyButton = (value, label) =>
  `<button type="button" class="copy" data-copy="${escape(value)}" data-needs-script hidden>${label}</button>`;

function card(plugin, labels) {
  const { id, name, media, permissions, commit, remote, digest } = plugin;
  const included = INCLUDED.includes(id);
  const picture = (url, i) =>
    `<a href="${escape(url)}"><img src="${escape(url)}" alt="${escape(`${name}, screenshot ${i + 1}`)}" loading="lazy" width="640" height="400"></a>`;
  const badges = [plugin.runtime, plugin.license].filter(Boolean).map(badge => `<li>${escape(badge)}</li>`);
  badges.push(`<li class="${plugin.reviewed ? "reviewed" : "awaiting"}">${plugin.reviewed ? "Reviewed" : "Awaiting review"}</li>`);
  const pills = permissions.map(permission =>
    `<li${HIGH_RISK.includes(permission) ? ' class="risk" title="High risk"' : ""}>${escape(permission)}</li>`);
  const search = [name, id, plugin.description, plugin.author, ...plugin.categories.map(slug => labels[slug] ?? slug)].join(" ").toLowerCase();
  return `<article class="plugin" data-id="${escape(id)}" data-categories="${escape(plugin.categories.join(" "))}" data-search="${escape(search)}">
  ${media.length ? `<div class="shot">${picture(media[0], 0)}</div>` : ""}
  <div class="say">
    <h2>${escape(name)}</h2>
    <p class="slug"><code>${escape(id)}</code>${plugin.author ? ` by ${escape(plugin.author)}` : ""}</p>
    <p>${escape(plugin.description)}</p>
    <ul class="badges" aria-label="Runtime, license and review">${badges.join("")}</ul>
    ${pills.length ? `<ul class="badges permissions" aria-label="Permissions">${pills.join("")}</ul>` : ""}
    ${included ? "<p><strong>The background service already includes this plugin.</strong></p>" : ""}
    <a class="button${included ? " second" : ""}" href="${installUrl(id)}">Install in hexu</a>
    <details>
      <summary>Details and command line</summary>
      ${media.length > 1 ? `<div class="gallery">${media.slice(1).map((url, i) => picture(url, i + 1)).join("")}</div>` : ""}
      <p class="overview" data-overview hidden></p>
      <div class="command"><pre><code>${escape(installCommand(plugin))}</code></pre>${copyButton(installCommand(plugin), "Copy")}</div>
      ${plugin.requires.length ? `<p>Needs ${escape(plugin.requires.join(", "))}.</p>` : ""}
      <p class="pin">Commit <a href="${escape(`${remote}/commit/${commit}`)}"><code>${commit}</code></a></p>
      ${digest ? `<p class="pin">Tree SHA-256 <code>${digest}</code> ${copyButton(digest, "Copy SHA-256")}</p>` : ""}
      <p><a href="${escape(`${remote}/blob/${commit}/${plugin.path ? `${plugin.path}/` : ""}README.md`)}">README at this commit</a> · <a href="${LISTING}/${id}">Registry entry</a></p>
    </details>
  </div>
</article>`;
}

export function renderCards({ categories, plugins }) {
  if (!plugins.length) return '<p class="pane">The registry lists no plugins yet.</p>';
  const labels = Object.fromEntries(categories.map(({ slug, label }) => [slug, label]));
  return plugins.map(plugin => card(plugin, labels)).join("\n");
}

export function renderFilters({ categories }) {
  return [{ slug: "", label: "All" }, ...categories]
    .map(({ slug, label }) => `<button type="button" data-topic="${slug}" aria-pressed="${!slug}">${escape(label)}</button>`)
    .join("");
}

/** Changes exactly when the shown directory does. */
export const signature = registry => {
  let hash = 5381;
  for (const c of JSON.stringify(registry)) hash = (Math.imul(hash, 33) ^ c.charCodeAt(0)) >>> 0;
  return hash.toString(36);
};

export const matches = ({ categories, search }, topic, query) =>
  (!topic || categories.split(" ").includes(topic)) && search.includes(query.trim().toLowerCase());

async function getJson(path) {
  const response = await fetch(`${REGISTRY}/${path}`, { cache: "no-cache", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Registry answered ${response.status}`);
  return response.json();
}

function start(grid) {
  const filter = document.querySelector(".filter");
  const browse = filter.closest(".browse");
  const search = document.querySelector("#plugin-search");
  const count = document.querySelector("[data-count]");
  const reset = document.querySelector("[data-reset-search]");
  let topic = "";

  const reveal = () => {
    for (const element of document.querySelectorAll("[data-needs-script]")) element.hidden = false;
  };
  const apply = () => {
    const plugins = grid.querySelectorAll(".plugin");
    browse.hidden = plugins.length === 0;
    let shown = 0;
    for (const plugin of plugins) {
      plugin.hidden = !matches(plugin.dataset, topic, search.value);
      if (!plugin.hidden) shown++;
    }
    for (const button of filter.children) button.ariaPressed = String(button.dataset.topic === topic);
    count.textContent = shown === 0 ? "No matching plugins" : `${shown} ${shown === 1 ? "plugin" : "plugins"}`;
    reset.hidden = shown !== 0;
  };

  filter.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    topic = button.dataset.topic;
    apply();
  });
  search.addEventListener("input", apply);
  reset.addEventListener("click", () => {
    topic = "";
    search.value = "";
    search.focus();
    apply();
  });

  grid.addEventListener("click", async event => {
    const button = event.target.closest("[data-copy]");
    if (!button) return;
    const label = (button.dataset.label ??= button.textContent);
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(button.parentElement.querySelector("code"));
      button.textContent = "Press Ctrl+C";
    }
    setTimeout(() => (button.textContent = label), 2000);
  });

  // The overview is only in the plugin's own document, which loads when its details open.
  grid.addEventListener("toggle", async event => {
    const details = event.target;
    const overview = details.querySelector?.("[data-overview]");
    if (!details.open || !overview || overview.textContent) return;
    try {
      const { readme } = await getJson(`plugins/${details.closest(".plugin").dataset.id}.json`);
      overview.textContent = text(readme);
      overview.hidden = !overview.textContent;
    } catch {
      // The card already links to the README.
    }
  }, true);

  reveal();
  apply();

  getJson("index.json").then(index => {
    const registry = readRegistry(index);
    if (signature(registry) === grid.dataset.signature) return;
    const open = [...grid.querySelectorAll("details[open]")].map(details => details.closest(".plugin").dataset.id);
    grid.innerHTML = renderCards(registry);
    filter.innerHTML = renderFilters(registry);
    if (!registry.categories.some(({ slug }) => slug === topic)) topic = "";
    for (const plugin of grid.querySelectorAll(".plugin")) {
      if (open.includes(plugin.dataset.id)) plugin.querySelector("details").open = true;
    }
    reveal();
    apply();
  }).catch(() => {
    document.querySelector("[data-stale]").hidden = false;
  });
}

const grid = globalThis.document?.querySelector(".plugins");
if (grid) start(grid);
