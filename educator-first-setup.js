(() => {
  const button = (label, action, kind = "export") => {
    const node = el("button", kind, label);
    node.type = "button";
    node.onclick = action;
    return node;
  };
  const labels = ["Profil", "Effectif", "Agenda", "Validation"];
  let dialog;
  function open() {
    if (!clubNetworkBound() || coachTeams.find(team => team.id === activeCoachTeam.id)?.cruzaSetup !== "pending" || dialog) return;
    const owner = clubNetworkSession.user.id, teamId = activeCoachTeam.id;
    const owns = () => clubNetworkBound() && clubNetworkSession.user.id === owner && activeCoachTeam.id === teamId;
    let step = 0, calendarChecked = "", busy = false;
    dialog = el("dialog", "educator-first-setup");
    const panel = dialog;
    panel.setAttribute("aria-label", "Configuration de votre équipe");
    panel.addEventListener("cancel", event => event.preventDefault());
    const status = el("p", "hint");
    status.setAttribute("role", "status");
    const action = (label, callback, kind) => button(label, () => {
      if (owns() && !busy) callback();
    }, kind);
    const roster = () => squadPlayers().length;
    const slots = () => {
      const plan = agendaRecurringRead();
      return plan?.enabled ? plan.slots.filter(slot => slot.type === "training") : [];
    };
    const agenda = () => {
      const from = agendaCalendarToday(), to = agendaCalendarAdd(from, 180);
      const events = agendaCalendarAllEvents({ from, to }).filter(event => event.kind === "match" && event.date >= from && event.date <= to);
      const imported = agendaPasteRead().fixtures.filter(fixture => fixture.key.startsWith("paste:sc:") && fixture.date >= from && fixture.date <= to)
        .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))[0];
      const next = events.find(event => event.fff?.key === imported?.key && imported && event.date === imported.date && event.time === imported.time);
      const match = next || events[0];
      return { next, match, signature: JSON.stringify([activeCoachTeam.sportcoricoURL, next?.id, match?.date, match?.time, match?.title]) };
    };
    const trainingRows = () => {
      const days = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
      const list = el("ul", "educator-setup-slots");
      for (const slot of slots()) list.append(el("li", "", days[slot.day] + " · " + slot.time));
      return list;
    };
    function paint() {
      if (!owns() || !panel.open) return;
      panel.replaceChildren();
      const head = el("header", "educator-setup-header"), title = el("h1", "", [
        "Confirmez votre profil", "Préparez votre effectif", "Vérifiez votre agenda", "Votre équipe est prête",
      ][step]);
      const progress = el("ol", "educator-setup-progress");
      for (const [index, label] of labels.entries()) {
        const item = el("li", "", label);
        if (index === step) item.setAttribute("aria-current", "step");
        progress.append(item);
      }
      head.append(el("p", "eyebrow", activeCoachTeam.team + " · " + activeCoachTeam.label), title);
      const body = el("section", "educator-setup-body"), footer = el("footer", "educator-setup-footer");
      const next = action(step === 3 ? "Accéder à Cruza" : "Continuer", advance, "primary");
      footer.append(step ? action("Précédent", () => { step--; paint(); }) : action("Se déconnecter", () => $("club-network-logout").click()), next);
      if (step === 0) profile(body, next);
      if (step === 1) {
        const tool = el("div", "educator-setup-card");
        tool.append(el("h2", "", roster() ? roster() + " joueur(s) dans cette équipe" : "Importez vos joueurs"));
        tool.append(action("Ajouter mes joueurs", () => window.squadPick.open(), "primary"), action("Ajouter manuellement", () => squadEdit()));
        const guide = el("div", "educator-setup-card");
        guide.append(el("h2", "", "Récupérer la liste dans Footclubs"));
        const list = el("ol");
        for (const line of [
          "Connectez-vous avec votre accès club et ouvrez Licences, puis la liste des licenciés.",
          "Filtrez la saison et la catégorie, puis enregistrez la liste en PDF. Gardez le PDF d’origine, avec du texte sélectionnable.",
          "Dans Cruza, utilisez Ajouter mes joueurs, cochez les joueurs de votre équipe et enregistrez.",
        ]) list.append(el("li", "", line));
        const link = el("a", "", "Ouvrir Footclubs ↗");
        link.href = "https://footclubs.fff.fr/"; link.target = "_blank"; link.rel = "noopener noreferrer";
        guide.append(list, link, el("p", "hint", "Si vous n’avez pas accès aux licences, demandez la liste au secrétaire du club."));
        body.append(tool, guide);
        next.disabled = !roster();
      }
      if (step === 2) {
        const calendar = agenda(), matches = el("div", "educator-setup-card");
        matches.append(el("h2", "", "Calendrier des matchs"));
        if (activeCoachTeam.fffProfile?.level) matches.append(el("p", "hint", activeCoachTeam.fffProfile.level));
        if (calendar.match) matches.append(el("p", "", calendar.match.title), el("p", "hint", [agendaCalendarDateLabel(calendar.match.date), calendar.match.time, calendar.match.location || calendar.match.fff?.location].filter(Boolean).join(" · ")));
        if (!calendar.next) matches.append(el("p", "hint", "Aucun prochain match Sportcorico concordant n’a été trouvé dans l’Agenda. Vous pouvez ajouter vos rencontres manuellement."));
        const confirmation = el("label", "educator-setup-check"), check = el("input");
        check.type = "checkbox"; check.checked = calendarChecked === calendar.signature;
        check.onchange = () => { calendarChecked = check.checked ? calendar.signature : ""; next.disabled = !calendarChecked || !slots().length; };
        confirmation.append(check, el("span", "", calendar.next ? "C’est bien mon calendrier Sportcorico" : "Je vérifie mon agenda et gérerai mes matchs manuellement si nécessaire"));
        matches.append(confirmation, action("Saisir ou coller mes rencontres", agendaPasteOpen));
        if (activeCoachTeam.sportcoricoURL) matches.append(action("Actualiser Sportcorico", async () => {
          busy = true; status.textContent = "Actualisation du calendrier…";
          try { await refreshHomeSportcorico(true); }
          finally { busy = false; if (owns()) { status.textContent = homeSportcoricoError ? "Sportcorico est indisponible. Vous pouvez réessayer." : ""; paint(); } }
        }));
        const week = el("div", "educator-setup-card");
        week.append(el("h2", "", "Semaine type d’entraînement"), el("p", "hint", "Les créneaux apparaîtront dans les présences du Bilan."), trainingRows(), action("Configurer ma semaine type", () => agendaRecurringConfigure()));
        body.append(matches, week);
        next.disabled = !check.checked || !slots().length;
      }
      if (step === 3) {
        const card = el("div", "educator-setup-card");
        card.append(el("h2", "", activeCoachTeam.label), el("p", "", roster() + " joueur(s) · agenda vérifié"), trainingRows());
        const match = agenda().match;
        if (match) card.append(el("p", "hint", "Prochain match · " + match.title + " · " + agendaCalendarDateLabel(match.date)));
        body.append(card);
      }
      panel.append(progress, head, body, status, footer);
    }
    let saveProfile;
    function profile(body, next) {
      const saved = coachAccountRead().profile;
      const [given, ...rest] = String(activeCoach.name || "").trim().split(/\s+/);
      const fields = el("div", "educator-setup-card"), first = el("input"), last = el("input"), photo = el("input");
      for (const [label, input, value] of [["Prénom", first, saved.firstName || given], ["Nom", last, saved.lastName || rest.join(" ")]]) {
        const wrap = el("label", "report-field", label);
        input.value = value || ""; input.maxLength = 35; input.required = true;
        wrap.append(input); fields.append(wrap);
      }
      const label = el("label", "report-field", "Photo de profil (facultative)");
      photo.type = "file"; photo.accept = "image/jpeg,image/png,image/webp"; label.append(photo);
      fields.append(label); body.append(fields);
      const valid = () => Boolean(first.value.trim() && last.value.trim());
      first.oninput = last.oninput = () => { next.disabled = !valid(); };
      next.disabled = !valid();
      saveProfile = async () => {
        if (!valid()) return false;
        const picture = photo.files[0] ? await coachAccountPhoto(photo.files[0]) : saved.photo;
        if (!owns()) return false;
        coachAccountSaveSection("profile", { ...saved, firstName:first.value.trim(), lastName:last.value.trim(), photo:picture });
        return true;
      };
    }
    async function advance() {
      busy = true;
      status.textContent = "";
      try {
        if (step === 0 && !await saveProfile()) return;
        if (step === 1 && !roster()) return;
        if (step >= 2 && (!slots().length || calendarChecked !== agenda().signature)) { step = 2; paint(); return; }
        if (step < 3) { step++; paint(); return; }
        status.textContent = "Enregistrement dans votre compte…";
        const user = await clubNetworkRequest("/auth/v1/user");
        if (!owns()) return;
        const profiles = Array.isArray(user.user_metadata?.[coachFFFMetadataKey]) ? user.user_metadata[coachFFFMetadataKey] : [];
        const team = profiles.find(profile => profile.id === teamId) || activeCoachTeam;
        const updated = { ...team, cruzaSetup: "complete" };
        const merged = [...profiles.filter(profile => profile.id !== teamId), updated];
        await clubNetworkRequest("/auth/v1/user", { method:"PUT", body:{ data:{ [coachFFFMetadataKey]:merged } } });
        if (!owns()) return;
        coachFFFApplyProfiles(merged);
        panel.close();
        showClubHome();
      } catch (error) {
        status.textContent = error.message || "Configuration non enregistrée. Réessayez.";
      } finally { busy = false; }
    }
    const refresh = event => {
      const nested = event.target;
      if (nested !== panel && (nested.matches?.(".squad-editor") || ["agenda-week-template", "agenda-paste-dialog"].includes(nested.id))) paint();
    };
    document.addEventListener("close", refresh, true);
    panel.addEventListener("close", () => {
      document.removeEventListener("close", refresh, true);
      panel.remove();
      dialog = null;
    }, { once:true });
    document.body.append(panel);
    panel.showModal();
    paint();
  }
  async function restoreBeforeOpening() {
    if (!clubNetworkBound() || document.querySelector("dialog[open]") ||
        coachTeams.find(team => team.id === activeCoachTeam.id)?.cruzaSetup !== "pending") return;
    if (coachPrivateSync.getState().phase !== "saved" && coachPrivateSync.getState().phase !== "conflict") return;
    if (await coachFFFEnsure()) open();
  }
  document.addEventListener("club-session-ready", restoreBeforeOpening);
  document.addEventListener("coach-private-sync-state", restoreBeforeOpening);
  document.addEventListener("DOMContentLoaded", () => {
    const clear = clubNetworkClear;
    clubNetworkClear = function (...args) {
      dialog?.close();
      return clear.apply(this, args);
    };
  });
})();
