// Playback controls of every recording. The tour uses the same functions.
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// Assign sources on demand so reduced motion and unvisited chapters cost only a poster.
export function load(video) {
  if (!video.hasAttribute("src")) video.src = video.dataset.src;
}

export function playback(video, run, blocked) {
  if (!run) {
    video.pause();
    return;
  }
  load(video);
  video.play().catch(error => {
    if (error.name !== "AbortError") blocked?.();
  });
}

export function fullscreen(container, button, label) {
  if (!document.fullscreenEnabled || !container.requestFullscreen) return;
  const update = () => {
    button.title = document.fullscreenElement === container ? "Exit full screen" : "View full screen";
    button.ariaLabel = button.title + ". " + label;
  };
  button.hidden = false;
  button.onclick = event => {
    if (button.href && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    event.preventDefault();
    if (document.fullscreenElement === container) document.exitFullscreen();
    else container.requestFullscreen().catch(() => {
      if (button.href) location.assign(button.href);
      else button.hidden = true;
    });
  };
  container.addEventListener("fullscreenchange", update);
  update();
}

for (const demo of document.querySelectorAll(".demo")) {
  const video = demo.querySelector("video");
  const button = demo.querySelector("button");
  const seek = demo.querySelector("input");
  const expand = demo.querySelector("a");
  let enabled = !reduced.matches;
  let onscreen = false;
  const refresh = () => playback(video, enabled && onscreen && !document.hidden);
  const update = () => {
    demo.classList.toggle("running", !video.paused);
    button.title = video.paused ? "Play demo" : "Pause demo";
    button.ariaLabel = button.title + ". " + video.ariaLabel;
  };
  const place = () => {
    const part = video.currentTime / video.duration || 0;
    seek.value = part;
    seek.style.setProperty("--at", `${100 * part}%`);
    seek.ariaValueText = `${Math.floor(video.currentTime)} of ${Math.round(video.duration || 0)} seconds`;
  };
  fullscreen(demo, expand, video.ariaLabel);
  update();
  button.hidden = seek.hidden = false;
  video.onclick = button.onclick = () => {
    enabled = video.paused;
    refresh();
  };
  video.onplay = video.onpause = update;
  video.onloadedmetadata = () => seek.disabled = false;
  video.ontimeupdate = place;
  seek.oninput = () => {
    video.currentTime = seek.value * video.duration;
    place();
  };
  reduced.addEventListener("change", () => {
    enabled = !reduced.matches;
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    refresh();
  }).observe(video);
}
