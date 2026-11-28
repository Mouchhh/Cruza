// Causerie : chaque partie a un interrupteur « Dans la causerie » (le PowerPoint saute les parties décochées).
// La liste des parties masquées est enregistrée avec la préparation du match (matchPreparation.hiddenSlides).
document.addEventListener("DOMContentLoaded", () => {
  const root = document.getElementById("task-causerie");
  if (!root) return;
  const SECTIONS = [
    [".causerie-clean-context:not(.causerie-clean-group)", "context", "Contexte"],
    [".causerie-clean-group", "group", "Dernier match & semaine d’entraînement"],
    [".causerie-clean-opponent", "opponent", "Adversaire"],
    [".causerie-clean-objectives", "objectives", "Nos idées fortes"],
    ['.causerie-clean-card[data-phase="defensive"]', "defensive", "Animation défensive"],
    ['.causerie-clean-card[data-phase="offDef"]', "offDef", "Transition OFF / DEF"],
    ['.causerie-clean-card[data-phase="offensive"]', "offensive", "Animation offensive"],
    ['.causerie-clean-card[data-phase="defOff"]', "defOff", "Transition DEF / OFF"],
    ['.causerie-clean-card[data-phase="setPiecesAgainst"]', "setPiecesAgainst", "CPA défensifs"],
    ['.causerie-clean-card[data-phase="setPiecesFor"]', "setPiecesFor", "CPA offensifs"],
    ['.causerie-clean-card[data-phase="closingMessage"]', "closing", "Mot d’ordre final"],
  ];
  const hiddenSet = () => new Set(String((typeof state !== "undefined" && state.matchPreparation?.hiddenSlides) || "").split(",").map(t => t.trim()).filter(Boolean));
  const toggles = [];
  for (const [selector, key, name] of SECTIONS) {
    const section = root.querySelector(selector);
    if (!section) continue;
    section.classList.add("has-section-toggle");
    const label = el("label", "section-toggle");
    const box = el("input");
    box.type = "checkbox";
    box.setAttribute("role", "switch");
    box.setAttribute("aria-label", "Afficher « " + name + " » dans la causerie");
    label.append(box, el("span", "section-toggle-track"), el("span", "section-toggle-text", "Dans la causerie"));
    section.prepend(label);
    box.onchange = () => {
      const hidden = hiddenSet();
      if (box.checked) hidden.delete(key); else hidden.add(key);
      updateMatchPreparation("hiddenSlides", [...hidden].join(","));
    };
    toggles.push({ section, key, box });
  }
  function paint() {
    const hidden = hiddenSet();
    for (const { section, key, box } of toggles) {
      box.checked = !hidden.has(key);
      section.classList.toggle("section-off", hidden.has(key));
    }
  }
  const previous = renderMatchPreparation;
  renderMatchPreparation = function (...args) {
    const result = previous.apply(this, args);
    paint();
    return result;
  };
  paint();
});
