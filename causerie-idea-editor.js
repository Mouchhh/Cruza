// Causerie : des cases « idée » avec sous-cases « détail », à la place d'un grand champ de texte.
// Le texte enregistré reste le même (une idée par ligne, ses détails en dessous, précédés de « - »),
// donc les anciennes causeries, la synchronisation et le PowerPoint continuent de fonctionner.
document.addEventListener("DOMContentLoaded", () => {
  const MAX_IDEAS = 12, MAX_SUBS = 6;
  const SUB = /^\s*[-–•]\s+|^\s{2,}/;
  const nativeValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");

  function parse(value) {
    const ideas = [];
    for (const raw of String(value || "").replace(/\r/g, "").split("\n")) {
      if (!raw.trim()) continue;
      const text = raw.replace(/^\s*[-–•]\s+/, "").trim();
      if (SUB.test(raw) && ideas.length) ideas[ideas.length - 1].subs.push(text);
      else ideas.push({ text, subs: [] });
    }
    return ideas.length ? ideas : [{ text: "", subs: [] }];
  }
  const serialize = ideas =>
    ideas.filter(i => i.text.trim() || i.subs.some(s => s.trim()))
      .map(i => [i.text.trim() || "…", ...i.subs.filter(s => s.trim()).map(s => "- " + s.trim())].join("\n"))
      .join("\n");

  function enhance(textarea, { idea = "Une idée", detail = "Un détail (facultatif)", add = "Ajouter une idée", label = "" } = {}) {
    if (!textarea || textarea.dataset.ideaEditor) return;
    textarea.dataset.ideaEditor = "1";
    const host = el("div", "idea-editor");
    host.setAttribute("role", "group");
    if (label) host.setAttribute("aria-label", label);
    const status = el("p", "hint idea-editor-status");
    status.setAttribute("role", "status");
    let ideas = parse(textarea.value), lastWritten = serialize(ideas), focusAfter = null;
    const limit = textarea.maxLength > 0 ? textarea.maxLength : 4000;

    function commit() {
      const text = serialize(ideas);
      if (text.length > limit) {
        status.textContent = "Texte trop long : raccourcissez une idée ou supprimez-en une.";
        return;
      }
      status.textContent = "";
      lastWritten = text;
      nativeValue.set.call(textarea, text);
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    }
    function paint() {
      host.replaceChildren();
      ideas.forEach((item, i) => {
        const card = el("div", "idea-card");
        const row = el("div", "idea-row");
        const main = el("input", "idea-main");
        main.type = "text";
        main.maxLength = 300;
        main.value = item.text === "…" ? "" : item.text;
        main.placeholder = i === 0 ? "Ex. " + idea : "Une autre idée";
        main.setAttribute("aria-label", "Idée " + (i + 1));
        main.oninput = () => { item.text = main.value; commit(); };
        main.onkeydown = e => {
          if (e.key === "Enter") { e.preventDefault(); if (ideas.length < MAX_IDEAS) { ideas.splice(i + 1, 0, { text: "", subs: [] }); focusAfter = [i + 1, -1]; paint(); } }
          else if (e.key === "Backspace" && !main.value && !item.subs.length && ideas.length > 1) { e.preventDefault(); ideas.splice(i, 1); focusAfter = [Math.max(0, i - 1), -1]; paint(); commit(); }
        };
        const addDetail = el("button", "idea-detail-add", "＋ Détail");
        addDetail.type = "button";
        addDetail.setAttribute("aria-label", "Ajouter un détail à l'idée " + (i + 1));
        addDetail.hidden = item.subs.length >= MAX_SUBS;
        addDetail.onclick = () => { item.subs.push(""); focusAfter = [i, item.subs.length - 1]; paint(); };
        const remove = el("button", "idea-remove", "×");
        remove.type = "button";
        remove.setAttribute("aria-label", "Supprimer l'idée " + (i + 1));
        remove.onclick = () => { ideas.splice(i, 1); if (!ideas.length) ideas.push({ text: "", subs: [] }); paint(); commit(); };
        row.append(main, addDetail, remove);
        card.append(row);
        item.subs.forEach((sub, k) => {
          const line = el("div", "idea-sub");
          line.append(el("span", "idea-sub-mark", "↳"));
          const input = el("input", "idea-sub-input");
          input.type = "text";
          input.maxLength = 300;
          input.value = sub;
          input.placeholder = k === 0 ? "Ex. " + detail : "Un autre détail";
          input.setAttribute("aria-label", "Détail " + (k + 1) + " de l'idée " + (i + 1));
          input.oninput = () => { item.subs[k] = input.value; commit(); };
          input.onkeydown = e => {
            if (e.key === "Enter") { e.preventDefault(); if (item.subs.length < MAX_SUBS) { item.subs.splice(k + 1, 0, ""); focusAfter = [i, k + 1]; paint(); } }
            else if (e.key === "Backspace" && !input.value) { e.preventDefault(); item.subs.splice(k, 1); focusAfter = [i, k - 1]; paint(); commit(); }
          };
          const del = el("button", "idea-remove", "×");
          del.type = "button";
          del.setAttribute("aria-label", "Supprimer ce détail");
          del.onclick = () => { item.subs.splice(k, 1); paint(); commit(); };
          line.append(input, del);
          card.append(line);
        });
        host.append(card);
      });
      const addIdea = el("button", "idea-add", "＋ " + add);
      addIdea.type = "button";
      addIdea.hidden = ideas.length >= MAX_IDEAS;
      addIdea.onclick = () => { ideas.push({ text: "", subs: [] }); focusAfter = [ideas.length - 1, -1]; paint(); };
      host.append(addIdea, status);
      if (focusAfter) {
        const [i, k] = focusAfter;
        focusAfter = null;
        const target = k < 0 ? host.querySelectorAll(".idea-card")[i]?.querySelector(".idea-main") : host.querySelectorAll(".idea-card")[i]?.querySelectorAll(".idea-sub-input")[k];
        target?.focus();
      }
    }
    // Quand l'application remplit le champ (ouverture d'une autre causerie…), les cases suivent.
    Object.defineProperty(textarea, "value", {
      configurable: true,
      get() { return nativeValue.get.call(this); },
      set(v) {
        nativeValue.set.call(this, v);
        if (String(v) !== lastWritten) { ideas = parse(v); lastWritten = serialize(ideas); paint(); }
      },
    });
    textarea.hidden = true;
    textarea.style.display = "none";
    const wrapper = textarea.closest("label");
    (wrapper || textarea).after(host);
    paint();
  }

  const clean = document.getElementById("task-causerie");
  if (!clean) return;
  const plans = {
    context: { idea: "Terrain synthétique", detail: "Prévoir des crampons moulés", label: "Contexte du match" },
    opponent: { idea: "Joue en 4-4-2", detail: "Ferme l'axe, joue long sur l'attaquant", label: "Information adversaire" },
    defensive: { idea: "Bloc médian compact", detail: "Fermer l'axe, orienter vers l'extérieur", label: "Animation défensive" },
    offensive: { idea: "Sortie de balle propre", detail: "Latéraux hauts, passes dans l'axe", label: "Animation offensive" },
    offDef: { idea: "Réaction à la perte de balle", detail: "7 secondes : tout le monde avance", label: "Transition OFF / DEF" },
    defOff: { idea: "Première passe vers l'avant", detail: "Attaquer l'espace dans le dos", label: "Transition DEF / OFF" },
    setPiecesAgainst: { idea: "Marquage individuel sur corner", detail: "Deux joueurs restent à la zone", label: "CPA défensifs" },
    setPiecesFor: { idea: "Corner au premier poteau", detail: "Schéma n°2, deuxième ballon à la limite", label: "CPA offensifs" },
  };
  enhance(document.getElementById("match-plan-context"), plans.context);
  enhance(document.getElementById("match-plan-opponent"), plans.opponent);
  const groupPlans = {
    "Dernier match": { idea: "Victoire 2-1 à l'extérieur", detail: "Bonne réaction en seconde période", label: "Dernier match" },
    "Semaine d’entraînement": { idea: "Séances sur la sortie de balle", detail: "Jeudi : jeu de position", label: "Semaine d’entraînement" },
    "Dynamique du groupe": { idea: "Groupe soudé, bonne ambiance", detail: "Deux blessés de retour cette semaine", label: "Dynamique du groupe" },
  };
  for (const [title, config] of Object.entries(groupPlans)) enhance(clean.querySelector('[aria-label="' + title + '"]'), config);
  const phases = () => {
    for (const card of clean.querySelectorAll(".causerie-clean-card")) {
      const area = card.querySelector("textarea"), key = card.dataset.phase;
      if (area && plans[key]) enhance(area, plans[key]);
    }
  };
  phases();
  // Les cartes des phases sont recréées par moments : on les re-vérifie.
  document.addEventListener("causerie:options-rendered", phases);
});
