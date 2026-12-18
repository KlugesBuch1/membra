try {
  if (localStorage.getItem("membra:theme") === "light") {
    document.documentElement.dataset.theme = "light";
    var themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute("content", "#f6f6f3");
  }
} catch (error) {
  // Dark is the default when storage is unavailable.
}
