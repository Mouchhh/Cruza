// Séances : même page d'arrivée que Match et Bilans. En haut, la prochaine séance de l'agenda
// (« Préparer / Ouvrir la séance ») ; dessous, « Mes séances » avec des filtres simples.
// Les cartes restent celles de training-wizard.js (Ouvrir, Supprimer, Dupliquer & dater).
document.addEventListener("DOMContentLoaded", () => {
  const page = $("training-library-page"),
    // La ligne de recherche (.mc-search-row) est créée plus tard par mobile-comfort.js : on se place après le titre.
    heading = page?.querySelector(".training-step-heading");
  if (!page || !heading) return;
  const today = () => homeClubNow().day;
  const kindOf = (session) => (session.libraryOnly ? "unplanned" : session.date >= today() ? "upcoming" : "past");
  let filter = null;

  // Séances de l'agenda (jours habituels) des deux prochaines semaines qui n'ont pas encore de contenu.
  function toPrepare() {
    const day = today();
    try {
      return agendaCalendarAllEvents({ from: day, to: agendaCalendarAdd(day, 13) })
        .filter((e) => e.kind === "training" && !e.session && e.date >= day)
        .sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
    } catch {
      return [];
    }
  }

  const shelf = el("section", "animation-shelf training-shelf");
  shelf.id = "training-shelf";
  const banner = el("div", "animation-shelf-banner"),
    bannerText = el("div", "animation-shelf-banner-text"),
    bannerActions = el("div", "match-shelf-banner-actions");
  banner.append(bannerText, bannerActions);
  const chips = el("div", "animation-shelf-filters");
  chips.setAttribute("role", "group");
  chips.setAttribute("aria-label", "Filtrer les séances");
  const createRow = el("div", "training-create-row");
  shelf.append(banner, createRow, chips); // les filtres rejoignent « Mes séances » (training-passe1.js)
  heading.after(shelf);

  function paintBanner() {
    let next = null;
    try {
      next = trainingAgendaNext();
    } catch {
      next = null;
    }
    bannerText.replaceChildren(el("p", "eyebrow", next ? "PROCHAINE SÉANCE" : "SÉANCE"));
    bannerActions.replaceChildren();
    const create = (label, cls) => {
      const button = el("button", cls, label);
      button.type = "button";
      button.onclick = () => $("training-create-session")?.click();
      return button;
    };
    createRow.replaceChildren();
    if (!next) {
      bannerText.append(el("h1", "", "Aucune séance prévue dans l’agenda"), el("p", "", "Créez votre séance en quelques touches."));
      bannerActions.append(create("+ Créer une séance", "primary"));
      return;
    }
    bannerText.append(
      el("h1", "", next.session?.title || next.title || "Entraînement"),
      el("p", "", [trainingDateClair(next.date, next.time), next.session ? "Séance prête" : ""].filter(Boolean).join(" · ")),
    );
    const open = el("button", "primary", next.session ? "Ouvrir la séance" : "Préparer la séance");
    open.type = "button";
    open.onclick = () => trainingAgendaOpen(next);
    bannerActions.append(open);
    createRow.append(create("+ Séance en plus, hors agenda", "export training-create-other"));
  }
  function paintChips(todo) {
    const count = (key) => (key === "todo" ? todo.length : trainingLibrary.filter((s) => key === "all" || kindOf(s) === key).length + (key === "all" ? todo.length : 0));
    // Par défaut : les séances à venir, sinon tout (pour ne jamais arriver sur une liste vide).
    if (!filter) filter = "all"; // « Mes séances » montre tout ; les séances de l'agenda à préparer sont listées au-dessus.
    chips.replaceChildren();
    for (const [key, label] of [
      ["upcoming", "À venir"],
      ["todo", "À préparer"],
      ["past", "Passées"],
      ["unplanned", "Non planifiées"],
      ["all", "Toutes"],
    ]) {
      const n = key === "upcoming" ? count("upcoming") + todo.length : count(key),
        chip = el("button", "animation-shelf-chip", label + " · " + n);
      chip.type = "button";
      chip.classList.toggle("is-empty", !n);
      chip.setAttribute("aria-pressed", String(key === filter));
      chip.onclick = () => {
        filter = key;
        renderTrainingLibrary();
      };
      chips.append(chip);
    }
  }
  window.trainingShelfFilter = (session) => !filter || filter === "all" || (filter !== "todo" && kindOf(session) === filter);
  // Après les cartes enregistrées : les séances de l'agenda à préparer (dans « À venir », « À préparer » et « Toutes »).
  window.trainingShelfAfter = (list, shown) => {
    const todo = toPrepare();
    paintBanner();
    paintChips(todo);
    if (!["upcoming", "todo", "all"].includes(filter) || !todo.length) return false;
    if (!shown) list.replaceChildren();
    const section = el("section", "training-session-sector training-shelf-todo"),
      heading = el("h3", "", "À préparer · 2 prochaines semaines");
    heading.append(el("span", "", String(todo.length)));
    section.append(heading);
    for (const event of todo) {
      const card = el("article", "training-saved-card training-shelf-todo-card"),
        text = el("div"),
        prepare = el("button", "primary", "Préparer la séance");
      text.append(el("strong", "", event.title || "Entraînement"), el("p", "", trainingDateClair(event.date, event.time)));
      prepare.type = "button";
      prepare.onclick = () => trainingAgendaOpen(event);
      card.append(text, prepare);
      section.append(card);
    }
    list.prepend(section);
    return true;
  };
  renderTrainingLibrary();
});
