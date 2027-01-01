// Commands and checksums remain selectable without a clipboard or JavaScript.
for (const box of document.querySelectorAll(".command")) {
  const code = box.querySelector("code");
  if (!code || box.querySelector("[data-copy]")) continue;
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Copy";
  button.dataset.copy = "";
  button.setAttribute("aria-live", "polite");
  box.append(button);
}

const feedback = new WeakMap();
document.addEventListener("click", async event => {
  const button = event.target.closest("button[data-copy]");
  if (!button) return;
  const code = button.parentElement.querySelector("code");
  const value = button.dataset.copy || code?.textContent;
  if (!value) return;

  const previous = feedback.get(button);
  clearTimeout(previous?.reset);
  const state = { label: previous?.label ?? button.textContent };
  feedback.set(button, state);

  let copied = false;
  try {
    await navigator.clipboard.writeText(value);
    copied = true;
  } catch {
    // Clipboard access may be blocked, for example on an HTTP preview.
  }
  if (feedback.get(button) !== state || !button.isConnected) return;

  if (copied) {
    button.textContent = "Copied";
  } else {
    const selection = getSelection();
    if (code && selection) {
      selection.selectAllChildren(code);
      button.textContent = "Text selected";
    } else {
      button.textContent = "Copy failed";
    }
  }
  state.reset = setTimeout(() => {
    button.textContent = state.label;
    feedback.delete(button);
  }, 2000);
});
