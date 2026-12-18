// Bilans : page d'arrivée comme Match et Animations. En haut, le dernier match joué de l'agenda et
// les matchs sans bilan ; dessous, « Mes bilans ». Ouvrir un bilan mène aux 3 étapes habituelles avec
// « ← Tous mes bilans ». Aucune donnée déplacée : mêmes bilans, mêmes fonctions d'ouverture.
document.addEventListener("DOMContentLoaded", () => {
  const body = document.body,
    root = $("after-match"),
    reportsButton = $("view-reports");
  if (!root || !reportsButton) return;
  let listing = false;
  const sync = () => body.classList.toggle("report-list", listing && body.classList.contains("reports-mode"));
  new MutationObserver(() => {
    sync();
    // L'ancien pavé « Bilan enregistré » est retiré : un bilan validé ouvert passe en « Relire / modifier »
    // au lieu d'une page vide (document-completion.css masque tout le reste quand il est validé).
    if (!listing && body.classList.contains("reports-mode") && body.classList.contains("document-completed-report")) documentCompletionBeginEdit("report");
  }).observe(body, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("document-completed", (event) => {
    if (event.detail?.kind === "report") showList();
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
  // Fenêtre (avant document-entry.js, qui écoute sur document) : le bouton « Bilans » ouvre la page
  // d'arrivée, sans la question « Voulez-vous ouvrir… ? ».
  window.addEventListener(
    "click",
    (event) => {
      if (!event.isTrusted || !event.target.closest("#view-reports")) return;
      if (!workspaceNavigationCanLeave()) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      window.workspaceMenus?.close();
      documentEntry.perform(() => workspaceNavigation.run("view-reports"));
      showList();
    },
    true,
  );
  // Tout autre chemin vers Bilans (agenda, Accueil, Match, ouverture d'un bilan) va à l'éditeur.
  reportsButton.addEventListener("click", (event) => {
    if (!event.isTrusted) showEditor();
  });

  const dateLabel = (day, options = { weekday: "short", day: "numeric", month: "short" }) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day || "") ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options }).format(new Date(day + "T12:00:00Z")) : "Date à préciser";
  const eventOpponent = (event) => {
    const f = event.fff;
    if (f) return f.opponent || (f.home && f.away ? (f.home === f.team ? f.away : f.home) : "") || f.title || "Match";
    let board = null;
    try {
      board = agendaEventBoard(event);
    } catch {
      board = null;
    }
    return board?.matchPreparation?.opponent?.trim() || String(event.title || "Match").split(" / ").pop();
  };
  const reportOpponent = (report) => (report.info?.opponent || report.title || "Bilan").split("\n")[0].trim() || "Bilan";
  const completed = (report) => typeof documentCompletionIsCompleted === "function" && documentCompletionIsCompleted("report", report);
  const statusOf = (report) => (!report ? "todo" : completed(report) ? "done" : "open");
  const filled = (value) => typeof value === "string" && value.trim() !== "";
  function started(report) {
    const info = report.info || {};
    return (
      filled(info.goalsFor) || filled(info.goalsAgainst) || filled(info.halfFor) || filled(info.halfAgainst) ||
      (report.events || []).length > 0 ||
      // Minutes calculées depuis la composition : pas une saisie du coach.
      (report.players || []).some((p) => (report.minutesAuto === false && filled(p.minutes)) || filled(p.note) || filled(p.score) || filled(p.objective)) ||
      Object.values(report.ratings || {}).some((r) => filled(r?.score) || filled(r?.note)) ||
      Object.values(report.analysis || {}).some(filled) ||
      // La priorité reprise des consignes de la causerie n'est pas non plus une saisie.
      Object.entries(report.plan || {}).some(([key, value]) => filled(value) && !(key === "priority" && value === (report.preparation?.objectives || []).map((o) => o.text).join("\n")))
    );
  }
  // Les matchs joués de l'agenda (avec ou sans bilan), puis les bilans hors agenda.
  function rows() {
    let season = [];
    try {
      season = reportSeasonMatches();
    } catch {
      season = [];
    }
    const list = season.map((row) => ({ date: row.event.date, title: row.report ? reportOpponent(row.report) : eventOpponent(row.event), report: row.report || null, event: row.event }));
    const known = new Set(list.filter((r) => r.report).map((r) => r.report.id));
    const own = reportLibrary.filter((r) => reportValid(r) && !reportIsRecoveryCopy(r) && playerStatsOwns(r) && !known.has(r.id));
    // Bilan commencé mais pas encore enregistré : rattaché à son match de l'agenda s'il en a un, sinon listé à part.
    // Un brouillon où rien n'est encore saisi (bilan juste ouvert, ou rouvert vide après une suppression) ne compte pas :
    // le match reste « À faire », avec la saisie rapide.
    const draft = currentReport?.id && !reportLibrary.some((r) => r.id === currentReport.id) && started(currentReport) ? currentReport : null;
    if (draft) {
      const twin = list.find((r) => {
        if (r.report || !r.event) return false;
        try {
          if (draft.agendaSourceKey && agendaMatchKeys(r.event).includes(draft.agendaSourceKey)) return true;
        } catch {}
        return r.date === draft.info?.date && r.title.toLowerCase() === reportOpponent(draft).toLowerCase();
      });
      if (twin) {
        twin.report = draft;
        twin.title = reportOpponent(draft);
      } else if (documentEntryMeaningful("report", draft)) own.push(draft);
    }
    for (const report of own) list.push({ date: report.info.date, title: reportOpponent(report), report, event: null, training: report.eventType === "training" });
    return list.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }
  function open(row) {
    if (!row.report) {
      showEditor();
      return agendaEventReport(row.event, row.event.date);
    }
    if (documentCompletionOpen("report", row.report) !== false) {
      documentEntry.accept("report");
      showEditor();
    }
  }

  // ---------- Page d'arrivée ----------
  const panel = el("section", "animation-shelf match-shelf report-shelf");
  panel.id = "report-shelf";
  panel.setAttribute("aria-labelledby", "report-shelf-title");
  const banner = el("div", "animation-shelf-banner"),
    bannerText = el("div", "animation-shelf-banner-text"),
    bannerActions = el("div", "match-shelf-banner-actions");
  banner.append(bannerText, bannerActions);
  const title = el("h2", "", "Mes bilans");
  title.id = "report-shelf-title";
  let filter = "all";
  const chips = el("div", "animation-shelf-filters");
  chips.setAttribute("role", "group");
  chips.setAttribute("aria-label", "Filtrer les bilans");
  const count = el("p", "hint animation-shelf-count"),
    list = el("div", "animation-shelf-list"),
    loose = el("button", "export match-shelf-loose", "+ Bilan pour un match absent de l’agenda");
  loose.type = "button";
  loose.onclick = () => {
    showEditor();
    $("report-new").click();
  };
  panel.append(banner, title, chips, count, list, loose);
  // Dans #after-match : style.css masque tout le reste de la page en mode Bilans.
  root.prepend(panel);
  $("report-previous")?.parentElement?.classList.add("report-flow-footer");

  function paint() {
    const all = rows(),
      matches = all.filter((r) => !r.training),
      missing = matches.filter((r) => !r.report).length,
      last = matches.find((r) => r.event) || null;
    bannerText.replaceChildren(el("p", "eyebrow", "DERNIER MATCH JOUÉ · AGENDA"));
    bannerActions.replaceChildren();
    if (!last) {
      bannerText.append(el("h1", "", "Aucun match joué dans l’agenda"), el("p", "", "Les matchs passés de votre agenda apparaissent ici : le bilan se fait ensuite en un clic."));
      const agenda = el("button", "primary", "Ouvrir l’agenda");
      agenda.type = "button";
      agenda.onclick = () => workspaceNavigation.run("view-coach-agenda", () => workspaceFlows.agenda.go(1));
      bannerActions.append(agenda);
    } else {
      bannerText.append(el("h1", "", last.title), el("p", "", dateLabel(last.date, { weekday: "long", day: "numeric", month: "long" })));
      const state = statusOf(last.report),
        main = el("button", "primary", state === "todo" ? "Faire le bilan" : state === "open" ? "Reprendre le bilan" : "Ouvrir le bilan");
      main.type = "button";
      main.onclick = () => open(last);
      if (state === "done" && window.reportQuickEntry?.isQuick(last.report)) {
        main.textContent = "Compléter le bilan";
        main.onclick = () => window.reportQuickEntry.complete(last.report);
      }
      bannerActions.append(main);
      if (state === "todo" && window.reportQuickEntry) {
        const fast = el("button", "export", "Saisie rapide");
        fast.type = "button";
        fast.onclick = () => window.reportQuickEntry.open(last);
        bannerActions.append(fast);
      }
    }
    if (missing) {
      // Rattrapage (éducateur arrivé en cours de saison, bilans oubliés) : la liste se filtre sur « À faire ».
      const late = el("button", "export match-shelf-missing", missing + (missing > 1 ? " matchs sans bilan" : " match sans bilan") + " →");
      late.type = "button";
      late.onclick = () => {
        filter = "todo";
        paint();
        title.scrollIntoView({ block: "start", behavior: "smooth" });
      };
      bannerActions.append(late);
    }
    chips.replaceChildren();
    for (const [key, label] of [
      ["all", "Tous"],
      ["todo", "À faire"],
      ["open", "Commencés"],
      ["done", "Validés"],
    ]) {
      const n = all.filter((r) => key === "all" || statusOf(r.report) === key).length,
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
    const shown = all.filter((r) => filter === "all" || statusOf(r.report) === filter);
    count.textContent = shown.length + " bilan" + (shown.length > 1 ? "s" : "");
    list.replaceChildren();
    for (const row of shown) {
      const state = statusOf(row.report),
        card = el("article", "animation-shelf-row match-shelf-row");
      card.dataset.phase = state;
      // Saisie rapide (report-quick-entry.js) : proposée pour un match de l'agenda sans bilan,
      // en premier quand le match a plus d'une semaine (rattrapage).
      const quick = window.reportQuickEntry,
        quickDone = state === "done" && quick?.isQuick(row.report),
        status = el("span", "match-shelf-status is-" + state, state === "todo" ? "À faire" : quickDone ? "✓ Saisie rapide" : state === "done" ? "✓ Validé" : "Commencé"),
        action = el("button", "primary", state === "todo" ? "Faire le bilan" : quickDone ? "Compléter le bilan" : state === "done" ? "Ouvrir" : "Reprendre");
      action.type = "button";
      action.setAttribute("aria-label", action.textContent + " · " + row.title);
      action.onclick = () => open(row);
      const actions = el("div", "match-shelf-actions");
      if (quickDone) {
        action.className = "export";
        action.onclick = () => quick.complete(row.report);
      }
      if (state === "todo" && row.event && quick && !row.training) {
        const fast = el("button", "primary", "Saisie rapide");
        fast.type = "button";
        fast.setAttribute("aria-label", "Saisie rapide · " + row.title);
        fast.onclick = () => quick.open(row);
        action.textContent = "Bilan complet";
        action.setAttribute("aria-label", "Bilan complet · " + row.title);
        if (quick.preferQuick(row.date)) {
          action.className = "export";
          actions.append(fast, action);
        } else {
          fast.className = "export";
          actions.append(action, fast);
        }
      } else actions.append(action);
      card.append(el("strong", "", row.title), el("p", "match-shelf-meta", [dateLabel(row.date), row.training ? "Séance" : row.event ? "Agenda" : "Hors agenda"].join(" · ")), status, actions);
      list.append(card);
    }
    if (!shown.length) list.append(el("p", "hint", filter === "todo" ? "Tous les matchs joués ont leur bilan." : "Aucun bilan ici."));
  }

  // ---------- Barre de l'éditeur ----------
  const bar = el("div", "match-editor-bar report-editor-bar"),
    back = el("button", "export", "← Tous mes bilans"),
    current = el("strong", "animation-editor-current");
  back.type = "button";
  back.onclick = () => {
    if (!workspaceNavigationCanLeave()) return;
    if (typeof reportAutosaveTimer !== "undefined" && reportAutosaveTimer) flushReportDraft();
    showList();
  };
  bar.append(back, current);
  panel.after(bar);
  function paintBar() {
    // Toujours tout en haut du bilan (d'autres modules ajoutent leur bandeau en tête ensuite).
    if (root.firstElementChild !== panel) root.prepend(panel, bar);
    current.textContent = "Bilan : " + reportOpponent(currentReport) + " · " + dateLabel(currentReport?.info?.date);
  }
  const contentBefore = renderReportContent;
  renderReportContent = function (...args) {
    const value = contentBefore.apply(this, args);
    paintBar();
    return value;
  };
  const libraryBefore = renderReportLibrary;
  renderReportLibrary = function (...args) {
    const value = libraryBefore.apply(this, args);
    if (listing) paint();
    return value;
  };
  paintBar();
  window.reportShelf = { showList, showEditor };
});
