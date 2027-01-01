(() => {
  const tour = document.querySelector("#tour");
  const link = document.querySelector(".tour-link");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const play = tour.querySelector("[data-play]");
  const close = tour.querySelector("[data-close]");
  const clock = tour.querySelector(".clock");
  const number = tour.querySelector(".count b");
  const announce = tour.querySelector(".announce");
  const rail = tour.querySelector(".chapters");
  const pills = [...rail.children];
  const stories = [...tour.querySelectorAll(".chapter")];
  const steps = [...tour.querySelectorAll(".steps [data-seconds]")];
  const stage = tour.querySelector(".stage");
  const vibe = tour.querySelector(".vibe");
  const views = steps.map((_, i) => stage.querySelector(`[data-view="${i}"]`) ?? vibe);
  const duration = step => Number(step.dataset.seconds);
  const sum = list => list.reduce((seconds, step) => seconds + duration(step), 0);
  const total = sum(steps);
  const chapters = stories.map(story => {
    const own = [...story.querySelectorAll(".steps [data-seconds]")];
    return { first: steps.indexOf(own[0]), seconds: sum(own) };
  });
  const disc = vibe.querySelector(".disc video");
  const sound = vibe.querySelector(".sound");
  const audio = vibe.querySelector("audio");
  const orb = vibe.querySelector(".orb");
  let playing = !reduced.matches;
  let visible = false;
  let chapter = 0;
  let at = 0;
  let elapsed = 0;
  let frame;
  let lastTime;
  let fade;
  let leave;
  let clip;
  let opener;
  let pointed = false;
  let linkActive = false;

  // Assign sources on demand so reduced motion and unvisited chapters cost only a poster.
  function load(video) {
    if (!video.hasAttribute("src")) video.src = video.dataset.src;
  }

  function playback(video, run) {
    if (!run) {
      video.pause();
      return;
    }
    load(video);
    video.play().catch(error => {
      if (error.name === "AbortError") return;
      // Autoplay may be blocked. Keep the poster and let the visitor start playback.
      if (video === clip && playing && visible && !document.hidden && video.paused) toggle();
    });
  }

  function fullscreen(container, button, label) {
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

  fullscreen(tour, tour.querySelector("[data-fullscreen]"), "Feature Tour");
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

  // The recording changes views after the opening disc animation.
  disc.addEventListener("timeupdate", () => {
    if (disc.currentTime >= 3) disc.currentTime = 0;
  });

  function updateSound() {
    cancelAnimationFrame(fade);
    if (vibe.hidden || !visible || document.hidden || tour.classList.contains("paused") || sound.ariaPressed !== "true") {
      audio.pause();
    } else if (vibe.dataset.mode === "end") {
      const start = performance.now();
      const volume = audio.volume;
      function quiet(now) {
        audio.volume = volume * Math.max(0, 1 - (now - start) / 750);
        if (audio.volume > 0) fade = requestAnimationFrame(quiet);
        else audio.pause();
      }
      if (!audio.paused) fade = requestAnimationFrame(quiet);
    } else {
      audio.volume = 0.65;
      if (audio.paused) audio.play().catch(error => {
        if (error.name === "AbortError") return;
        sound.ariaPressed = "false";
        sound.textContent = "Sound unavailable";
      });
    }
  }

  function time(seconds) {
    const n = Math.floor(seconds);
    return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  }

  function progress() {
    const step = steps[at];
    const { first, seconds } = chapters[chapter];
    const shown = reduced.matches ? Math.floor(elapsed) : elapsed;
    step.style.setProperty("--part", Math.min(1, shown / duration(step)));
    pills[chapter].style.setProperty("--part", (sum(steps.slice(first, at)) + shown) / seconds);
    const value = `${time(sum(steps.slice(0, at)) + shown)} / ${time(total)}`;
    if (clock.textContent !== value) clock.textContent = value;
  }

  function tick(now) {
    if (!clip || clip.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      elapsed += (now - (lastTime ?? now)) / 1000;
    }
    lastTime = now;
    if (elapsed >= duration(steps[at])) {
      show(at + 1);
    } else {
      progress();
      frame = requestAnimationFrame(tick);
    }
  }

  function sync() {
    cancelAnimationFrame(frame);
    lastTime = undefined;
    const asleep = !visible || document.hidden;
    tour.classList.toggle("asleep", asleep);
    tour.classList.toggle("playing", playing);
    play.ariaLabel = playing ? "Pause tour" : "Play tour";
    updateSound();
    if (clip) playback(clip, playing && !asleep);
    const discVisible = views[at] === vibe && ["full", "restore"].includes(vibe.dataset.mode);
    playback(disc, discVisible && !asleep && !reduced.matches && !tour.classList.contains("paused"));
    if (reduced.matches && disc.hasAttribute("src")) {
      disc.removeAttribute("src");
      disc.load();
    }
    if (playing && !asleep) {
      // The next recording starts without a gap.
      const next = views[(at + 1) % steps.length].querySelector(":scope > video");
      if (next && !next.hasAttribute("src")) {
        next.preload = "auto";
        load(next);
      }
      frame = requestAnimationFrame(tick);
    }
  }

  function settle() {
    clearTimeout(leave);
    for (const view of stage.querySelectorAll(":scope > .leaving")) {
      view.hidden = true;
      view.classList.remove("leaving");
    }
    for (const view of stage.querySelectorAll(":scope > .arriving")) view.classList.remove("arriving");
  }

  function stopHash() {
    return `#tour/${pills[chapter].dataset.slug}/${steps[at].dataset.slug}`;
  }

  function show(index) {
    const to = (index + steps.length) % steps.length;
    const step = steps[to];
    const focused = document.activeElement;
    settle();
    const old = views[at];
    const view = views[to];
    stage.classList.toggle("back", index < at);
    steps[at].ariaPressed = "false";
    steps[at].style.removeProperty("--part");
    step.ariaPressed = "true";
    at = to;
    elapsed = 0;
    number.textContent = at + 1;

    const previousChapter = chapter;
    chapter = chapters.findLastIndex(({ first }) => first <= at);
    pills.forEach((pill, i) => {
      pill.ariaPressed = String(i === chapter);
      pill.style.setProperty("--part", i < chapter ? 1 : 0);
      stories[i].classList.toggle("current", i === chapter);
    });
    if (chapter !== previousChapter) stories[chapter].parentElement.scrollTop = 0;
    if (linkActive && location.hash !== stopHash()) history.replaceState(history.state, "", stopHash());
    const pill = pills[chapter];
    rail.scrollTo({ left: pill.offsetLeft - (rail.clientWidth - pill.offsetWidth) / 2, behavior: reduced.matches ? "auto" : "smooth" });

    if (clip) {
      clip.pause();
      clip.currentTime = 0;
    }
    clip = view.querySelector(":scope > video");
    if (view === vibe) {
      vibe.dataset.mode = step.dataset.mode;
      orb.ariaExpanded = String(step.dataset.mode === "menu");
    }
    view.hidden = false;
    if (view !== old) {
      if (reduced.matches) old.hidden = true;
      else {
        old.classList.add("leaving");
        view.classList.add("arriving");
        leave = setTimeout(settle, 450);
      }
    }
    // Screenshots of the neighbors are ready before the visitor gets there.
    for (const near of [view, views[(at + 1) % steps.length], views[(at + steps.length - 1) % steps.length]]) {
      for (const image of near.querySelectorAll("img")) image.loading = "eager";
    }
    if (tour.contains(focused) && (old !== view && old.contains(focused) || !focused.checkVisibility({ visibilityProperty: true }))) {
      play.focus({ preventScroll: true });
    }
    progress();
    sync();
  }

  // Moves by hand also tell screen readers where they lead.
  function go(index) {
    linkActive = true;
    if (!tour.classList.contains("paused")) playing = !reduced.matches;
    show(index);
    announce.textContent = `Stop ${at + 1} of ${steps.length}. ${pills[chapter].textContent}: ${steps[at].textContent}`;
  }

  function jump(index) {
    go(chapters[(index + chapters.length) % chapters.length].first);
  }

  function toggle() {
    playing = !playing;
    tour.classList.toggle("paused", !playing);
    sync();
  }

  // A selected scene stays open for interaction until Play resumes the script.
  function inspect(index) {
    linkActive = true;
    playing = false;
    tour.classList.remove("paused");
    if (index === undefined) sync();
    else show(index);
  }

  // Theater covers the page, so the rest of it must not take the focus.
  function theater(open) {
    if (open === tour.classList.contains("theater")) return;
    for (const outside of document.querySelectorAll("body > :not(main, script), main > :not(#tour)")) outside.inert = open;
    tour.classList.toggle("theater", open);
    tour.classList.toggle("night", open);
    for (const image of stage.querySelectorAll("img")) {
      if (open) {
        image.dataset.inlineSizes = image.sizes;
        image.sizes = "100vw";
      } else image.sizes = image.dataset.inlineSizes;
    }
    tour.role = open ? "dialog" : null;
    tour.ariaModal = open ? "true" : null;
    close.hidden = !open;
    if (open) {
      opener = document.activeElement;
      tour.focus({ preventScroll: true });
    } else {
      if (document.fullscreenElement === tour) document.exitFullscreen();
      (opener?.isConnected && opener !== document.body && opener !== close ? opener : play).focus({ preventScroll: true });
    }
  }

  pills.forEach((pill, i) => pill.onclick = () => jump(i));
  steps.forEach((step, i) => step.onclick = () => {
    if (!step.hasAttribute("data-demo")) return inspect(i);
    linkActive = true;
    playing = !reduced.matches;
    tour.classList.remove("paused");
    show(i);
  });
  play.onclick = () => {
    linkActive = true;
    history.replaceState(history.state, "", stopHash());
    toggle();
  };
  for (const button of tour.querySelectorAll(".copy-stop")) {
    let feedback;
    const status = button.querySelector("span");
    button.onclick = async () => {
      const url = new URL(stopHash(), location.href);
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = "Copied";
        announce.textContent = "Tour stop link copied";
      } catch {
        status.textContent = "Copy failed";
        announce.textContent = "Could not copy tour stop link";
      }
      clearTimeout(feedback);
      feedback = setTimeout(() => status.textContent = "", 1500);
    };
  }
  close.onclick = () => theater(false);
  tour.querySelector("[data-prev]").onclick = () => go(at - 1);
  tour.querySelector("[data-next]").onclick = () => go(at + 1);

  // A link to another section of the page leads out of the theater.
  tour.addEventListener("click", event => {
    if (event.target.closest('a[href^="#"]')) theater(false);
  });

  let covered = false;
  tour.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement === tour) {
      covered = tour.classList.contains("theater");
      theater(true);
    } else if (!covered) theater(false);
  });

  document.addEventListener("pointerdown", () => pointed = true, true);
  document.addEventListener("keydown", event => {
    if (event.key === "Tab") pointed = false;
    const open = tour.classList.contains("theater");
    if (!open && !tour.contains(event.target)) return;
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === " " && event.repeat) return;
    if (event.key === "ArrowLeft") event.shiftKey ? jump(chapter - 1) : go(at - 1);
    else if (event.key === "ArrowRight") event.shiftKey ? jump(chapter + 1) : go(at + 1);
    // Space presses the button that the keyboard reached. After a click it keeps to playback.
    else if (event.key === " " && !(event.target.closest("button, a") && (!pointed || event.target.closest(".stage")))) toggle();
    else if (event.key === "Escape" && !vibe.hidden && vibe.dataset.mode === "menu") {
      mode("dock");
      orb.focus();
    } else if (event.key === "Escape" && open) theater(false);
    else return;
    event.preventDefault();
  });

  let touch;
  stage.addEventListener("touchstart", event => {
    touch = event.touches.length === 1 ? event.touches[0] : undefined;
  }, { passive: true });
  stage.addEventListener("touchend", event => {
    if (!touch) return;
    const x = event.changedTouches[0].clientX - touch.clientX;
    const y = event.changedTouches[0].clientY - touch.clientY;
    touch = undefined;
    if (Math.abs(x) > 45 && Math.abs(x) > 1.5 * Math.abs(y)) go(x < 0 ? at + 1 : at - 1);
  }, { passive: true });

  function mode(name) {
    inspect(steps.findIndex(step => step.dataset.mode === name));
  }
  for (const button of vibe.querySelectorAll("[data-vibe]")) {
    button.onclick = () => {
      mode(button.dataset.vibe);
      if (button.dataset.vibe === "dock") orb.focus({ preventScroll: true });
    };
  }
  orb.oncontextmenu = event => {
    event.preventDefault();
    mode("menu");
    vibe.querySelector(".orb-menu button").focus({ preventScroll: true });
  };
  sound.onclick = () => {
    const on = sound.ariaPressed !== "true";
    sound.ariaPressed = String(on);
    sound.textContent = on ? "Sound on" : "Sound off";
    if (on && vibe.dataset.mode === "end") mode("full");
    else if (on && tour.classList.contains("paused")) inspect();
    else updateSound();
  };

  link.hidden = tour.hidden = false;
  function openTour(startChapter = 0, stop = -1) {
    linkActive = true;
    playing = !reduced.matches;
    tour.classList.remove("paused");
    if (stop >= 0) {
      inspect(stop);
    } else if (startChapter > 0 && startChapter < pills.length) {
      jump(startChapter);
    } else {
      show(0);
    }
    theater(true);
  }
  link.onclick = event => {
    event.preventDefault();
    openTour(0);
  };
  for (const highlight of document.querySelectorAll(".highlights a")) {
    const chapter = pills.findIndex(pill => highlight.hash === "#tour/" + pill.dataset.slug);
    if (chapter < 0) continue;
    highlight.onclick = event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openTour(chapter);
    };
  }
  function openFromHash() {
    const raw = location.hash.slice(1).toLowerCase();
    if (raw !== "tour" && !raw.startsWith("tour/")) {
      linkActive = false;
      return;
    }
    // The standalone Sortie chapter replaces the old Computer Use still.
    const [, chapterSlug, stopSlug] = (raw === "tour/computer-use/sortie-vm-stats" ? "tour/sortie" : raw).split("/");
    let targetChapter = pills.findIndex(pill => pill.dataset.slug === chapterSlug);
    if (targetChapter < 0 && chapterSlug && !stopSlug) {
      targetChapter = pills.findIndex(pill => pill.dataset.slug.includes(chapterSlug));
    }
    const targetStep = targetChapter < 0 || !stopSlug ? -1 : steps.findIndex(step =>
      stories[targetChapter].contains(step) && step.dataset.slug === stopSlug);
    tour.scrollIntoView({ behavior: "instant" });
    openTour(Math.max(0, targetChapter), targetStep);
  }
  window.addEventListener("hashchange", openFromHash);
  reduced.addEventListener("change", () => {
    if (reduced.matches && playing) toggle();
    else sync();
  });
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(tour.querySelector(".player"));
  show(0);
  openFromHash();
})();
