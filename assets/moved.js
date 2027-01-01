// Sections that moved to /features/ can still be reached by their old address on the home page.
if (document.currentScript.dataset.moved.split(" ").includes(location.hash.slice(1))) {
  location.replace(`features/${location.hash}`);
}
