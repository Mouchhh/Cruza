// Match : page d'arrivée comme l'onglet Animations. En haut, le prochain match de l'agenda et
// « Préparer la causerie » ; dessous, « Mes causeries ». Ouvrir une causerie mène à l'éditeur habituel
// (Composition → Causerie) avec « ← Toutes mes causeries ». Aucune donnée déplacée : mêmes documents.
document.addEventListener("DOMContentLoaded", () => {
  const body = document.body,
    flow = $("terrain-flow"),
    pitchButton = $("view-pitch");
  if (!flow || !pitchButton) return;
  const otherViews = ["home-mode", "training-mode", "reports-mode", "coach-agenda-mode", "club-network-mode", "resources-mode", "squad-mode", "simple-mode"];
  const inMatch = () => !otherViews.some((c) => body.classList.contains(c));
  let listing = false;
  const sync = () => body.classList.toggle("match-list", listing && inMatch());
  new MutationObserver(() => {
    sync();
    // L'ancien pavé « Causerie enregistrée » est retiré : une causerie validée ouverte par l'agenda ou l'Accueil
    // passe en « Relire / modifier » au lieu d'afficher une page vide.
    if (!listing && inMatch() && body.classList.contains("document-completed-causerie")) documentCompletionBeginEdit("causerie");
  }).observe(body, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("document-completed", (event) => {
    if (event.detail?.kind === "causerie") showList();
  });
  function showList() {
    listing = true;
    paint();
    sync();
    window.scrollTo({ top: 0 });
  }
  function showEditor() {
    listing = false;
    sync();
    paintBar();
  }
  // Le bouton « Match » du menu ouvre la page d'arrivée, sans la question « Voulez-vous ouvrir… ? ».
  document.addEventListener(
    "click",
    (event) => {
      if (!event.isTrusted || !event.target.closest("#view-pitch")) return;
      if (!workspaceNavigationCanLeave()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.workspaceMenus?.close();
      documentEntry.perform(() =>
        workspaceNavigation.run("view-pitch", () => {
          activateTerrainBoard("composition");
          workspaceFlows.terrain.go(0);
        }),
      );
      showList();
    },
    true,
  );
  // Tout autre chemin vers Match (agenda, Accueil, Nouveau match, ouverture d'un document) va à l'éditeur.
  pitchButton.addEventListener("click", (event) => {
    if (!event.isTrusted) showEditor();
  });

  const dateLabel = (day, options = { weekday: "short", day: "numeric", month: "short" }) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day || "") ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options }).format(new Date(day + "T12:00:00Z")) : "Date à préciser";
  const norm = (v) => String(v || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  // Le champ « adversaire » sert souvent de notes (« 3e du classement… ») : on lit d'abord l'intitulé du match.
  const opponentOf = (board) => {
    const p = board.matchPreparation || {},
      own = [board.team, typeof clubDisplayName === "function" ? clubDisplayName() : ""].map(norm).filter(Boolean),
      label = String(p.match || board.title || "").split("\n")[0].replace(/\s*\(\d{2}\/\d{2}\/\d{4}\)\s*$/, "").trim(),
      parts = label.split(/\s+(?:–|—|-|\/|×|x|vs\.?)\s+/i).map((t) => t.trim()).filter(Boolean),
      other = parts.length > 1 ? parts.find((t) => !own.includes(norm(t))) : "";
    return other || (parts.length === 1 ? parts[0] : "") || String(p.opponent || "").split("\n")[0].trim() || "Match sans adversaire";
  };
  const eventOpponent = (event) => {
    const f = event.fff;
    // Import FFF : « opponent », ou domicile/extérieur, ou seulement un titre (CSV).
    const fromFixture = f && (f.opponent || (f.home && f.away ? (f.home === f.team ? f.away : f.home) : "") || f.title);
    return fromFixture || String(event.title || "").split(" / ").pop() || "Match";
  };
  const completed = (board) => typeof documentCompletionIsCompleted === "function" && documentCompletionIsCompleted("causerie", board);
  function causeries() {
    const rows = saves.map((s) => s.state).filter((s) => causerieArchiveValid(s) && s.documentId);
    const draft = getCompositionBoard();
    // Le brouillon ouvert, pas encore enregistré, apparaît aussi : sinon on ne le retrouve pas.
    if (draft?.documentId && !rows.some((r) => r.documentId === draft.documentId) && (documentEntryMeaningful("causerie", draft) || draft.matchPreparation?.date || draft.matchPreparation?.opponent)) rows.push(draft);
    return rows.sort((a, b) => (b.matchPreparation?.date || "").localeCompare(a.matchPreparation?.date || ""));
  }
  // Même chemin que l'ancien « Relire / modifier » : la causerie s'ouvre modifiable, à l'étape Causerie.
  function open(board) {
    if (documentCompletionOpen("causerie", board) !== false) {
      documentEntry.accept("causerie");
      showEditor();
    }
  }

  // ---------- Page d'arrivée ----------
  const panel = el("section", "animation-shelf match-shelf");
  panel.id = "match-shelf";
  panel.setAttribute("aria-labelledby", "match-shelf-title");
  const banner = el("div", "animation-shelf-banner"),
    bannerText = el("div", "animation-shelf-banner-text"),
    bannerActions = el("div", "match-shelf-banner-actions");
  banner.append(bannerText, bannerActions);
  const title = el("h2", "", "Mes causeries");
  title.id = "match-shelf-title";
  let filter = "upcoming";
  const chips = el("div", "animation-shelf-filters");
  chips.setAttribute("role", "group");
  chips.setAttribute("aria-label", "Filtrer les causeries");
  const count = el("p", "hint animation-shelf-count"),
    list = el("div", "animation-shelf-list"),
    loose = el("button", "export match-shelf-loose", "+ Causerie pour un match absent de l’agenda");
  loose.type = "button";
  loose.onclick = () => {
    if (startBlankMatch() !== false) showEditor();
  };
  const invites=el("button","primary","Convocations");
  invites.type="button";
  invites.onclick=()=>window.openCruzaInvites();
  panel.append(banner,invites,title,chips,count,list,loose);
  flow.before(panel);

  function paintBanner() {
    let match = null;
    try {
      match = homeWidgetsSnapshot().match;
    } catch {
      match = null;
    }
    bannerText.replaceChildren(el("p", "eyebrow", "PROCHAIN MATCH · AGENDA"));
    bannerActions.replaceChildren();
    if (!match) {
      bannerText.append(el("h1", "", "Aucun match à venir"), el("p", "", "Ajoutez vos matchs dans l’agenda : la causerie se prépare ensuite en un clic."));
      const agenda = el("button", "primary", "Ouvrir l’agenda");
      agenda.type = "button";
      agenda.onclick = () => workspaceNavigation.run("view-coach-agenda", () => workspaceFlows.agenda.go(1));
      bannerActions.append(agenda);
      return;
    }
    const f = match.fff,
      opponent = eventOpponent(match),
      home = f ? f.home === f.team : null;
    let board = null;
    try {
      board = agendaEventBoard(match);
    } catch {
      board = null;
    }
    bannerText.append(
      el("h1", "", f ? opponent : board ? opponentOf(board) : opponent || "Prochain match"),
      el("p", "", [dateLabel(match.date, { weekday: "long", day: "numeric", month: "long" }), match.time, home === null ? "" : home ? "Domicile" : "Extérieur"].filter(Boolean).join(" · ")),
    );
    const prepare = el("button", "primary", board ? (completed(board) ? "Ouvrir la causerie" : "Reprendre la causerie") : "Préparer la causerie");
    prepare.type = "button";
    prepare.onclick = () => {
      if (board) return open(board);
      showEditor();
      match.open?.();
    };
    bannerActions.append(prepare);
  }
  // Matchs à venir de l'agenda qui n'ont pas encore de causerie.
  function toPrepare(today) {
    let events = [];
    try {
      events = agendaCalendarAllEvents({ from: today, to: agendaCalendarAdd(today, 180) }).filter((e) => e.kind === "match" && e.date >= today);
    } catch {
      events = [];
    }
    return events.filter((e) => {
      try {
        return !agendaEventBoard(e);
      } catch {
        return true;
      }
    });
  }
  function prepare(event) {
    showEditor();
    if (typeof agendaEventCauserie === "function") agendaEventCauserie(event, event.date);
    else event.open?.();
  }
  function paint() {
    paintBanner();
    const today = homeClubNow().day,
      todo = toPrepare(today),
      rows = causeries(),
      upcoming = (b) => !b.matchPreparation?.date || b.matchPreparation.date >= today;
    chips.replaceChildren();
    for (const [key, label, test, extra] of [
      ["upcoming", "À venir", upcoming, todo.length],
      ["todo", "À préparer", () => false, todo.length],
      ["past", "Passées", (b) => !upcoming(b), 0],
      ["all", "Toutes", () => true, todo.length],
    ]) {
      const n = rows.filter(test).length + extra,
        chip = el("button", "animation-shelf-chip", label + " · " + n);
      chip.type = "button";
      chip.classList.toggle("is-empty", !n);
      chip.setAttribute("aria-pressed", String(key === filter));
      chip.onclick = () => {
        filter = key;
        paint();
      };
      chips.append(chip);
    }
    const shown = filter === "todo" ? [] : rows.filter((b) => filter === "all" || (filter === "upcoming" ? upcoming(b) : !upcoming(b))),
      planned = ["upcoming", "todo", "all"].includes(filter) ? todo : [];
    count.textContent = shown.length + planned.length + " match" + (shown.length + planned.length > 1 ? "s" : "");
    list.replaceChildren();
    for (const event of planned) {
      const row = el("article", "animation-shelf-row match-shelf-row"),
        action = el("button", "primary", "Préparer la causerie");
      row.dataset.phase = "todo";
      action.type = "button";
      action.setAttribute("aria-label", "Préparer la causerie · " + eventOpponent(event));
      action.onclick = () => prepare(event);
      row.append(el("strong", "", eventOpponent(event)), el("p", "match-shelf-meta", [dateLabel(event.date), event.time, "Agenda"].filter(Boolean).join(" · ")), el("span", "match-shelf-status is-todo", "À préparer"), action);
      list.append(row);
    }
    for (const board of shown) {
      const done = completed(board),
        row = el("article", "animation-shelf-row match-shelf-row");
      row.dataset.phase = done ? "done" : "open";
      const name = el("strong", "", opponentOf(board)),
        meta = el("p", "match-shelf-meta", [dateLabel(board.matchPreparation?.date), board.category || board.team].filter(Boolean).join(" · ")),
        status = el("span", "match-shelf-status " + (done ? "is-done" : "is-open"), done ? "✓ Validée" : board === getCompositionBoard() && !saves.some((s) => s.state.documentId === board.documentId) ? "Brouillon" : "En cours");
      const openButton = el("button", "primary", done ? "Ouvrir" : "Reprendre");
      openButton.type = "button";
      openButton.setAttribute("aria-label", (done ? "Ouvrir" : "Reprendre") + " la causerie " + opponentOf(board));
      openButton.onclick = () => open(board);
      row.append(name, meta, status, openButton);
      list.append(row);
    }
    if (!shown.length && !planned.length)
      list.append(el("p", "hint", filter === "past" ? "Aucune causerie passée." : "Aucun match à venir : ajoutez vos matchs dans l’agenda."));
  }

  // ---------- Barre de l'éditeur ----------
  const bar = el("div", "match-editor-bar"),
    back = el("button", "export", "← Toutes mes causeries"),
    current = el("strong", "animation-editor-current");
  back.type = "button";
  back.onclick = () => {
    if (workspaceNavigationCanLeave()) showList();
  };
  bar.append(back, current);
  flow.before(bar);
  function paintBar() {
    const board = getCompositionBoard();
    current.textContent = "Causerie : " + opponentOf(board) + " · " + dateLabel(board.matchPreparation?.date);
  }
  const savesBefore = renderSaves;
  renderSaves = function (...args) {
    const value = savesBefore.apply(this, args);
    if (listing) paint();
    paintBar();
    return value;
  };
  const renderBefore = render;
  render = function (...args) {
    const value = renderBefore.apply(this, args);
    paintBar();
    return value;
  };
  paintBar();
  window.matchShelf = { showList, showEditor };
});
