
(() => {
  const root = document.documentElement;
  const saved = localStorage.getItem("s3-theme");

  if (saved === "light" || saved === "dark") {
    root.dataset.theme = saved;
  }

  const toggle = document.getElementById("theme-toggle");

  toggle?.addEventListener("click", () => {
    const next =
      root.dataset.theme === "dark" ? "light" : "dark";

    root.dataset.theme = next;
    localStorage.setItem("s3-theme", next);
  });

  const year = document.getElementById("year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }
})();
