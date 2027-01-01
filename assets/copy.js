// Adds a copy button to every command. Without JavaScript the text can still be selected.
for (const box of document.querySelectorAll(".command")) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Copy";
  button.setAttribute("aria-live", "polite");
  let reset;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(box.querySelector("code").textContent);
      button.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(box.querySelector("code"));
      button.textContent = "Press Ctrl+C";
    }
    clearTimeout(reset);
    reset = setTimeout(() => (button.textContent = "Copy"), 2000);
  });
  box.append(button);
}
