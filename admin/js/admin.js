
(() => {
  const select = document.getElementById("file-select");
  const status = document.getElementById("editor-status");
  const code = document.getElementById("editor-preview-code");

  const snippets = {
    sample: "<!-- Sample HTML source will be connected later. -->",
    test: "<!-- Test HTML source will be connected later. -->"
  };

  function choose(value) {
    code.textContent = snippets[value];
    status.textContent =
      `Selected: ${value}/index.html · source not connected`;
  }

  select?.addEventListener("change", () => {
    choose(select.value);
  });

  document.querySelectorAll("[data-open-editor]").forEach(button => {
    button.addEventListener("click", () => {
      select.value = button.dataset.openEditor;
      choose(select.value);
      document.getElementById("editor").scrollIntoView({
        behavior: "smooth"
      });
    });
  });
})();
