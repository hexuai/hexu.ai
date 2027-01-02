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
      const sample = card.closest("article")?.querySelector(".va-json");
      const updatePad = () => {
        const px = Number(padInput.value) || 18;
        card.style.padding = `${px}px`;
        const span = card.querySelector("span");
        if (span) span.textContent = `${px}px pad · 12px r`;
        if (sample) sample.textContent = JSON.stringify({width: 270, padding: px, cornerRadius: 12, accentTint: "#38BDF8"});
      };
      padInput.addEventListener("input", updatePad);
    }

    // Use SVG coordinates so the pointer still tracks a handle in a scaled tour.
    const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
    function drag(target, handle, update) {
      const svg = handle.ownerSVGElement;
      const move = event => {
        const matrix = svg.getScreenCTM();
        if (!matrix) return;
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
        update(point.x, point.y);
      };
      target.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        target.setPointerCapture(event.pointerId);
        move(event);
      });
      target.addEventListener("pointermove", event => {
        if (target.hasPointerCapture(event.pointerId)) move(event);
      });
      handle.addEventListener("keydown", event => {
        const delta = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]}[event.key];
        if (!delta) return;
        event.preventDefault();
        const step = event.shiftKey ? 10 : 1;
        update(handle.cx.baseVal.value + step * delta[0], handle.cy.baseVal.value + step * delta[1]);
      });
    }

    const pad = root.querySelector("[data-va-tradeoff]");
    if (pad) {
      const puck = pad.querySelector("[data-va-puck]");
      const vertical = pad.querySelector("[data-va-cross-x]");
      const horizontal = pad.querySelector("[data-va-cross-y]");
      const readout = pad.querySelector("[data-va-xy]");
      const sample = pad.closest("article").querySelector(".va-json");
      drag(puck.ownerSVGElement, puck, (x, y) => {
        x = clamp(x, 10, 170);
        y = clamp(y, 10, 110);
        for (const attr of ["x1", "x2"]) vertical.setAttribute(attr, x);
        for (const attr of ["y1", "y2"]) horizontal.setAttribute(attr, y);
        puck.setAttribute("cx", x);
        puck.setAttribute("cy", y);
        const nx = ((x - 10) / 160).toFixed(2);
        const ny = ((110 - y) / 100).toFixed(2);
        puck.setAttribute("aria-valuenow", String(Math.round(Number(nx) * 100)));
        puck.setAttribute("aria-valuetext", `x ${nx}, y ${ny}`);
        readout.textContent = `(${nx}, ${ny})`;
        sample.textContent = JSON.stringify({x: Number(nx), y: Number(ny)});
      });
    }

    const motion = root.querySelector("[data-va-motion]");
    if (motion) {
      const handles = [...motion.querySelectorAll(".va-puck")];
      const lines = motion.querySelectorAll("line");
      const curve = motion.querySelector("[data-va-curve]");
      const sample = motion.closest("article").querySelector(".va-json");
      handles.forEach((handle, i) => drag(handle, handle, (x, y) => {
        x = clamp(x, 32, 208);
        y = clamp(y, 10, 90);
        handle.setAttribute("cx", x);
        handle.setAttribute("cy", y);
        lines[i].setAttribute("x2", x);
        lines[i].setAttribute("y2", y);
        const points = handles.map(h => [h.cx.baseVal.value, h.cy.baseVal.value]);
        curve.setAttribute("d", `M32 78 C${points.join(" ")} 208 22`);
        const bezier = points.flatMap(([x, y]) => [(x - 32) / 176, (78 - y) / 56])
          .map(value => Number(value.toFixed(2)));
        handle.setAttribute("aria-valuenow", String(Math.round(bezier[i * 2] * 100)));
        handle.setAttribute("aria-valuetext", `(${bezier[i * 2]}, ${bezier[i * 2 + 1]})`);
        motion.style.setProperty("--easing", `cubic-bezier(${bezier})`);
        sample.textContent = JSON.stringify({bezier, durationMs: 2200});
      }));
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
        const sample = swipe.closest("article")?.querySelector(".va-json");
        range.addEventListener("input", () => {
          const raw = Math.max(15, Math.min(85, Number(range.value) || 50));
          const pct = raw / 100;
          const splitX = 8 + pct * 224;
          before.setAttribute("width", (splitX - 8).toFixed(1));
          after.setAttribute("x", splitX.toFixed(1));
          after.setAttribute("width", (232 - splitX).toFixed(1));
          divider.setAttribute("x1", splitX.toFixed(1));
          divider.setAttribute("x2", splitX.toFixed(1));
          knob.setAttribute("cx", splitX.toFixed(1));
          if (sample) sample.textContent = JSON.stringify({selectedVariantId: raw > 50 ? "variant_a" : "variant_b", mode: "swipe", zoom: 1});
        });
      }
    }
  }
})();
