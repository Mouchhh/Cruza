// Présences de séance, au doigt (demande d'Hugo pour cocher 16 présents parmi 40 au téléphone) :
// - une ligne compacte par joueur : nom, étiquette du groupe, un grand bouton présent / pas coché, « G » discret ;
// - le statut détaillé (blessé, autre motif, gardien, inclure) s'ouvre seulement avec « ⋯ » ;
// - en haut : recherche, filtres de groupe (squad-groups.js), « Tout cocher / Tout décocher » sur les joueurs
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
      if (keeper?.checked) { if (!badge.isConnected) name.firstChild.after(badge); } else badge.remove();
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
        const rows = [...list.querySelectorAll('.attendance-row')], present = rows.filter((r) => r.querySelector(':scope > select')?.value === 'present').length, visible = shown().length;
        const sel = rows.filter((r) => r.querySelector(':scope > select')?.value === 'present'), keepers = sel.filter((r) => r.querySelector(':scope > label input[type=checkbox]')?.checked).length;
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
    dialog.querySelector('.att-search')?.dispatchEvent(new Event('input'));
    dialog.cruzaAttendanceCount?.();
  }

  const open = trainingOpenAttendance;
  trainingOpenAttendance = function (...args) {
    const out = open.apply(this, args);
    const dialog = $('training-attendance-dialog');
    if (dialog?.open && !dialog.cruzaCompact) {
      dialog.cruzaCompact = true; dialog.classList.add('att-compact');
      enhance(dialog);
      // « Ajouter un joueur » redessine la liste : on refait les lignes.
      new MutationObserver((records) => {
        if (records.some((r) => [...r.addedNodes].some((n) => n.nodeType === 1 && n.matches?.('.attendance-row')))) enhance(dialog);
      }).observe(dialog, { childList: true, subtree: true });
    }
    return out;
  };
})();
