// Saisie rapide d'un match passé (rattrapage des bilans) : score, buteurs et passeurs, cartons,
// temps de jeu et un mot sur le match, sur un seul écran. Elle écrit un bilan ordinaire (mêmes champs,
// mêmes statistiques, même validation) ; « Bilan complet → » ouvre ce même bilan dans les 3 étapes.
(() => {
  "use strict";
  const MAX_COMMENT = 500;
  const dateText = (day) =>
    /^\d{4}-\d{2}-\d{2}$/.test(day || "")
      ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(day + "T12:00:00Z"))
      : "Date à préciser";
  const digits = (value, max) => {
    const text = String(value ?? "").replace(/\D/g, "").slice(0, 3);
    return text === "" ? "" : String(Math.min(max, Number(text)));
  };

  // Bilan enregistré par la saisie rapide (marque « quickEntry », retirée dès qu'on passe au bilan complet).
  function isQuick(report) {
    return report?.quickEntry === true && typeof documentCompletionIsCompleted === "function" && documentCompletionIsCompleted("report", report);
  }
  // Ouvre un bilan de saisie rapide dans les 3 étapes du bilan complet, avec tout ce qui est déjà saisi.
  function complete(report) {
    const next = structuredClone(report);
    delete next.quickEntry;
    delete next.documentCompletion;
    if (currentReport.id !== next.id || JSON.stringify(currentReport) !== JSON.stringify(next)) {
      if (!workspaceReplaceDraft("report", next)) return false;
    }
    window.reportShelf?.showEditor();
    workspaceNavigation.run("view-reports", () => {
      reportTab = "general";
      renderReportTabs();
      renderReportContent();
    });
    return true;
  }

  // Un match est « ancien » une semaine après sa date : la saisie rapide passe alors en premier.
  function preferQuick(day) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day || "")) return false;
    const today = typeof agendaCalendarToday === "function" ? agendaCalendarToday() : new Date().toISOString().slice(0, 10);
    return (Date.parse(today + "T12:00:00Z") - Date.parse(day + "T12:00:00Z")) / 864e5 > 7;
  }

  let dialog = null;
  function open(row) {
    if (!row?.event || typeof agendaEventReportDraft !== "function") return false;
    let report;
    try {
      report = structuredClone(agendaEventReportDraft(row.event, row.event.date));
      reportEventsApply(report, squadPlayers());
    } catch {
      report = null;
    }
    if (!report || !reportValid(report)) {
      notify("Impossible de préparer ce match. Vérifiez ses informations dans l’agenda.");
      return false;
    }
    const roster = squadPlayers();
    const linked = (r) => playerStatsResolve(r, roster)?.id;
    // État du formulaire, repris du bilan s'il existe déjà.
    const form = {
      goalsFor: report.info.goalsFor || "",
      goalsAgainst: report.info.goalsAgainst || "",
      duration: report.info.duration || "90",
      scorers: report.events.filter((e) => e.type === "But pour").map((e) => ({ playerId: e.playerId || "", assisterId: e.assisterId || "" })),
      cards: report.events.filter((e) => e.type === "Carton" && e.card).map((e) => ({ playerId: e.playerId || "", card: e.card })),
      played: new Map(),
      comment: report.analysis.staff || "",
    };
    for (const r of report.players) {
      const id = linked(r);
      if (id) form.played.set(id, { role: r.role === "Titulaire" ? "Titulaire" : r.role === "Non entré" ? "" : "Impacteur / Finisseur", minutes: r.minutes || "", touched: !!r.minutesManual });
    }
    for (const [id, p] of form.played) if (!p.role) form.played.delete(id);

    dialog?.remove();
    dialog = el("dialog", "completion-dialog report-quick-dialog");
    dialog.setAttribute("aria-labelledby", "report-quick-title");
    const opponent = (report.info.opponent || row.title || "Match").trim();
    const head = el("div", "report-quick-head"),
      titles = el("div"),
      close = el("button", "icon-button", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Fermer la saisie rapide");
    close.onclick = () => dialog.close();
    const h2 = el("h2", "", opponent);
    h2.id = "report-quick-title";
    titles.append(el("p", "eyebrow", "Saisie rapide"), h2, el("p", "report-quick-meta", [dateText(report.info.date), report.info.venue].filter(Boolean).join(" · ")));
    head.append(titles, close);

    const body = el("form", "report-quick-form");
    body.noValidate = true;
    const footer = el("div", "report-quick-actions"),
      full = el("button", "export", "Bilan complet →"),
      save = el("button", "primary", "Enregistrer le match"),
      status = el("p", "report-quick-status");
    full.type = "button";
    save.type = "button";
    save.onclick = () => body.requestSubmit();
    status.setAttribute("role", "status");
    footer.append(full, save);
    dialog.append(head, body, status, footer);
    document.body.append(dialog);

    const block = (title, hint) => {
      const s = el("section", "report-quick-block");
      s.append(el("h3", "", title));
      if (hint) s.append(el("p", "hint", hint));
      return s;
    };
    const playerSelect = (value, empty, label, exclude = "") => {
      const select = el("select");
      select.setAttribute("aria-label", label);
      select.append(new Option(empty, ""));
      for (const p of roster) if (p.id !== exclude) select.append(new Option(p.name, p.id));
      select.value = roster.some((p) => p.id === value && p.id !== exclude) ? value : "";
      return select;
    };
    // Un buteur, un passeur ou un joueur averti a forcément joué : il passe titulaire s'il n'était pas coché.
    const markPlayed = (id) => {
      if (!id || form.played.has(id)) return;
      form.played.set(id, { role: "Titulaire", minutes: form.duration, touched: false });
    };

    function render() {
      body.replaceChildren();
      // ----- Score -----
      const score = block("Score");
      const line = el("div", "report-quick-score");
      const goal = (label, key) => {
        const field = el("label", "report-quick-goal"),
          input = el("input");
        input.type = "number";
        input.inputMode = "numeric";
        input.min = "0";
        input.max = "99";
        input.value = form[key];
        input.setAttribute("aria-label", label);
        input.oninput = () => {
          form[key] = digits(input.value, 99);
          if (key === "goalsFor") syncScorers();
        };
        input.onchange = () => render();
        field.append(el("span", "", label), input);
        return field;
      };
      line.append(goal(report.info.team || activeCoachTeam?.team || "Nous", "goalsFor"), el("span", "report-quick-dash", "–"), goal(opponent, "goalsAgainst"));
      const duration = el("label", "report-quick-duration"),
        minutes = el("input");
      minutes.type = "number";
      minutes.inputMode = "numeric";
      minutes.min = "1";
      minutes.max = "180";
      minutes.value = form.duration;
      minutes.setAttribute("aria-label", "Durée du match en minutes");
      minutes.onchange = () => {
        const next = digits(minutes.value, 180) || "90";
        // Les titulaires dont la minute n'a pas été corrigée suivent la nouvelle durée.
        for (const p of form.played.values()) if (p.role === "Titulaire" && !p.touched) p.minutes = next;
        form.duration = next;
        render();
      };
      duration.append(el("span", "", "Durée"), minutes, el("span", "", "min"));
      score.append(line, duration);
      body.append(score);

      // ----- Buteurs -----
      const goals = Number(form.goalsFor) || 0;
      if (goals && roster.length) {
        const box = block("Buteurs", "Facultatif. Laissez « Buteur inconnu » si vous ne vous en souvenez plus.");
        form.scorers.forEach((s, i) => {
          const r = el("div", "report-quick-row");
          const who = playerSelect(s.playerId, "Buteur inconnu", "Buteur du but " + (i + 1)),
            pass = playerSelect(s.assisterId, "Pas de passeur", "Passeur du but " + (i + 1), s.playerId);
          pass.disabled = !s.playerId;
          who.onchange = () => {
            s.playerId = who.value;
            if (s.assisterId === s.playerId || !s.playerId) s.assisterId = "";
            markPlayed(s.playerId);
            render();
          };
          pass.onchange = () => {
            s.assisterId = pass.value;
            markPlayed(s.assisterId);
            render();
          };
          r.append(el("span", "report-quick-index", "But " + (i + 1)), who, pass);
          box.append(r);
        });
        body.append(box);
      }

      // ----- Cartons -----
      if (roster.length) {
        const box = block("Cartons");
        form.cards.forEach((c, i) => {
          const r = el("div", "report-quick-row"),
            who = playerSelect(c.playerId, "Joueur…", "Joueur averti " + (i + 1)),
            kind = el("div", "report-quick-toggle"),
            remove = el("button", "icon-button", "×");
          who.onchange = () => {
            c.playerId = who.value;
            markPlayed(c.playerId);
            render();
          };
          for (const [value, label] of [["yellow", "Jaune"], ["red", "Rouge"]]) {
            const b = el("button", "is-" + value, label);
            b.type = "button";
            b.setAttribute("aria-pressed", String(c.card === value));
            b.onclick = () => {
              c.card = value;
              render();
            };
            kind.append(b);
          }
          remove.type = "button";
          remove.setAttribute("aria-label", "Retirer ce carton");
          remove.onclick = () => {
            form.cards.splice(i, 1);
            render();
          };
          r.append(who, kind, remove);
          box.append(r);
        });
        const add = el("button", "export report-quick-add", "+ Ajouter un carton");
        add.type = "button";
        add.disabled = form.cards.length >= 20;
        add.onclick = () => {
          form.cards.push({ playerId: "", card: "yellow" });
          render();
        };
        box.append(add);
        body.append(box);
      }

      // ----- Temps de jeu -----
      const time = block("Temps de jeu", roster.length ? "Choisissez qui a joué. Un titulaire compte toute la durée du match : corrigez la minute s'il est sorti avant." : "");
      if (!roster.length) time.append(el("p", "hint", "Ajoutez vos joueurs dans « Votre effectif » pour noter les buteurs et le temps de jeu."));
      else {
        const all = el("button", "export report-quick-add", "Tous titulaires");
        all.type = "button";
        all.onclick = () => {
          for (const p of roster) if (!form.played.has(p.id)) form.played.set(p.id, { role: "Titulaire", minutes: form.duration, touched: false });
          render();
        };
        const list = el("div", "report-quick-players");
        for (const p of roster) {
          const state = form.played.get(p.id),
            r = el("div", "report-quick-player" + (state ? " is-played" : "")),
            roles = el("div", "report-quick-toggle"),
            input = el("input");
          for (const [value, label] of [["", "Absent"], ["Titulaire", "Titulaire"], ["Impacteur / Finisseur", "Remplaçant"]]) {
            const b = el("button", "", label);
            b.type = "button";
            b.setAttribute("aria-pressed", String((state?.role || "") === value));
            b.setAttribute("aria-label", label + " · " + p.name);
            b.onclick = () => {
              if (!value) form.played.delete(p.id);
              else if (!state) form.played.set(p.id, { role: value, minutes: value === "Titulaire" ? form.duration : "", touched: false });
              else {
                state.role = value;
                if (!state.touched) state.minutes = value === "Titulaire" ? form.duration : "";
              }
              render();
            };
            roles.append(b);
          }
          input.type = "number";
          input.inputMode = "numeric";
          input.min = "0";
          input.max = "180";
          input.placeholder = "min";
          input.value = state?.minutes || "";
          input.disabled = !state;
          input.setAttribute("aria-label", "Minutes jouées · " + p.name);
          input.oninput = () => {
            if (!state) return;
            state.minutes = digits(input.value, 180);
            state.touched = true;
          };
          const minutesBox = el("label", "report-quick-minutes");
          minutesBox.append(input, el("span", "", "min"));
          r.append(el("strong", "", p.name), roles, minutesBox);
          list.append(r);
        }
        const count = form.played.size;
        time.querySelector("h3").append(el("small", "", count ? " · " + count + " joueur" + (count > 1 ? "s" : "") : ""));
        time.append(all, list);
      }
      body.append(time);

      // ----- Commentaire -----
      const note = block("Un mot sur le match");
      const area = el("textarea");
      area.rows = 2;
      area.maxLength = MAX_COMMENT;
      area.value = form.comment;
      area.placeholder = "Facultatif. Ex. Bonne réaction en deuxième période.";
      area.setAttribute("aria-label", "Un mot sur le match");
      area.oninput = () => (form.comment = area.value.slice(0, MAX_COMMENT));
      note.append(area);
      body.append(note);
    }
    // Autant de lignes de buteurs que de buts marqués (les choix déjà faits sont gardés).
    function syncScorers() {
      const goals = Math.min(30, Number(form.goalsFor) || 0);
      while (form.scorers.length < goals) form.scorers.push({ playerId: "", assisterId: "" });
      form.scorers.length = goals;
    }

    // Recopie le formulaire dans le bilan, au format du bilan complet.
    function apply() {
      syncScorers();
      report.info.goalsFor = form.goalsFor;
      report.info.goalsAgainst = form.goalsAgainst;
      report.info.duration = form.duration;
      report.analysis.staff = form.comment.trim();
      const kept = report.events.filter((e) => !["But pour", "But contre", "Carton"].includes(e.type));
      // Buts encaissés : un fait par but, comme dans le bilan complet (les faits déjà notés sont gardés).
      const against = report.events.filter((e) => e.type === "But contre").slice(0, Number(form.goalsAgainst) || 0);
      while (against.length < Math.min(30, Number(form.goalsAgainst) || 0)) against.push({ minute: "", type: "But contre", detail: "" });
      const goals = form.scorers.filter((s) => s.playerId).map((s) => ({ minute: "", type: "But pour", playerId: s.playerId, assisterId: s.assisterId && s.assisterId !== s.playerId ? s.assisterId : "", detail: "" }));
      const cards = form.cards.filter((c) => c.playerId).map((c) => ({ minute: "", type: "Carton", card: c.card, playerId: c.playerId, detail: "" }));
      report.events = [...kept, ...goals, ...against, ...cards].slice(0, 100);
      for (const id of [...goals.flatMap((g) => [g.playerId, g.assisterId]), ...cards.map((c) => c.playerId)]) markPlayed(id);
      // Lignes joueurs : une par joueur qui a joué (une ligne compte un match joué dans les statistiques).
      report.players = report.players.filter((r) => {
        const id = linked(r);
        return !id || form.played.has(id);
      });
      for (const [id, p] of form.played) {
        const player = roster.find((x) => x.id === id);
        if (!player) continue;
        let r = report.players.find((x) => linked(x) === id);
        if (!r) {
          if (report.players.length >= 40) continue;
          r = { id: crypto.randomUUID(), squadPlayerId: id, name: player.name, number: reportMatchNumber(report, player), role: p.role, minutes: "", score: "", note: "", objective: "" };
          report.players.push(r);
        }
        r.role = p.role;
        r.minutes = p.minutes;
        r.minutesManual = p.minutes !== "";
      }
      // Minutes saisies à la main : pas de recalcul automatique par la composition.
      report.minutesAuto = false;
      reportEventsApply(report, roster);
    }
    function load(quickEntry) {
      apply();
      if (quickEntry) report.quickEntry = true;
      else delete report.quickEntry;
      if (!reportValid(report)) {
        status.textContent = (typeof playerStatsValidationMessage === "function" && playerStatsValidationMessage(report)) || "Vérifiez le score et les minutes.";
        return false;
      }
      return currentReport.id === report.id && JSON.stringify(currentReport) === JSON.stringify(report) ? true : workspaceReplaceDraft("report", report);
    }
    body.onsubmit = (event) => {
      event.preventDefault();
      status.textContent = "";
      if (form.goalsFor === "" || form.goalsAgainst === "") {
        status.textContent = "Renseignez le score des deux équipes.";
        return;
      }
      const bad = [...form.played.entries()].find(([, p]) => p.minutes !== "" && Number(p.minutes) > 180);
      if (bad) {
        status.textContent = "Une minute dépasse 180.";
        return;
      }
      if (!load(true)) return;
      if (documentCompletionFinish("report") !== true) return;
      dialog.close();
      // Retour à la liste des bilans pour enchaîner le match suivant.
      workspaceNavigation.run("view-reports", () => window.reportShelf?.showList());
      notify("Match enregistré · " + reportResult() + ". Il compte dans les statistiques ; le bilan complet reste possible.");
    };
    full.onclick = () => {
      status.textContent = "";
      if (!load(false)) return;
      dialog.close();
      window.reportShelf?.showEditor();
      workspaceNavigation.run("view-reports", () => {
        reportTab = "general";
        renderReportTabs();
        renderReportContent();
      });
    };
    dialog.addEventListener("close", () => dialog?.remove());
    syncScorers();
    render();
    dialog.showModal();
    body.querySelector(".report-quick-goal input")?.focus();
    return true;
  }
  window.reportQuickEntry = { open, isQuick, preferQuick, complete };
})();
