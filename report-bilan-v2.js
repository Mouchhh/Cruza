// Bilan en 3 étapes : 1 · Le match (score, jeu, suivi humain), 2 · Moments marquants, 3 · Synthèse.
// Les champs enregistrés ne changent pas de place : anciens bilans et statistiques restent lus tels quels.
(() => {
  "use strict";
  // Libellés et ordre des notes. « transitions » et « setPieces » sont nouvelles : absentes des anciens bilans.
  const sport = [
    ["project", "Respect du projet de jeu"],
    ["attack", "Avec le ballon"],
    ["defence", "Sans le ballon"],
    ["transitions", "Récupération / transitions"],
    ["setPieces", "Coups de pied arrêtés"],
    ["physical", "Intensité physique"],
  ];
  for (const key of Object.keys(reportSport)) delete reportSport[key];
  for (const [key, label] of sport) reportSport[key] = label;
  Object.assign(reportHuman, {
    cohesion: "État d’esprit",
    attitude: "Investissement",
    emotions: "Gestion émotionnelle",
  });
  // Textes des anciens bilans, montrés sous la note du même thème tant qu'elle est vide.
  const legacy = {
    attack: [["Top avec le ballon", "topAttack"], ["Axe de progrès", "improveAttack"], ["Avec le ballon", "withBall"]],
    defence: [["Top sans le ballon", "topDefence"], ["Axe de progrès", "improveDefence"], ["Sans le ballon", "withoutBall"]],
    transitions: [["Récupération / perte", "transitions"]],
    setPieces: [["Phases arrêtées", "setPieces"]],
  };
  function normalize(report) {
    report.ratings ||= {};
    for (const key of Object.keys({ ...reportSport, ...reportHuman }))
      report.ratings[key] ||= { score: "", note: "" };
    // Calcul automatique du temps de jeu seulement si aucune minute n'a été tapée : un ancien bilan garde ses minutes.
    if (report.minutesAuto === undefined && report.eventType !== "training" && report.players.every((p) => p.minutes === ""))
      report.minutesAuto = true;
    if (report.minutesAuto && report.info.duration === "") report.info.duration = "90";
    return report;
  }

  // ---------- Temps de jeu calculé : composition + changements + cartons rouges ----------
  function roleOf(report, player) {
    const row = report.players.find((r) => playerStatsResolve(r)?.id === player.id);
    if (row?.role === "Titulaire") return "starter";
    if (row && row.role !== "Titulaire") return "sub";
    const planned = (report.preparation?.roster || []).find(
      (p) => playerStatsResolve(p)?.id === player.id,
    );
    return planned?.role || "";
  }
  function autoMinutes(report) {
    if (!report.minutesAuto) return null;
    const duration = Number(report.info.duration);
    if (!Number.isInteger(duration) || duration < 1 || duration > 180) return null;
    const events = (report.events || [])
      .filter((e) => e.minute !== "" && ["Changement", "Carton"].includes(e.type))
      .sort((a, b) => Number(a.minute) - Number(b.minute));
    const result = new Map();
    for (const player of reportConvokedPlayers(report)) {
      const role = roleOf(report, player);
      if (!role) continue; // sans composition, on ne devine pas qui a commencé
      let on = role === "starter" ? 0 : null,
        played = 0;
      for (const e of events) {
        const minute = Math.min(Number(e.minute), duration);
        const out = (e.type === "Changement" && e.playerId === player.id) || (e.type === "Carton" && e.card === "red" && e.playerId === player.id);
        if (out && on !== null) {
          played += Math.max(0, minute - on);
          on = null;
        } else if (e.type === "Changement" && e.secondPlayerId === player.id && on === null) on = minute;
      }
      if (on !== null) played += duration - on;
      result.set(player.id, Math.max(0, Math.min(180, played)));
    }
    return result;
  }
  function applyMinutes(report) {
    if (!report.minutesAuto || report.eventType === "training" || typeof reportConvokedPlayers !== "function") return;
    const minutes = autoMinutes(report);
    if (!minutes) return;
    for (const [id, value] of minutes) {
      let row = report.players.find((r) => playerStatsResolve(r)?.id === id);
      if (row?.minutesManual) continue;
      if (!row) {
        // Pas de ligne pour un remplaçant non entré : une ligne compte un match joué dans les statistiques.
        if (!value || report.players.length >= 40) continue;
        const player = squadPlayers().find((p) => p.id === id);
        row = { id: crypto.randomUUID(), squadPlayerId: id, name: player.name, number: reportMatchNumber(report, player), role: roleOf(report, player) === "starter" ? "Titulaire" : "Impacteur / Finisseur", minutes: "", score: "", note: "", objective: "" };
        report.players.push(row);
      }
      row.minutes = String(value);
    }
  }
  const applyEvents = reportEventsApply;
  reportEventsApply = function (report, roster) {
    const value = applyEvents(report, roster);
    normalize(report);
    applyMinutes(report);
    return value;
  };

  // ---------- Faits marquants à compléter avant de valider ----------
  function checks(report) {
    const count = (type) => report.events.filter((e) => e.type === type).length;
    const score = (key) => (report.info[key] === "" ? null : Number(report.info[key]));
    return [
      { key: "goalsFor", label: "Buts marqués", done: score("goalsFor") !== null && count("But pour") === score("goalsFor"), detail: score("goalsFor") === null ? "score à renseigner" : count("But pour") + " / " + score("goalsFor") },
      { key: "goalsAgainst", label: "Buts encaissés", done: score("goalsAgainst") !== null && count("But contre") === score("goalsAgainst"), detail: score("goalsAgainst") === null ? "score à renseigner" : count("But contre") + " / " + score("goalsAgainst") },
      { key: "noCards", label: "Cartons", done: count("Carton") > 0 || !!report.checks?.noCards, detail: count("Carton") ? count("Carton") + " noté(s)" : "", none: "Aucun carton" },
      { key: "noSubs", label: "Changements", done: count("Changement") > 0 || !!report.checks?.noSubs, detail: count("Changement") ? count("Changement") + " noté(s)" : "", none: "Aucun changement" },
    ];
  }
  const valid = reportValid;
  reportValid = function (report) {
    return valid(report) && (report.checks === undefined || (!!report.checks && typeof report.checks === "object" && Object.entries(report.checks).every(([k, v]) => ["noCards", "noSubs"].includes(k) && typeof v === "boolean"))) && (report.minutesAuto === undefined || typeof report.minutesAuto === "boolean") && report.players.every((p) => p.minutesManual === undefined || typeof p.minutesManual === "boolean") && (report.quickEntry === undefined || report.quickEntry === true);
  };
  const finish = documentCompletionFinish;
  documentCompletionFinish = function (kind, ...rest) {
    // Saisie rapide (report-quick-entry.js) : score, buteurs connus, cartons et temps de jeu suffisent.
    if (kind === "report" && currentReport.eventType !== "training" && currentReport.quickEntry !== true) {
      const missing = checks(currentReport).filter((c) => !c.done);
      if (missing.length) {
        notify("Avant de valider, complétez les faits marquants : " + missing.map((c) => c.label.toLowerCase()).join(", ") + ".");
        reportTab = "players";
        renderReportTabs();
        renderReportContent();
        $("report-moments-checklist")?.scrollIntoView({ block: "center" });
        return false;
      }
    }
    return finish.call(this, kind, ...rest);
  };

  // ---------- Notes 1 à 5 à cocher ----------
  function ratingRow(key, label, noteLabel = "Bien fait · pistes de progrès", placeholder = "Ce qui a bien marché, ce qu’on doit travailler…") {
    const rating = currentReport.ratings[key],
      row = el("div", "bilan-rating"),
      head = el("div", "bilan-rating-head"),
      scores = el("div", "bilan-rating-scores");
    head.append(el("span", "bilan-rating-label", label));
    scores.setAttribute("role", "group");
    scores.setAttribute("aria-label", label + " · note sur 5");
    const paint = () => {
      for (const b of scores.children) b.setAttribute("aria-pressed", String(b.dataset.score === rating.score));
    };
    for (const score of ["1", "2", "3", "4", "5"]) {
      const b = el("button", "bilan-score", score);
      b.type = "button";
      b.dataset.score = score;
      b.setAttribute("aria-label", label + " : " + score + " sur 5");
      // Un second clic sur la note choisie l'efface.
      b.onclick = () => {
        rating.score = rating.score === score ? "" : score;
        paint();
        reportAutosave();
      };
      scores.append(b);
    }
    paint();
    if (rating.score && !Number.isInteger(Number(rating.score)))
      head.append(el("small", "hint", "Ancienne note : " + rating.score.replace(".", ",") + " / 5"));
    head.append(scores);
    const note = reportField(noteLabel, rating.note, (v) => (rating.note = v), { area: true, rows: 2, placeholder });
    note.classList.add("bilan-rating-note");
    note.querySelector("textarea").setAttribute("aria-label", label + " · " + noteLabel.toLowerCase());
    row.append(head, note);
    if (!rating.note.trim() && legacy[key]) {
      const old = reportPreviousNotes("Notes de l’ancien bilan", legacy[key].map(([l, k]) => [l, currentReport.analysis[k]]));
      if (old) row.append(old);
    }
    return row;
  }
  function scoreSection() {
    const result = reportSection("Score");
    result.classList.add("bilan-score-panel");
    const board = el("div", "report-scoreboard");
    const location = reportMatchLocation(currentReport);
    currentReport.info.venue = location.venue;
    const names = {
      goalsFor: el("strong", "", currentReport.info.team || "Notre équipe"),
      goalsAgainst: el("strong", "", currentReport.info.opponent || "Adversaire"),
    };
    const order = location.venue === "Extérieur" ? ["goalsAgainst", "goalsFor"] : ["goalsFor", "goalsAgainst"];
    for (const key of order) {
      const side = el("div", "report-score-side");
      side.append(names[key], reportField(reportInfo[key], currentReport.info[key], (v) => (currentReport.info[key] = v), { type: "number" }));
      if (board.children.length) board.append(el("span", "report-score-separator", "—"));
      board.append(side);
    }
    const half = el("fieldset", "report-halftime-score");
    half.append(el("legend", "", "Mi-temps"));
    for (const [i, key] of (location.venue === "Extérieur" ? ["halfAgainst", "halfFor"] : ["halfFor", "halfAgainst"]).entries()) {
      if (i) half.append(el("span", "report-halftime-separator", "–"));
      half.append(reportField(reportInfo[key], currentReport.info[key], (v) => (currentReport.info[key] = v), { type: "number" }));
    }
    const score = el("p", "report-quick-result", reportResult());
    score.id = "report-quick-result";
    score.setAttribute("role", "status");
    result.append(el("p", "report-venue-badge", location.venue), board, half, score);
    return result;
  }
  renderReportQuick = function () {
    if (reportTab !== "general") return;
    normalize(currentReport);
    const root = $("report-content"),
      panel = el("section", "report-match-page bilan-v2");
    panel.id = "report-quick-panel";
    panel.append(scoreSection());
    const game = reportSection("Jeu & suivi sportif", "Une note de 1 à 5, puis ce qui a bien marché et ce qu’on doit travailler.");
    game.classList.add("bilan-ratings");
    for (const [key, label] of Object.entries(reportSport)) game.append(ratingRow(key, label));
    const human = reportSection("Suivi humain");
    human.classList.add("bilan-ratings");
    for (const [key, label] of Object.entries(reportHuman)) human.append(ratingRow(key, label, "Observation", "Un comportement observé…"));
    // Remarque du staff et, à côté, l'observation de l'arbitre (champs facultatifs, gardés dans le bilan).
    const notes = el("div", "bilan-staff-referee");
    const referee = el("div", "bilan-referee");
    referee.append(
      el("span", "bilan-referee-title", "Observation arbitre"),
      reportField("Nom de l’arbitre", currentReport.analysis.refereeName || "", (v) => (currentReport.analysis.refereeName = v), { placeholder: "Ex. M. Martin" }),
      reportField("Observation", currentReport.analysis.refereeNote || "", (v) => (currentReport.analysis.refereeNote = v), { area: true, rows: 3, placeholder: "Gestion du match, cartons, dialogue… (restez factuel)" }),
    );
    const [refereeName, refereeNote] = referee.querySelectorAll("input,textarea");
    refereeName.maxLength = 100;
    refereeNote.maxLength = 2000;
    notes.append(reportField("Remarque du staff", currentReport.analysis.staff, (v) => (currentReport.analysis.staff = v), { area: true, rows: 3, placeholder: "Récit du match, ce que le staff veut retenir…" }), referee);
    human.append(notes);
    panel.append(game, human);
    const actions = el("div", "report-actions");
    const next = el("button", "primary", "Suivant : moments marquants →");
    next.type = "button";
    next.onclick = () => {
      reportTab = "players";
      renderReportTabs();
      renderReportContent();
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    actions.append(next);
    panel.append(actions);
    root.replaceChildren(panel);
  };

  // ---------- Étape 2 : présences et temps de jeu, faits marquants, focus individuel ----------
  function checklist() {
    const box = el("section", "bilan-checklist");
    box.id = "report-moments-checklist";
    const items = checks(currentReport);
    box.classList.toggle("is-complete", items.every((c) => c.done));
    box.append(el("strong", "bilan-checklist-title", items.every((c) => c.done) ? "✓ Faits marquants complets" : "À compléter :"));
    const list = el("ul");
    for (const item of items) {
      const li = el("li", item.done ? "is-done" : "is-missing");
      li.append(el("span", "bilan-check-mark", item.done ? "✓" : "•"), el("strong", "", item.label), el("span", "hint", item.detail));
      if (item.none && !currentReport.events.some((e) => e.type === (item.key === "noCards" ? "Carton" : "Changement"))) {
        const label = el("label", "bilan-check-none"),
          input = el("input");
        input.type = "checkbox";
        input.checked = !!currentReport.checks?.[item.key];
        input.onchange = () => {
          currentReport.checks = { ...(currentReport.checks || {}), [item.key]: input.checked };
          reportAutosave();
          renderReportContent();
        };
        label.append(input, document.createTextNode(item.none));
        li.append(label);
      }
      list.append(li);
    }
    box.append(list);
    return box;
  }
  // Focus individuel : « Nom — point à relayer », une ligne par joueur (3 au plus), saisi sur la feuille de match.
  function focusRead() {
    return currentReport.analysis.individualFocus.split("\n").filter((l) => l.trim()).map((l) => {
      const [name, ...rest] = l.split(" — ");
      return { name: name.trim(), note: rest.join(" — ").trim() };
    });
  }
  function focusWrite(items) {
    currentReport.analysis.individualFocus = items.map((i) => (i.note ? i.name + " — " + i.note : i.name)).join("\n");
    reportAutosave();
  }
  const players = renderReportPlayers;
  renderReportPlayers = function (root, includeEvents = true) {
    // Rafraîchissement du seul tableau de temps de jeu après un fait marquant.
    if (!includeEvents) {
      renderReportQuickMinutes(root);
      $("report-moments-checklist")?.replaceWith(checklist());
      queueMicrotask(() => window.reportPlayerRowsDecorate?.());
      return;
    }
    normalize(currentReport);
    reportEventsApply(currentReport, squadPlayers());
    root.append(matchLineupEditor(), checklist(), matchSheet());
    renderReportQuickMinutes(root);
    // L'ancienne liste reste disponible pour les cas particuliers (occasions, faits adverses…).
    const list = el("details", "bilan-events-list");
    list.append(el("summary", "", "Liste détaillée des faits (" + currentReport.events.length + ")"));
    players(list);
    root.append(list);
  };

  // ---------- Feuille de match : les joueurs, et ce qu'ils ont fait ----------
  let pending = null; // { playerId, action } : action en cours de saisie sur une carte joueur
  const actions = [
    ["goal", "⚽ But"],
    ["yellow", "🟨 Jaune"],
    ["red", "🟥 Rouge"],
    ["out", "⇄ Sortie"],
  ];
  // Sur le terrain : titulaire ou entré, et pas ressorti depuis (exclusion comprise).
  function onPitch(player) {
    const subs = currentReport.events.filter((e) => e.type === "Changement");
    const sentOff = currentReport.events.some((e) => e.type === "Carton" && e.card === "red" && e.playerId === player.id);
    return !sentOff && (roleOf(currentReport, player) === "starter" ? 1 : 0) + subs.filter((e) => e.secondPlayerId === player.id).length - subs.filter((e) => e.playerId === player.id).length > 0;
  }
  function playerEvents(id) {
    return currentReport.events
      .map((e, index) => ({ e, index }))
      .filter(({ e }) => [e.playerId, e.assisterId, e.secondPlayerId].includes(id));
  }
  function badgeText(e, id) {
    const m = e.minute ? e.minute + "′" : "";
    if (e.type === "But pour") return (e.playerId === id ? "⚽ But " : "🅰 Passe ") + m;
    if (e.type === "Carton") return (e.card === "red" ? "🟥 " : "🟨 ") + m;
    if (e.type === "Changement") return (e.playerId === id ? "↓ Sorti " : "↑ Entré ") + m;
    return e.type + " " + m;
  }
  function pendingForm(player, roster) {
    const form = el("form", "bilan-sheet-form"),
      minute = el("input");
    minute.type = "number";
    minute.min = 0;
    minute.max = 180;
    minute.required = pending.action === "out";
    minute.placeholder = "Minute";
    minute.setAttribute("aria-label", "Minute");
    form.append(minute);
    let partner = null;
    if (pending.action === "goal" || pending.action === "out") {
      partner = el("select");
      partner.setAttribute("aria-label", pending.action === "goal" ? "Passeur décisif" : "Joueur entrant");
      partner.required = pending.action === "out";
      // Entrant possible : tout joueur hors du terrain, y compris un titulaire déjà sorti (changements tournants).
      const others = roster.filter((p) => p.id !== player.id && (pending.action === "goal" || !onPitch(p)));
      partner.append(new Option(pending.action === "goal" ? "Pas de passeur" : "Joueur entrant…", ""), ...others.map((p) => new Option(p.name, p.id)));
      form.append(partner);
    }
    const ok = el("button", "primary", "Ajouter"),
      cancel = el("button", "export", "Annuler");
    ok.type = "submit";
    cancel.type = "button";
    cancel.onclick = () => {
      pending = null;
      renderReportContent();
    };
    form.append(ok, cancel);
    form.onsubmit = (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (currentReport.events.length >= 100) return notify("100 faits maximum.");
      const action = pending.action,
        m = minute.value === "" ? "" : String(Math.min(180, Math.max(0, Math.round(Number(minute.value)))));
      pending = null;
      reportEventsCommit(() =>
        currentReport.events.push(
          action === "goal"
            ? { minute: m, type: "But pour", playerId: player.id, assisterId: partner.value, detail: "" }
            : action === "out"
              ? { minute: m, type: "Changement", playerId: player.id, secondPlayerId: partner.value, detail: "" }
              : { minute: m, type: "Carton", card: action, playerId: player.id, detail: "" },
        ),
      );
    };
    queueMicrotask(() => minute.focus());
    return form;
  }
  function matchLineupEditor() {
    const panel = el("details", "report-panel bilan-lineup");
    panel.append(el("summary", "", "Composer l’équipe après le match"));
    panel.append(el("p", "hint", "Choisissez les titulaires et les remplaçants qui ont participé à ce match. Les changements et les minutes saisies restent dans le bilan."));
    const roster = squadPlayers();
    if (!roster.length) {
      panel.append(el("p", "hint", "Ajoutez d’abord vos joueurs dans Votre effectif."));
      return panel;
    }

    const form = el("form", "bilan-lineup-form");
    const statuses = ["Titulaire", "Impacteur / Finisseur", "Non entré"];
    const rows = new Map(currentReport.players.map((row) => [playerStatsResolve(row, roster)?.id, row]));
    const entries = roster.map((player) => {
      const row = rows.get(player.id);
      const plannedRole = roleOf(currentReport, player);
      const field = el("label", "report-field");
      const select = el("select");
      select.append(
        new Option("Non renseigné", ""),
        new Option("Titulaire", statuses[0]),
        new Option("Remplaçant", statuses[1]),
        new Option("Non entré", statuses[2]),
      );
      select.value = row?.role || (plannedRole === "starter" ? statuses[0] : plannedRole === "sub" ? statuses[1] : "");
      const initial = select.value;
      select.options[0].disabled = Boolean(initial);
      field.append(el("span", "", player.name), select);
      form.append(field);
      return { player, row, select, initial };
    });
    const save = el("button", "primary", "Enregistrer l’équipe du match");
    save.type = "submit";
    form.append(save);
    form.onsubmit = (event) => {
      event.preventDefault();
      const changes = entries.filter(({ select, initial }) => select.value && select.value !== initial);
      if (currentReport.players.length + changes.filter(({ row }) => !row).length > 40) {
        notify("Le bilan peut contenir 40 joueurs au maximum.");
        return;
      }
      for (const { player, row, select } of changes) {
        if (row) row.role = select.value;
        else currentReport.players.push({
          id: crypto.randomUUID(), squadPlayerId: player.id, name: player.name,
          number: reportMatchNumber(currentReport, player), role: select.value,
          minutes: "", score: "", note: "", objective: "",
        });
      }
      reportEventsApply(currentReport, roster);
      reportAutosave();
      renderReportContent();
      notify("Équipe du match enregistrée dans le bilan.");
    };
    panel.append(form);
    return panel;
  }

  function matchSheet() {
    const panel = reportSection("Le match, joueur par joueur", "Touchez une action sur un joueur et indiquez la minute : buts, cartons, changements et temps de jeu se remplissent tout seuls. « ✎ Focus » : un point à relayer (3 joueurs au plus).");
    panel.classList.add("bilan-sheet");
    panel.id = "report-match-sheet";
    const roster = reportConvokedPlayers(),
      minutes = autoMinutes(currentReport);
    const groups = [
      ["Titulaires", roster.filter((p) => roleOf(currentReport, p) === "starter")],
      ["Remplaçants", roster.filter((p) => roleOf(currentReport, p) === "sub")],
      ["Joueurs", roster.filter((p) => !roleOf(currentReport, p))],
    ];
    for (const [title, list] of groups) {
      if (!list.length) continue;
      panel.append(el("h3", "bilan-sheet-group", title));
      const grid = el("div", "bilan-sheet-grid");
      for (const player of list) {
        const card = el("article", "bilan-sheet-player"),
          head = el("div", "bilan-sheet-head"),
          row = currentReport.players.find((r) => playerStatsResolve(r)?.id === player.id);
        head.append(el("strong", "", (row?.number ? row.number + " · " : "") + player.name));
        const played = row?.minutes !== "" && row?.minutes !== undefined ? row.minutes : minutes?.get(player.id);
        if (played !== undefined && played !== "") head.append(el("span", "bilan-sheet-minutes", played + " min"));
        card.append(head);
        const badges = el("div", "bilan-sheet-badges");
        for (const { e, index } of playerEvents(player.id)) {
          const badge = el("button", "bilan-sheet-badge", badgeText(e, player.id) + " ×");
          badge.type = "button";
          badge.setAttribute("aria-label", "Retirer : " + badgeText(e, player.id) + " · " + player.name);
          badge.onclick = () => reportEventsCommit(() => currentReport.events.splice(index, 1));
          badges.append(badge);
        }
        // Gardien : clean sheet ou buts encaissés à la place de buts et passes.
        const keeper = typeof playerIsKeeper === "function" && playerIsKeeper(player);
        if (keeper && (played === undefined || Number(played) > 0) && /^\d{1,2}$/.test(currentReport.info.goalsAgainst)) {
          const against = Number(currentReport.info.goalsAgainst);
          badges.append(el("span", "bilan-sheet-keeper", against ? "🧤 " + against + " encaissé" + (against > 1 ? "s" : "") : "🧤 Clean sheet"));
        }
        if (badges.children.length) card.append(badges);
        const focusItems = focusRead(),
          focus = focusItems.find((i) => i.name === player.name);
        if (focus) {
          const line = el("label", "bilan-sheet-focus"),
            input = el("input"),
            remove = el("button", "bilan-sheet-badge", "×");
          line.append(el("span", "", "✎ Focus"));
          input.value = focus.note;
          input.maxLength = 300;
          input.placeholder = "Point à relayer…";
          input.setAttribute("aria-label", "Focus · " + player.name);
          input.oninput = () => {
            focus.note = input.value;
            focusWrite(focusItems);
          };
          remove.type = "button";
          remove.setAttribute("aria-label", "Retirer le focus · " + player.name);
          remove.onclick = () => {
            focusWrite(focusItems.filter((i) => i !== focus));
            renderReportContent();
          };
          line.append(input, remove);
          card.append(line);
        }
        if (pending?.playerId === player.id) card.append(pendingForm(player, roster));
        else {
          const buttons = el("div", "bilan-sheet-actions");
          for (const [action, label] of actions) {
            if (action === "goal" && keeper) continue;
            // « Sortie » seulement pour un joueur sur le terrain : titulaire pas encore sorti, ou remplaçant entré.
            if (action === "out" && !onPitch(player)) continue;
            const b = el("button", "export", label);
            b.type = "button";
            b.setAttribute("aria-label", label.replace(/^\S+\s/, "") + " · " + player.name);
            b.onclick = () => {
              pending = { playerId: player.id, action };
              renderReportContent();
            };
            buttons.append(b);
          }
          if (!focus && focusRead().filter((i) => roster.some((p) => p.name === i.name)).length < 3) {
            const b = el("button", "export", "✎ Focus");
            b.type = "button";
            b.setAttribute("aria-label", "Focus individuel · " + player.name);
            b.onclick = () => {
              focusWrite([...focusRead(), { name: player.name, note: "" }]);
              renderReportContent();
              queueMicrotask(() => document.querySelector(`#report-match-sheet input[aria-label="Focus · ${CSS.escape(player.name)}"]`)?.focus());
            };
            buttons.append(b);
          }
          card.append(buttons);
        }
        grid.append(card);
      }
      panel.append(grid);
    }
    if (!roster.length) panel.append(el("p", "hint", "Ajoutez vos joueurs dans Votre effectif, ou liez la causerie du match, pour remplir la feuille."));
    // Buts encaissés : pas de joueur, juste la minute.
    const against = el("div", "bilan-sheet-against");
    against.append(el("strong", "", "Buts encaissés"));
    for (const { e, index } of currentReport.events.map((e, index) => ({ e, index })).filter(({ e }) => e.type === "But contre")) {
      const badge = el("button", "bilan-sheet-badge", "⚽ " + (e.minute ? e.minute + "′" : "") + " ×");
      badge.type = "button";
      badge.setAttribute("aria-label", "Retirer ce but encaissé");
      badge.onclick = () => reportEventsCommit(() => currentReport.events.splice(index, 1));
      against.append(badge);
    }
    const minute = el("input"),
      add = el("button", "export", "+ But encaissé");
    minute.type = "number";
    minute.min = 0;
    minute.max = 180;
    minute.placeholder = "Minute";
    minute.setAttribute("aria-label", "Minute du but encaissé");
    add.type = "button";
    add.onclick = () => {
      if (currentReport.events.length >= 100) return notify("100 faits maximum.");
      const m = minute.value === "" ? "" : String(Math.min(180, Math.max(0, Math.round(Number(minute.value)))));
      reportEventsCommit(() => currentReport.events.push({ minute: m, type: "But contre", detail: "" }));
    };
    against.append(minute, add);
    panel.append(against);
    const free = focusRead().filter((i) => !roster.some((p) => p.name === i.name));
    if (free.length) {
      const old = reportPreviousNotes("Focus de l’ancien bilan", free.map((i, n) => ["Note " + (n + 1), i.note ? i.name + " — " + i.note : i.name]));
      if (old) panel.append(old);
    }
    return panel;
  }
  // Le tableau de temps de jeu : durée du match en tête, minutes calculées signalées.
  const minutesPanel = renderReportQuickMinutes;
  renderReportQuickMinutes = function (root) {
    minutesPanel(root);
    const panel = root.querySelector("#report-players-panel") || $("report-players-panel");
    if (!panel) return;
    panel.querySelector("h2").textContent = "Présences & temps de jeu";
    const auto = autoMinutes(currentReport);
    const duration = reportField("Durée du match (min)", currentReport.info.duration, (v) => (currentReport.info.duration = v), { type: "number", max: 180 });
    duration.classList.add("bilan-duration");
    duration.querySelector("input").addEventListener("change", () => {
      reportEventsApply(currentReport, squadPlayers());
      reportAutosave();
      renderReportContent();
    });
    panel.querySelector("h2").after(duration, el("p", "hint bilan-minutes-hint", auto ? "Temps de jeu calculé avec la composition et les changements. Une case modifiée à la main n’est plus recalculée." : currentReport.minutesAuto ? "Renseignez la durée du match pour calculer le temps de jeu automatiquement." : "Ce bilan a des minutes saisies à la main : elles ne sont pas recalculées."));
    // Même ordre que le tableau : joueurs convoqués d'abord.
    const roster = reportConvokedPlayers();
    [...panel.querySelectorAll(".report-minute-line")].forEach((line, index) => {
      const player = roster[index],
        row = player && currentReport.players.find((r) => playerStatsResolve(r)?.id === player.id),
        input = line.querySelector('input[aria-label^="Minutes jouées"]');
      if (input && auto?.has(player?.id) && !row?.minutesManual) {
        input.classList.add("bilan-minutes-auto");
        input.title = "Calculé · modifiez pour corriger";
      }
    });
  };

  // ---------- 3 étapes ----------
  renderReportTabs = function () {
    if (!["general", "players", "preview"].includes(reportTab)) reportTab = "general";
    $("report-tabs").replaceChildren();
    for (const [id, label] of Object.entries({ general: "1 · Le match", players: "2 · Moments marquants", preview: "3 · Synthèse" })) {
      const b = el("button", reportTab === id ? "active" : "", label);
      b.type = "button";
      b.dataset.reportTab = id;
      b.setAttribute("aria-pressed", String(reportTab === id));
      b.onclick = () => {
        reportTab = id;
        renderReportTabs();
        renderReportContent();
      };
      $("report-tabs").append(b);
    }
  };
  normalize(currentReport);
  if (!["general", "players", "preview"].includes(reportTab)) reportTab = "general";
  window.reportBilanV2 = { autoMinutes, checks };
})();
