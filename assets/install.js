export function detectSystem({ userAgentData, platform, userAgent }) {
  const hints = [platform, userAgentData?.platform, userAgent];
  if (hints.some(hint => /android|iphone|ipad|ipod/i.test(hint))) return;
  for (const hint of hints) {
    if (!hint) continue;
    if (/windows|^win/i.test(hint)) return "windows";
    if (/^mac|macintosh|mac os x/i.test(hint)) return "macos";
    if (/linux/i.test(hint)) return "linux";
  }
}

export function macChip(architecture, platform) {
  if (/^(arm|arm64|aarch64)$/i.test(architecture) || /arm|aarch64/i.test(platform)) return "arm64";
  // Apple Silicon browsers can also report MacIntel.
  if (/^(x86|x86_64|x64)$/i.test(architecture) || /x86_64/i.test(platform)) return "x64";
}

async function selectSystem() {
  const system = detectSystem(navigator);
  if (!system) return;
  const radio = document.getElementById(system);
  radio.checked = true;
  const indicator = document.getElementById("detected");
  radio.closest(".platforms").addEventListener("change", () => { indicator.hidden = !radio.checked; });
  const systemName = radio.labels[0].textContent.trim();
  indicator.textContent = `Detected operating system: ${systemName}`;
  indicator.hidden = false;
  if (system !== "macos") return;

  let architecture;
  try {
    const hints = await navigator.userAgentData?.getHighEntropyValues(["architecture"]);
    architecture = hints?.architecture;
  } catch {
    // Browsers may restrict architecture hints.
  }
  const chip = macChip(architecture, navigator.platform);
  if (chip) {
    indicator.textContent += chip === "arm64" ? " (Apple silicon)" : " (Intel)";
    for (const item of document.querySelectorAll(`[data-chip="${chip}"]`)) {
      item.classList.add("match");
    }
  }
}

if (typeof document !== "undefined") selectSystem();
