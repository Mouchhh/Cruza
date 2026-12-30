// Votre effectif : une seule ligne de filtres (recherche, liste « Poste », « + Nouveau joueur »).
// - Les pastilles de postes restent dans la page (cachées) : elles portent les effectifs par poste, recopiés dans les options.
// - La saison ne s'affiche que dans « Suivi des joueurs » ; l'onglet Effectif revient toujours sur la saison en cours.
// - Le mois du bilan individuel se choisit au clic sur « Bilan Mensuel (PDF) » (mois en cours proposé).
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
  // Retour sur l'onglet Effectif : saison en cours.
  const page = squadFilters.closest('.squad-page');
  let followup = page?.classList.contains('squad-followup-mode');
  if (page) new MutationObserver(() => {
    const now = page.classList.contains('squad-followup-mode');
    if (followup && !now && typeof playerStatsSeason === 'function' && playerStatsSelectedSeason !== playerStatsSeason()) {
      playerStatsSelectedSeason = playerStatsSeason();
      followup = now;
      squadRender();
      return;
    }
    followup = now;
  }).observe(page, { attributes: true, attributeFilter: ['class'] });

  // « Bilan Mensuel (PDF) » sur une carte : on demande d'abord le mois.
  const dialog = el('dialog', 'squad-month-dialog');
  dialog.setAttribute('aria-labelledby', 'squad-month-title');
  const form = el('form'), title = el('h2', '', 'Bilan mensuel'), monthLabel = el('label', 'report-field', 'Mois du bilan'), month = el('input');
  title.id = 'squad-month-title'; form.method = 'dialog';
  month.type = 'month'; month.required = true; month.id = 'squad-month-pick';
  monthLabel.append(month);
  const actions = el('div', 'squad-month-actions'), cancel = el('button', 'export', 'Annuler'), go = el('button', 'primary', 'Créer le PDF');
  cancel.type = 'button'; go.type = 'submit';
  cancel.onclick = () => dialog.close();
  actions.append(cancel, go);
  form.append(title, monthLabel, actions);
  dialog.append(form);
  document.body.append(dialog);
  let pending = null;
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!pending || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month.value)) return month.focus();
    const done = pending; pending = null; dialog.close();
    try { done(month.value); } catch { notify('Bilan mensuel indisponible pour ce mois.'); }
  };
  // Choix du mois (mois en cours proposé), réutilisé par la fiche du joueur.
  function pickMonth(heading, action, onPick) {
    pending = onPick;
    title.textContent = heading;
    go.textContent = action;
    month.value = typeof playerStatsNow === 'function' ? playerStatsNow().day.slice(0, 7) : new Date().toISOString().slice(0, 7);
    month.max = month.value;
    dialog.showModal();
    month.focus();
  }
  const printMonth = (id) => (period) => window.playerMonthlyReports.print(window.playerMonthlyReports.snapshot(period).get(id));
  window.cruzaPlayerMonthly = {
    print(id, name) { pickMonth('Bilan mensuel' + (name ? ' · ' + name : ''), 'Créer le PDF', printMonth(id)); },
    review(id, name) { pickMonth('Appréciations' + (name ? ' · ' + name : ''), 'Écrire les appréciations', (period) => window.playerMonthlyReports.open(id, period)); },
  };
  squadList.addEventListener('click', (event) => {
    const button = event.target.closest?.('.player-monthly-row .player-monthly-pdf');
    const card = button?.closest('[data-player-id]');
    if (!card || !window.playerMonthlyReports?.print) return;
    event.preventDefault(); event.stopImmediatePropagation();
    const player = squadPlayers().find((p) => p.id === card.dataset.playerId);
    window.cruzaPlayerMonthly.print(card.dataset.playerId, player?.name);
  }, true);

  new MutationObserver(paint).observe(squadFilters, { childList: true, subtree: true, characterData: true });
  squadPosition.addEventListener("change", paint);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", place);
  else place();
  window.addEventListener("load", place);
})();
