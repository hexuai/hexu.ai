(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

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
})();
