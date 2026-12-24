// Runs before first paint so a saved look does not flash. src/lib/theme.ts takes over after load.
try {
  if (localStorage.getItem("membra:theme") === "light") document.documentElement.dataset.theme = "light";
  var design = localStorage.getItem("membra:design");
  if (design) document.documentElement.dataset.design = design;
} catch (error) {
  // The defaults on <html> apply when storage is unavailable.
}
