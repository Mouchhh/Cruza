// Votre effectif : le filtre des postes passe d'une rangée de pastilles à une liste « Poste » sur la ligne de la recherche.
// Les pastilles restent dans la page (cachées) : elles portent les effectifs par poste, recopiés dans les options.
(() => {
  if (typeof squadFilters === "undefined" || typeof squadPosition === "undefined" || typeof squadTools === "undefined") return;
  const names = { "": "Tous les postes", __unassigned: "Poste à préciser" };
  function paint() {
    const counts = new Map();
    for (const button of squadFilters.querySelectorAll("button[data-position]")) {
      const match = button.textContent.match(/·\s*(\d+)\s*$/);
      counts.set(button.dataset.position, match ? match[1] : null);
    }
    for (const option of squadPosition.options) {
      const label = names[option.value] || option.value, count = counts.get(option.value);
      const text = count == null ? label : label + " · " + count;
      if (option.textContent !== text) option.textContent = text;
      option.hidden = option.value === "__unassigned" && !counts.has(option.value) && squadPosition.value !== option.value;
    }
  }
  function place() {
    squadPosition.hidden = false;
    squadPosition.classList.add("squad-position-select");
    squadPosition.setAttribute("aria-label", "Poste");
    const season = document.querySelector(".squad-page .player-stats-season-filter");
    if (season && season.parentElement !== squadTools) {
      season.classList.add("squad-toolbar-season");
      const span = season.querySelector("span");
      if (span) span.textContent = "Saison";
      squadTools.insertBefore(season, squadNew.parentElement === squadTools ? squadNew : null);
    }
    document.querySelector(".squad-page")?.classList.add("squad-toolbar-ready");
    paint();
  }
  new MutationObserver(paint).observe(squadFilters, { childList: true, subtree: true, characterData: true });
  squadPosition.addEventListener("change", paint);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", place);
  else place();
  window.addEventListener("load", place);
})();
