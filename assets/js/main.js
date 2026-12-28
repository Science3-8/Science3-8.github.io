
const root = document.documentElement;
const toggle = document.getElementById("themeToggle");

// 保存されたテーマを読み込む
const savedTheme = localStorage.getItem("science3-8-theme");

if (savedTheme === "light") {
  root.dataset.theme = "light";
}

// ボタン表示を更新
function updateThemeIcon() {
  const isLight = root.dataset.theme === "light";
  toggle.textContent = isLight ? "☾" : "☼";
  toggle.setAttribute(
    "aria-label",
    isLight ? "ダークモードに切替" : "ライトモードに切替"
  );
}

updateThemeIcon();

// テーマ切替
toggle.addEventListener("click", () => {
  const isLight = root.dataset.theme === "light";

  if (isLight) {
    delete root.dataset.theme;
    localStorage.setItem("science3-8-theme", "dark");
  } else {
    root.dataset.theme = "light";
    localStorage.setItem("science3-8-theme", "light");
  }

  updateThemeIcon();
});

// 年表示を自動更新
document.getElementById("year").textContent =
  new Date().getFullYear();
