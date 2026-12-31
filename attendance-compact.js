// Présences de séance, au doigt (demande d'Hugo pour cocher 16 présents parmi 40 au téléphone) :
// - une ligne compacte par joueur : nom, étiquette du groupe, un grand bouton présent / pas coché, « G » discret ;
// - le statut détaillé (blessé, autre motif, gardien, inclure) s'ouvre seulement avec « ⋯ » ;
// - en haut : recherche, filtre « Tous » ou un groupe à la fois, « Tout cocher / Tout décocher » sur les joueurs
//   affichés, et le compteur « 16 présents ».
// Les contrôles d'origine restent la source : chaque geste les règle puis envoie « change ».
(() => {
  if (typeof trainingOpenAttendance !== 'function') return;
  const LABEL = { present: 'Présent', absent: 'Absent', injured: 'Blessé', other: 'Autre motif', uncertain: 'Pas coché' };
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  function enhanceRow(row) {
    if (row.dataset.compact) return;
    const name = row.querySelector(':scope > strong'), select = row.querySelector(':scope > select');
    const [keeper] = row.querySelectorAll(':scope > label input[type=checkbox]');
    if (!name || !select) return;
    row.dataset.compact = '1';
    const toggle = el('button', 'att-toggle'); toggle.type = 'button';
    const more = el('button', 'att-more', '⋯'); more.type = 'button';
    more.setAttribute('aria-label', 'Statut détaillé · ' + name.firstChild.textContent.trim()); more.setAttribute('aria-expanded', 'false');
    const badge = el('span', 'att-keeper', 'G'); badge.title = 'Gardien'; badge.setAttribute('aria-label', 'gardien');
    name.after(toggle, more);
    const paint = () => {
      const status = select.value, who = name.firstChild.textContent.trim();
      toggle.dataset.status = status; toggle.textContent = status === 'present' ? '✓ Présent' : LABEL[status] || status;
      toggle.setAttribute('aria-pressed', String(status === 'present'));
      toggle.setAttribute('aria-label', who + ' : ' + (LABEL[status] || status) + (status === 'present' ? '. Toucher pour décocher' : '. Toucher pour cocher présent'));
      if (keeper ? keeper.checked : row.dataset.keeper === '1') { if (!badge.isConnected) name.firstChild.after(badge); } else badge.remove();
    };
    toggle.onclick = () => { set(row, select.value === 'present' ? 'uncertain' : 'present'); };
    more.onclick = () => { const open = !row.classList.contains('att-open'); row.classList.toggle('att-open', open); more.setAttribute('aria-expanded', String(open)); };
    select.addEventListener('change', paint); keeper?.addEventListener('change', paint);
    row.cruzaPaint = paint; paint();
  }
  function set(row, status) {
    const select = row.querySelector(':scope > select');
    if (!select || select.value === status) return;
    select.value = status; select.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // Filtre de groupe : il masque des lignes à l'écran, il ne coche, ne décoche et n'enlève personne.
  function paintGroups(dialog, list) {
    const api = window.cruzaSquadGroups, groups = api?.groups() || [], rows = [...list.querySelectorAll('.attendance-row')];
    dialog.querySelector(':scope > .squad-list-groups')?.remove();
    const byId = new Map(squadPlayers().map((p) => [p.id, p])), idsOf = (row) => { const p = byId.get(row.dataset.playerId); return p ? api.groupsOf(p) : []; };
    // Un joueur vient d'être ajouté à la main : retour sur « Tous », sinon il serait masqué.
    if (!groups.some((g) => g.id === dialog.cruzaGroup) || rows.length > (dialog.cruzaRows || rows.length)) dialog.cruzaGroup = '';
    dialog.cruzaRows = rows.length;
    const bar = el('div', 'squad-list-groups'), counts = new Map();
    bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Afficher un groupe');
    for (const row of rows) {
      const ids = groups.length ? idsOf(row) : [], holder = row.querySelector(':scope > strong');
      for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
      holder?.querySelector('.squad-group-tag')?.remove();
      if (ids.length) holder?.append(el('span', 'squad-group-tag', ids.map(api.groupName).join(', ')));
      row.classList.toggle('squad-list-hidden', !!dialog.cruzaGroup && !ids.includes(dialog.cruzaGroup));
    }
    if (!groups.length) return;
    for (const [id, label, n] of [['', 'Tous', rows.length], ...groups.map((g) => [g.id, g.name, counts.get(g.id) || 0])]) {
      const b = el('button', 'squad-group-chip', label + ' · ' + n);
      b.type = 'button'; b.setAttribute('aria-pressed', String(dialog.cruzaGroup === id));
      b.onclick = () => { dialog.cruzaGroup = id; paintGroups(dialog, list); dialog.cruzaAttendanceCount?.(); dialog.querySelector('.squad-list-groups [aria-pressed=true]')?.focus({ preventScroll: true }); };
      bar.append(b);
    }
    list.before(bar);
  }

  function enhance(dialog) {
    const first = dialog.querySelector('.attendance-row'); if (!first) return;
    const list = first.parentElement;
    if (!dialog.querySelector('.att-tools')) {
      const tools = el('div', 'att-tools'), search = el('input', 'att-search'), all = el('button', 'export att-all', 'Tout cocher'), none = el('button', 'export att-none', 'Tout décocher'), count = el('strong', 'att-count');
      search.type = 'search'; search.placeholder = 'Rechercher un joueur'; search.setAttribute('aria-label', 'Rechercher un joueur');
      all.type = none.type = 'button'; count.setAttribute('role', 'status');
      const shown = () => [...list.querySelectorAll('.attendance-row')].filter((r) => !r.classList.contains('squad-list-hidden') && !r.classList.contains('att-search-hidden'));
      search.oninput = () => {
        const q = norm(search.value).trim();
        for (const r of list.querySelectorAll('.attendance-row')) r.classList.toggle('att-search-hidden', !!q && !norm(r.querySelector(':scope > strong')?.firstChild?.textContent).includes(q));
        paintCount();
      };
      all.onclick = () => { for (const r of shown()) set(r, 'present'); paintCount(); };
      none.onclick = () => { for (const r of shown()) if (r.querySelector(':scope > select')?.value === 'present') set(r, 'uncertain'); paintCount(); };
      function paintCount() {
        // Présent = coché et inclus, comme le total enregistré.
        const boxes = (r) => r.querySelectorAll(':scope > label input[type=checkbox]');
        const rows = [...list.querySelectorAll('.attendance-row')], visible = shown().length;
        const sel = rows.filter((r) => r.querySelector(':scope > select')?.value === 'present' && boxes(r)[1]?.checked !== false), present = sel.length;
        const keepers = sel.filter((r) => boxes(r)[0]?.checked || r.dataset.keeper === '1').length;
        const totals = dialog.querySelector(':scope > .completion-status')?.textContent || '';
        count.replaceChildren(document.createTextNode(present + (present > 1 ? ' présents' : ' présent')), el('small', '', keepers + ' G'));
        count.title = totals;
        all.textContent = visible < rows.length ? 'Tout cocher (' + visible + ')' : 'Tout cocher';
        none.textContent = visible < rows.length ? 'Tout décocher (' + visible + ')' : 'Tout décocher';
      }
      tools.append(count, search, all, none);
      list.before(tools);
      // Les filtres de groupe restent collés sous la barre quand on fait défiler la liste.
      new ResizeObserver(() => dialog.style.setProperty('--att-tools-h', tools.offsetHeight + 'px')).observe(tools);
      list.addEventListener('change', paintCount);
      dialog.cruzaAttendanceCount = paintCount;
      // Filtre de groupe (squad-groups.js) : le compte des joueurs affichés suit.
      new MutationObserver(paintCount).observe(list, { attributes: true, attributeFilter: ['class'], subtree: true });
    }
    for (const r of list.querySelectorAll('.attendance-row')) enhanceRow(r);
    paintGroups(dialog, list);
    dialog.querySelector('.att-search')?.dispatchEvent(new Event('input'));
    dialog.cruzaAttendanceCount?.();
  }

  // Aussi utilisé par la liste ouverte depuis l'agenda (player-attendance-sessions.js).
  function compact(dialog) {
    if (dialog?.open && !dialog.cruzaCompact) {
      dialog.cruzaCompact = true; dialog.classList.add('att-compact');
      enhance(dialog);
      // « Ajouter un joueur » redessine la liste : on refait les lignes.
      new MutationObserver((records) => {
        if (records.some((r) => [...r.addedNodes].some((n) => n.nodeType === 1 && n.matches?.('.attendance-row')))) enhance(dialog);
      }).observe(dialog, { childList: true, subtree: true });
    }
  }
  window.cruzaAttendanceCompact = compact;
  const open = trainingOpenAttendance;
  trainingOpenAttendance = function (...args) {
    const out = open.apply(this, args);
    compact($('training-attendance-dialog'));
    return out;
  };
})();
