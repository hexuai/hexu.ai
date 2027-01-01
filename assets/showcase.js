(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  for (const part of document.querySelectorAll("[data-needs-script]")) part.hidden = false;

  // The start times race: a bar takes as long to fill as the time it stands for, or data-slow times as long.
  for (const charts of document.querySelectorAll(".charts, .amber")) {
    const replay = charts.querySelector(".replay");
    const race = () => {
      for (const row of charts.querySelectorAll("[data-ms]")) {
        row.querySelector("g, rect").animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: Number(row.dataset.ms) * (charts.dataset.slow ?? 1) });
      }
    };
    replay.onclick = race;
    replay.hidden = reduced.matches;
    reduced.addEventListener("change", () => replay.hidden = reduced.matches);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      if (!reduced.matches) race();
    }, { threshold: 0.4 });
    seen.observe(charts);
  }
})();
