// Groupes dans un même effectif (ex. seniors « Région » et « District », puis catégories jeunes).
// - La liste des groupes est rangée dans le document de l'effectif (squadGroups), les groupes du joueur sur sa fiche (player.groups).
// - Un joueur peut être dans plusieurs groupes. L'ancien champ player.group (un seul groupe) reste lu, et passe à groups à la première modification.
// - « Mon groupe » est un choix d'affichage mémorisé par éducateur, par équipe et par appareil : ce n'est pas un droit d'accès.
// - Une séance peut être marquée d'un groupe : la feuille de présence n'inclut alors d'office que ses joueurs.
// - Les présences restent liées à l'identifiant du joueur : changer de groupe ne fait rien perdre.
(() => {
  if (typeof squadPlayers !== 'function' || typeof squadSave !== 'function' || typeof squadDocument !== 'function' || typeof squadList === 'undefined') return;
  const MAX_GROUPS = 12, NONE = '__none';
  const text = (v, n) => typeof v === 'string' && v.trim().length > 0 && v.length <= n;
  const groupsShapeValid = (g) => g === undefined || (!!g && g.version === 1 && Array.isArray(g.groups) && g.groups.length <= MAX_GROUPS &&
    g.groups.every((x) => x && text(x.id, 40) && text(x.name, 30)) && new Set(g.groups.map((x) => x.id)).size === g.groups.length);

  // Validation : les nouveaux champs sont facultatifs et bornés.
  const directoryValid = squadDirectoryValid;
  const groupList = (v) => v === undefined || (Array.isArray(v) && v.length <= MAX_GROUPS && v.every((x) => text(x, 40)) && new Set(v).size === v.length);
  squadDirectoryValid = function (value) { return directoryValid(value) && value.players.every((p) => (p.group === undefined || text(p.group, 40)) && groupList(p.groups)); };
  const boardValid = valid;
  valid = function (value) { return boardValid(value) && groupsShapeValid(value?.squadGroups); };
  if (typeof trainingValid === 'function') {
    const sessionValid = trainingValid;
    trainingValid = function (s) { return sessionValid(s) && (s.group === undefined || text(s.group, 40)) && (s.groupName === undefined || text(s.groupName, 30)); };
  }

  const groups = () => { const g = squadDocument()?.squadGroups; return g && groupsShapeValid(g) ? g.groups : []; };
  const groupName = (id) => groups().find((g) => g.id === id)?.name || '';
  // Groupes du joueur (seulement ceux qui existent encore) ; groupOf garde le premier pour les anciens appels.
  const groupsOf = (p) => { const ids = Array.isArray(p?.groups) ? p.groups : p?.group ? [p.group] : []; const known = groups(); return ids.filter((id) => known.some((g) => g.id === id)); };
  const inGroup = (p, gid) => groupsOf(p).includes(gid);
  const groupOf = (p) => groupsOf(p)[0] || '';
  const mineKey = () => (typeof coachTeamBaseKey === 'function' ? coachTeamBaseKey('vestiaire-my-group') : 'vestiaire-my-group') + ':' + (activeCoachTeam?.id || '');
  const mine = () => { try { const id = localStorage.getItem(mineKey()) || ''; return groups().some((g) => g.id === id) ? id : ''; } catch { return ''; } };
  let view = null, showAllSessions = false; // view : null = suivre « Mon groupe » ; NONE = joueurs sans groupe
  function setMine(id) {
    try { id ? localStorage.setItem(mineKey(), id) : localStorage.removeItem(mineKey()); } catch {}
    view = null; showAllSessions = false; refresh(); redrawLists();
  }
  const currentView = () => view || mine();
  window.cruzaSquadGroups = { groups, groupOf, groupsOf, inGroup, mine, groupName };

  // Écriture : on passe par squadSave, qui garde les autres champs du document de l'effectif.
  function writeGroups(list, players) {
    const d = squadDocument();
    if (!d) { notify('Ajoutez d’abord des joueurs à votre effectif.'); return false; }
    const before = d.squadGroups;
    if (list.length) d.squadGroups = { version: 1, groups: list }; else delete d.squadGroups;
    const ok = squadSave(players || structuredClone(squadPlayers()));
    if (!ok) { if (before === undefined) delete d.squadGroups; else d.squadGroups = before; }
    return ok;
  }
  // Range la liste des groupes du joueur (et retire l'ancien champ à un seul groupe).
  function applyGroups(p, list) { delete p.group; if (list.length) p.groups = list; else delete p.groups; return p; }
  function togglePlayerGroup(id, gid) {
    const players = structuredClone(allPlayers()), p = players.find((x) => x.id === id);
    if (!p) return;
    const had = inGroup(p, gid), list = had ? groupsOf(p).filter((x) => x !== gid) : [...groupsOf(p), gid];
    applyGroups(p, list);
    if (squadSave(players)) { notify(p.name + (had ? ' retiré du groupe ' : ' ajouté au groupe ') + groupName(gid)); refresh(); }
  }

  // Liste des joueurs filtrée pendant l'affichage de l'effectif seulement.
  let filtering = null;
  const allPlayers = squadPlayers;
  squadPlayers = function () {
    const all = allPlayers();
    if (!filtering) return all;
    const list = all.filter((p) => (filtering === NONE ? !groupsOf(p).length : inGroup(p, filtering)));
    return list.length ? list : all; // groupe vide : la page affiche un message à la place
  };

  // Barre « Mon groupe » + gestion des groupes, au-dessus des filtres par poste.
  const bar = el('div', 'squad-groups');
  bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Groupes de l’effectif');
  const panel = el('div', 'squad-groups-panel'); panel.hidden = true;
  squadFilters.parentElement.insertBefore(bar, squadFilters);
  squadFilters.parentElement.insertBefore(panel, squadFilters);
  let pendingRemove = null, pendingTimer = 0;

  function chip(label, pressed, onclick, extra = '') {
    const b = el('button', 'squad-group-chip' + extra, label);
    b.type = 'button'; b.setAttribute('aria-pressed', String(pressed)); b.onclick = onclick; return b;
  }
  function paintBar() {
    const list = groups(), all = allPlayers(), sel = currentView();
    bar.replaceChildren();
    if (!list.length) {
      const create = el('button', 'squad-group-manage', '+ Créer des groupes (région, district…)');
      create.type = 'button'; create.onclick = () => { panel.hidden = !panel.hidden; paintPanel(); };
      bar.append(create); return;
    }
    bar.append(el('span', 'squad-groups-label', 'Mon groupe'));
    bar.append(chip('Tout l’effectif · ' + all.length, !sel, () => setMine('')));
    for (const g of list) bar.append(chip(g.name + ' · ' + all.filter((p) => inGroup(p, g.id)).length, sel === g.id, () => setMine(g.id)));
    const none = all.filter((p) => !groupsOf(p).length).length;
    if (none || sel === NONE) bar.append(chip('Sans groupe · ' + none, sel === NONE, () => { view = view === NONE ? null : NONE; refresh(); }, ' is-none'));
    const manage = el('button', 'squad-group-manage', panel.hidden ? 'Gérer les groupes' : 'Fermer');
    manage.type = 'button'; manage.setAttribute('aria-expanded', String(!panel.hidden));
    manage.onclick = () => { panel.hidden = !panel.hidden; paintBar(); paintPanel(); };
    bar.append(manage);
  }
  function paintPanel() {
    panel.replaceChildren();
    if (panel.hidden) return;
    const list = groups();
    panel.append(el('p', 'hint', 'Un groupe découpe l’effectif (ex. Région, District, U14). Cochez les groupes de chaque joueur sur sa carte : un joueur peut être dans plusieurs groupes. Changer de groupe ne fait perdre aucune présence.'));
    for (const g of list) {
      const row = el('div', 'squad-group-row'), name = el('input'), remove = el('button', 'squad-group-remove', pendingRemove === g.id ? 'Confirmer le retrait' : 'Retirer');
      name.value = g.name; name.maxLength = 30; name.setAttribute('aria-label', 'Nom du groupe ' + g.name);
      name.onchange = () => {
        const v = name.value.trim();
        if (!v || list.some((x) => x.id !== g.id && x.name.toLocaleLowerCase('fr') === v.toLocaleLowerCase('fr'))) { notify('Choisissez un nom de groupe différent.'); name.value = g.name; return; }
        if (writeGroups(list.map((x) => (x.id === g.id ? { ...x, name: v } : x)))) refresh();
      };
      remove.type = 'button';
      remove.onclick = () => {
        if (pendingRemove !== g.id) { pendingRemove = g.id; clearTimeout(pendingTimer); pendingTimer = setTimeout(() => { pendingRemove = null; paintPanel(); }, 4000); paintPanel(); return; }
        pendingRemove = null;
        const players = structuredClone(allPlayers()).map((p) => (inGroup(p, g.id) || p.group === g.id ? applyGroups(p, groupsOf(p).filter((x) => x !== g.id)) : p));
        if (writeGroups(list.filter((x) => x.id !== g.id), players)) { notify('Groupe « ' + g.name + ' » retiré : ses joueurs restent dans l’effectif, sans groupe.'); refresh(); }
      };
      const count = allPlayers().filter((p) => inGroup(p, g.id)).length;
      row.append(name, el('small', '', count + ' joueur' + (count > 1 ? 's' : '')), remove);
      panel.append(row);
    }
    if (list.length < MAX_GROUPS) {
      const form = el('form', 'squad-group-add'), input = el('input'), add = el('button', 'primary', 'Ajouter le groupe');
      input.placeholder = list.length ? 'Nouveau groupe' : 'Ex. Région'; input.maxLength = 30; input.setAttribute('aria-label', 'Nom du nouveau groupe');
      add.type = 'submit';
      form.onsubmit = (event) => {
        event.preventDefault();
        const v = input.value.trim();
        if (!v) return input.focus();
        if (list.some((x) => x.name.toLocaleLowerCase('fr') === v.toLocaleLowerCase('fr'))) return notify('Ce groupe existe déjà.');
        if (writeGroups([...list, { id: 'g-' + crypto.randomUUID().slice(0, 8), name: v }])) { refresh(); panel.querySelector('.squad-group-add input')?.focus(); }
      };
      form.append(input, add); panel.append(form);
    }
  }
  // Sur chaque carte : les groupes du joueur, en pastilles à activer (plusieurs possibles).
  function paintCards(emptyGroup) {
    const list = groups();
    for (const card of squadList.querySelectorAll('.squad-card[data-player-id]')) {
      card.querySelector('.squad-group-pick')?.remove();
      const p = allPlayers().find((x) => x.id === card.dataset.playerId);
      if (!p) continue;
      if (emptyGroup) { card.hidden = true; continue; }
      if (!list.length) continue;
      const box = el('div', 'squad-group-pick');
      box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Groupes de ' + p.name);
      box.append(el('span', '', 'Groupes'));
      for (const g of list) {
        const on = inGroup(p, g.id), b = el('button', 'squad-group-toggle', (on ? '✓ ' : '+ ') + g.name);
        b.type = 'button'; b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-label', g.name + ' · ' + p.name + (on ? ' (dans ce groupe)' : ''));
        b.onclick = () => togglePlayerGroup(p.id, g.id);
        box.append(b);
      }
      (card.querySelector('.squad-player-info') || card).append(box);
    }
    squadList.querySelector('.squad-group-empty')?.remove();
    if (emptyGroup) squadList.prepend(el('p', 'hint squad-group-empty', 'Aucun joueur dans ce groupe pour l’instant. Choisissez « Tout l’effectif », puis cochez ce groupe sur la carte de chaque joueur.'));
  }

  const renderSquadAll = squadRender;
  squadRender = function (...args) {
    const sel = currentView();
    const emptyGroup = !!sel && !allPlayers().some((p) => (sel === NONE ? !groupsOf(p).length : inGroup(p, sel))) && allPlayers().length > 0;
    filtering = sel && !emptyGroup ? sel : null;
    try { return renderSquadAll.apply(this, args); }
    finally { filtering = null; paintBar(); paintPanel(); paintCards(emptyGroup); }
  };

  // Séance : choix du groupe dans « Le groupe et le rendez-vous ».
  const categoryField = typeof $ === 'function' ? $('training-category')?.closest('label') : null;
  let sessionField = null, sessionSelect = null;
  if (categoryField) {
    sessionField = el('label', 'training-squad-group'); sessionSelect = el('select'); sessionSelect.id = 'training-squad-group';
    sessionField.append(document.createTextNode('Groupe'), sessionSelect);
    categoryField.after(sessionField);
    sessionSelect.onchange = () => {
      const id = sessionSelect.value;
      if (id) { currentTraining.group = id; currentTraining.groupName = groupName(id); } else { delete currentTraining.group; delete currentTraining.groupName; }
      alignCount(id);
      if (typeof saveTrainingDraft === 'function') saveTrainingDraft();
    };
  }
  // « Joueurs présents » et « Dont gardiens » suivent l'effectif du groupe (au moins 2 joueurs, sinon on ne touche à rien).
  function alignCount(gid) {
    const list = gid ? allPlayers().filter((p) => inGroup(p, gid)) : allPlayers();
    if (list.length < 2 || list.length > 80) return;
    const keepers = Math.min(12, list.length - 2, list.filter((p) => squadPlayerPositions(p).some((x) => /gardien|keeper/i.test(x))).length);
    for (const [id, value] of [['training-players', list.length], ['training-keepers', keepers]]) {
      const input = $(id);
      if (input) { input.value = String(value); input.setCustomValidity?.(''); }
    }
    currentTraining.players = list.length; currentTraining.keepers = keepers;
  }
  function paintSessionField() {
    if (!sessionField || typeof currentTraining === 'undefined' || !currentTraining) return;
    // L'écran « On vérifie » déplace la ligne Catégorie : le groupe la suit, avec le même style de ligne.
    const category = $('training-category')?.closest('label');
    if (category && category.nextElementSibling !== sessionField) category.after(sessionField);
    sessionField.classList.toggle('p2-row', !!category?.classList.contains('p2-row'));
    const list = groups();
    sessionField.hidden = !list.length && !currentTraining.group;
    // Nouvelle séance (pas encore enregistrée) : elle part sur « Mon groupe ».
    const saved = typeof trainingLibrary !== 'undefined' && trainingLibrary.some((s) => s.id === currentTraining.id);
    if (currentTraining.group === undefined && !saved && !currentTraining.attendance && mine()) {
      currentTraining.group = mine(); currentTraining.groupName = groupName(mine()); alignCount(mine());
      if (typeof saveTrainingDraft === 'function') saveTrainingDraft();
    }
    const options = [new Option('Tout l’effectif', ''), ...list.map((g) => new Option(g.name, g.id))];
    if (currentTraining.group && !list.some((g) => g.id === currentTraining.group)) options.push(new Option((currentTraining.groupName || 'Groupe retiré') + ' (retiré)', currentTraining.group));
    sessionSelect.replaceChildren(...options);
    sessionSelect.value = currentTraining.group || '';
  }
  if (typeof syncTrainingForm === 'function') {
    const syncForm = syncTrainingForm;
    syncTrainingForm = function (...args) { const r = syncForm.apply(this, args); paintSessionField(); return r; };
  }

  // Présences : pour une séance d'un groupe, seuls ses joueurs sont inclus d'office (les autres restent ajoutables).
  if (typeof trainingOpenAttendance === 'function') {
    const openAttendance = trainingOpenAttendance;
    trainingOpenAttendance = function (...args) {
      const gid = currentTraining?.group;
      if (!gid || currentTraining.attendance || !groups().some((g) => g.id === gid) || !allPlayers().some((p) => inGroup(p, gid))) return openAttendance.apply(this, args);
      const keeper = (p) => squadPlayerPositions(p).some((x) => /gardien|keeper/i.test(x));
      const rows = allPlayers().map((p) => ({ id: p.id, name: p.name, status: 'uncertain', keeper: keeper(p), included: inGroup(p, gid) }))
        .sort((a, b) => Number(b.included) - Number(a.included));
      currentTraining.attendance = { version: 1, source: 'manual', date: currentTraining.date, time: currentTraining.time, validatedAt: '', rows };
      try { return openAttendance.apply(this, args); }
      finally {
        // La feuille pré-remplie n'est qu'un point de départ : rien n'est enregistré tant que l'éducateur ne l'a pas fait.
        if (currentTraining.attendance?.validatedAt === '' && JSON.stringify(currentTraining.attendance.rows) === JSON.stringify(rows)) {
          delete currentTraining.attendance;
          if (typeof saveTrainingDraft === 'function') saveTrainingDraft();
        }
        const dialog = $('training-attendance-dialog');
        if (dialog?.open && !dialog.querySelector('.attendance-group-note')) {
          const note = el('p', 'hint attendance-group-note', 'Groupe ' + groupName(gid) + ' : ses joueurs sont inclus d’office. Pour un renfort, cochez « Inclure » sur sa ligne.');
          dialog.querySelector('.completion-status')?.before(note);
        }
      }
    };
  }

  // Mes séances et agenda : avec « Mon groupe », les séances des autres groupes sont masquées (un clic pour tout voir).
  function paintSessions() {
    const sel = mine(), cards = [...document.querySelectorAll('.training-saved-card[data-session-id],.coach-agenda-card[data-session-id]')];
    const hiddenBy = new Map();
    for (const card of cards) {
      const s = typeof trainingLibrary !== 'undefined' ? trainingLibrary.find((x) => x.id === card.dataset.sessionId) : null;
      card.querySelector('.session-group-badge')?.remove();
      if (s?.group) {
        const badge = el('span', 'session-group-badge', groupName(s.group) || s.groupName || 'Groupe retiré');
        const head = card.querySelector('h3,h4,strong'); if (head) head.after(badge); else card.prepend(badge);
      }
      const hide = !!sel && !showAllSessions && !!s?.group && s.group !== sel;
      card.classList.toggle('is-other-group', hide);
      if (hide) hiddenBy.set(card.parentElement, (hiddenBy.get(card.parentElement) || 0) + 1);
    }
    // Compteurs : chaque rubrique compte ses séances visibles et disparaît si elle est vide (« Mes séances » compte aussi les visibles).
    for (const sector of document.querySelectorAll('.training-session-sector')) {
      const span = sector.querySelector(':scope > h3 > span');
      const all = sector.querySelectorAll('.training-saved-card[data-session-id]').length, shown = sector.querySelectorAll('.training-saved-card[data-session-id]:not(.is-other-group)').length;
      if (span) { span.dataset.total ??= span.textContent; span.textContent = sel && !showAllSessions ? String(shown) : span.dataset.total; }
      sector.classList.toggle('is-other-group', !!all && !shown);
    }
    document.querySelectorAll('.session-group-note').forEach((n) => n.remove());
    const parents = new Set(cards.map((c) => c.parentElement));
    // Agenda : les séances des autres groupes sont déjà retirées à la source, on le dit au-dessus du calendrier.
    const others = (typeof trainingLibrary !== 'undefined' ? trainingLibrary : []).filter((x) => x.group && x.group !== sel).length;
    for (const calendar of document.querySelectorAll('.agenda-calendar')) { parents.add(calendar.parentElement); hiddenBy.set(calendar.parentElement, others); }
    for (const parent of parents) {
      const count = hiddenBy.get(parent) || 0;
      if (!sel || (!count && !showAllSessions)) continue;
      const note = el('p', 'session-group-note'), toggle = el('button', 'session-group-toggle', showAllSessions ? 'Seulement mon groupe' : 'Tout voir');
      toggle.type = 'button';
      toggle.onclick = () => { showAllSessions = !showAllSessions; redrawLists(); paintSafe(); };
      note.append(document.createTextNode(showAllSessions ? 'Toutes les séances sont affichées.' : 'Mon groupe : ' + groupName(sel) + ' · ' + count + ' séance' + (count > 1 ? 's' : '') + ' d’autres groupes masquée' + (count > 1 ? 's' : '') + '.'), toggle);
      const calendar = parent.querySelector(':scope > .agenda-calendar');
      if (calendar) calendar.before(note); else parent.prepend(note);
    }
  }
  // Agenda, bandeau « Prochaine séance » et accueil lisent tous agendaCalendarEvents : avec « Mon groupe »,
  // les séances enregistrées pour un autre groupe n'y apparaissent plus (les créneaux sans séance restent).
  if (typeof agendaCalendarEvents === 'function') {
    const events = agendaCalendarEvents;
    agendaCalendarEvents = function (...args) {
      const list = events.apply(this, args), sel = mine();
      if (!sel || showAllSessions || !Array.isArray(list)) return list;
      return list.filter((e) => !(e?.kind === 'training' && e.session?.group && e.session.group !== sel));
    };
  }
  function redrawLists() {
    for (const name of ['renderTrainingLibrary', 'renderCoachAgenda']) try { if (typeof window[name] === 'function') window[name](); } catch {}
  }
  // Les listes de séances sont redessinées par plusieurs fichiers : on repasse dès que des cartes apparaissent.
  const CARDS = '.training-saved-card,.coach-agenda-card,.agenda-calendar';
  let paintTimer = 0;
  const watch = new MutationObserver((records) => {
    if (records.some((r) => [...r.addedNodes].some((n) => n.nodeType === 1 && (n.matches(CARDS) || n.querySelector(CARDS))))) {
      clearTimeout(paintTimer); paintTimer = setTimeout(paintSafe, 30);
    }
  });
  watch.observe(document.body, { childList: true, subtree: true });
  function paintSafe() { try { paintSessions(); } catch {} watch.takeRecords(); }

  // Fiche « Modifier » / « Nouveau joueur » : cases à cocher des groupes (cachées s'il n'y a pas de groupe).
  document.addEventListener('DOMContentLoaded', () => {
    if (typeof squadSubmit === 'undefined') return;
    const field = el('fieldset', 'report-field squad-editor-groups');
    field.hidden = true;
    squadSubmit.before(field);
    let shown = false;
    const fields = window.squadProfileFields;
    window.squadProfileFields = {
      fill(player) {
        fields?.fill(player);
        const list = groups();
        shown = list.length > 0;
        field.hidden = !shown;
        field.replaceChildren(el('legend', '', 'Groupes'));
        if (!shown) return;
        // Nouveau joueur : coché d'office dans le groupe affiché.
        const current = player ? groupsOf(player) : (currentView() && currentView() !== NONE ? [currentView()] : []);
        for (const g of list) {
          const label = el('label', 'squad-editor-group'), box = el('input');
          box.type = 'checkbox'; box.value = g.id; box.checked = current.includes(g.id);
          label.append(box, document.createTextNode(' ' + g.name));
          field.append(label);
        }
        field.append(el('small', 'hint', 'Un joueur peut être dans plusieurs groupes.'));
      },
      value() {
        const base = fields?.value() || {};
        if (!shown) return base;
        const list = [...field.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value);
        return { ...base, group: undefined, groups: list.length ? list : undefined };
      },
    };
  });

  function refresh() {
    if (!squadDialog.hidden) squadRender(); else { paintBar(); paintPanel(); }
    paintSessionField();
    paintSafe();
  }
  refresh();
  // Certains écrans de séance se construisent après ce fichier : on replace le champ une fois la page prête.
  if (document.readyState === 'complete') setTimeout(paintSessionField, 0); else addEventListener('load', () => setTimeout(paintSessionField, 0), { once: true });
})();
