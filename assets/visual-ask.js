(() => {
  const roots = document.querySelectorAll("[data-va-root]");
  for (const root of roots) {
    // Theme preview switcher: Liquid Glass, Dark, Light
    const buttons = root.querySelectorAll("[data-va-theme]");
    for (const btn of buttons) {
      btn.addEventListener("click", () => {
        const theme = btn.getAttribute("data-va-theme") || "glass";
        root.classList.remove("va-theme-glass", "va-theme-dark", "va-theme-light");
        root.classList.add(`va-theme-${theme}`);
        for (const other of buttons) {
          other.setAttribute("aria-pressed", String(other === btn));
        }
      });
    }

    // Widget #2: Nudger slider live preview
    const padInput = root.querySelector("[data-va-pad]");
    const card = root.querySelector("[data-va-card]");
    if (padInput instanceof HTMLInputElement && card instanceof HTMLElement) {
      const updatePad = () => {
        const px = Number(padInput.value) || 18;
        card.style.padding = `${px}px`;
        const span = card.querySelector("span");
        if (span) span.textContent = `${px}px pad · 12px r`;
      };
      padInput.addEventListener("input", updatePad);
    }

    // Widget #3: 2D Tradeoff Pad click/pointer update
    const padWrap = root.querySelector("[data-va-tradeoff]");
    if (padWrap) {
      const svg = padWrap.querySelector(".va-pad-svg");
      const crossX = padWrap.querySelector("[data-va-cross-x]");
      const crossY = padWrap.querySelector("[data-va-cross-y]");
      const puck = padWrap.querySelector("[data-va-puck]");
      const readout = padWrap.querySelector("[data-va-xy]");
      if (svg && crossX && crossY && puck && readout) {
        const movePuck = (ev) => {
          const rect = svg.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
          const ny = Math.max(0, Math.min(1, 1 - (ev.clientY - rect.top) / rect.height));
          const sx = (10 + nx * 160).toFixed(1);
          const sy = (10 + (1 - ny) * 100).toFixed(1);
          crossX.setAttribute("x1", sx);
          crossX.setAttribute("x2", sx);
          crossY.setAttribute("y1", sy);
          crossY.setAttribute("y2", sy);
          puck.setAttribute("cx", sx);
          puck.setAttribute("cy", sy);
          readout.textContent = `(${nx.toFixed(2)}, ${ny.toFixed(2)})`;
        };
        svg.addEventListener("pointerdown", movePuck);
      }
    }

    // Widget #4: Swipe Diff curtain slider
    const swipe = root.querySelector("[data-va-swipe]");
    if (swipe) {
      const range = swipe.querySelector("[data-va-split]");
      const before = swipe.querySelector("[data-va-before]");
      const after = swipe.querySelector("[data-va-after]");
      const divider = swipe.querySelector("[data-va-divider]");
      const knob = swipe.querySelector("[data-va-knob]");
      if (range instanceof HTMLInputElement && before && after && divider && knob) {
        range.addEventListener("input", () => {
          const pct = Math.max(15, Math.min(85, Number(range.value) || 50)) / 100;
          const splitX = 8 + pct * 224;
          before.setAttribute("width", (splitX - 8).toFixed(1));
          after.setAttribute("x", splitX.toFixed(1));
          after.setAttribute("width", (232 - splitX).toFixed(1));
          divider.setAttribute("x1", splitX.toFixed(1));
          divider.setAttribute("x2", splitX.toFixed(1));
          knob.setAttribute("cx", splitX.toFixed(1));
        });
      }
    }
  }
})();
