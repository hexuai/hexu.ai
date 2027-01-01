export function detectSystem({ userAgentData, platform, userAgent, maxTouchPoints }) {
  const hints = [userAgentData?.platform, platform, userAgent];
  if (userAgentData?.mobile || hints.some(hint => /android|iphone|ipad|ipod|\bcros\b|chrome ?os/i.test(hint))) return;
  // iPadOS can identify as a Mac in desktop browsing mode.
  if (platform === "MacIntel" && maxTouchPoints > 1) return;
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
  document.documentElement.dataset.installSystem = system;
  const radio = document.getElementById(system);
  const platforms = radio.closest(".platforms");
  if (!platforms.querySelector(":checked")) radio.checked = true;
  const indicator = document.getElementById("detected");
  platforms.addEventListener("change", () => { indicator.hidden = !radio.checked; });
  const systemName = radio.labels[0].textContent.trim();
  indicator.textContent = `Detected operating system: ${systemName}`;
  indicator.hidden = !radio.checked;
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
