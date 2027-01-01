(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  for (const part of document.querySelectorAll("[data-needs-script]")) part.hidden = false;

  // The hero is one window cut into a strip for each theme. The dividers drag like the split panes of the app,
  // and a click on a strip or its button opens that theme.
  const slices = document.querySelector(".slices");
  const strips = [...slices.querySelectorAll(".slice")];
  const cuts = [...slices.querySelectorAll(".cut")];
  const names = strips.map(strip => strip.querySelector("button"));
  const even = [33, 67];
  const LEAST = 6;
  let places = [...even];
  let grabbed = false;

  function place(next) {
    places = next;
    places.forEach((at, i) => {
      slices.style.setProperty(`--c${i + 1}`, `${at}%`);
      cuts[i].ariaValueNow = String(Math.round(at));
      cuts[i].ariaValueMin = String(LEAST * (i + 1));
      cuts[i].ariaValueMax = String(100 - LEAST * (places.length - i));
    });
    const edges = [0, ...places, 100];
    names.forEach((name, i) => name.ariaPressed = String(edges[i + 1] - edges[i] > 60));
  }

  // A divider pushes the ones it meets.
  function move(index, to) {
    const next = [...places];
    next[index] = Math.min(100 - LEAST * (next.length - index), Math.max(LEAST * (index + 1), to));
    for (let i = index + 1; i < next.length; i++) next[i] = Math.max(next[i], next[i - 1] + LEAST);
    for (let i = index - 1; i >= 0; i--) next[i] = Math.min(next[i], next[i + 1] - LEAST);
    place(next);
  }

  function open(index) {
    if (names[index].ariaPressed === "true") return place([...even]);
    place(even.map((_, i) => i < index ? LEAST * (i + 1) : 100 - LEAST * (even.length - i)));
  }

  cuts.forEach((cut, i) => {
    cut.onpointerdown = event => {
      if (event.button) return;
      cut.setPointerCapture(event.pointerId);
      grabbed = true;
      slices.classList.add("dragging");
    };
    cut.onpointermove = event => {
      if (!grabbed) return;
      const box = slices.getBoundingClientRect();
      move(i, 100 * (event.clientX - box.left) / box.width);
    };
    cut.onlostpointercapture = () => {
      grabbed = false;
      slices.classList.remove("dragging");
    };
    cut.onkeydown = event => {
      const step = { ArrowLeft: -3, ArrowRight: 3, Home: -100, End: 100 }[event.key];
      if (!step) return;
      event.preventDefault();
      move(i, places[i] + step);
    };
  });
  // A native image drag would cancel the pointer and drop the divider.
  slices.ondragstart = event => event.preventDefault();
  strips.forEach((strip, i) => {
    names[i].disabled = false;
    strip.onclick = () => open(i);
  });
  place(places);

  // Filtering. Tiles that stay glide to their new places where the browser can animate it.
  const filter = document.querySelector(".filter");
  const buttons = [...filter.children];
  const grid = document.querySelector(".tiles");
  const tiles = [...grid.children];
  const top = document.querySelector(".top");

  function apply(topic) {
    for (const button of buttons) button.ariaPressed = String(button.dataset.topic === topic);
    for (const tile of tiles) tile.hidden = topic !== "" && tile.dataset.topic !== topic;
  }

  function choose(topic) {
    if (reduced.matches || !document.startViewTransition) return apply(topic);
    const name = tile => {
      const { top: from, bottom } = tile.getBoundingClientRect();
      if (!tile.hidden && bottom > 0 && from < innerHeight) tile.style.viewTransitionName = `tile-${tiles.indexOf(tile)}`;
    };
    tiles.forEach(name);
    top.style.viewTransitionName = "top";
    document.startViewTransition(() => {
      apply(topic);
      tiles.forEach(name);
    }).finished.finally(() => {
      for (const named of [...tiles, top]) named.style.viewTransitionName = "";
    });
  }

  for (const button of buttons) button.onclick = () => {
    if (button.ariaPressed !== "true") choose(button.dataset.topic);
  };

  // A link to a tile that the filter hides shows every tile again.
  document.addEventListener("click", event => {
    const link = event.target.closest?.('a[href^="#"]');
    const target = link && document.getElementById(link.hash.slice(1));
    if (target?.closest(".tile[hidden]")) apply("");
  });

  // The chosen theme opens from the pointer, or from the middle for the keyboard.
  const desks = document.querySelector(".desks");
  let press;
  desks.addEventListener("pointerdown", event => press = event);
  desks.addEventListener("keydown", () => press = undefined);
  desks.addEventListener("change", () => {
    const box = desks.getBoundingClientRect();
    desks.classList.add("picked");
    desks.style.setProperty("--x", press ? `${press.clientX - box.left}px` : "50%");
    desks.style.setProperty("--y", press ? `${press.clientY - box.top}px` : "50%");
  });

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
