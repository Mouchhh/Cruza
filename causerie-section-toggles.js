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
    // Un vrai bouton « interrupteur » (role=switch) avec des classes à lui, pour ne pas subir les styles des champs du site.
    const box = el("button", "cst");
    box.type = "button";
    box.setAttribute("role", "switch");
    box.setAttribute("aria-label", "Afficher « " + name + " » dans la causerie");
    const track = el("span", "cst-track"), knob = el("span", "cst-knob"), text = el("span", "cst-text", "Dans la causerie");
    track.append(knob);
    box.append(track, text);
    section.prepend(box);
    box.onclick = () => {
      const hidden = hiddenSet(), on = box.getAttribute("aria-checked") === "true";
      if (on) hidden.add(key); else hidden.delete(key);
      updateMatchPreparation("hiddenSlides", [...hidden].join(","));
    };
    toggles.push({ section, key, box });
  }
  function paint() {
    const hidden = hiddenSet();
    for (const { section, key, box } of toggles) {
      const on = !hidden.has(key);
      box.setAttribute("aria-checked", String(on));
      box.querySelector(".cst-text").textContent = on ? "Dans la causerie" : "Pas dans la causerie";
      section.classList.toggle("section-off", !on);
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
