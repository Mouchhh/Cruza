// Bilan, « Présences & temps de jeu », au doigt (même logique que les présences de séance) :
// - une ligne compacte par joueur : nom, étiquette du groupe, minutes ;
// - en haut : compteur « N ont joué », recherche, filtres de groupe (squad-groups.js),
//   « Tout le match » (remplit les cases vides des joueurs affichés avec la durée du match) et « Tout effacer »
//   (vide les cases des joueurs affichés), chacun réversible avec « Annuler ».
// Les cases d'origine restent la source : chaque geste les règle puis envoie « input » (enregistrement habituel).
(() => {
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const minuteOf = (line) => line.querySelector('input[aria-label^="Minutes jouées"]');
  const nameOf = (line) => (line.querySelector(':scope > span')?.firstChild?.textContent || '').trim();

  function enhance(panel) {
    const lines = [...panel.querySelectorAll('.report-minute-line')];
    if (!lines.length) return;
    panel.classList.add('rep-compact');
    let tools = panel.querySelector(':scope > .rep-tools');
    if (!tools) {
      tools = el('div', 'rep-tools');
      const count = el('strong', 'rep-count'), search = el('input', 'rep-search'), all = el('button', 'export rep-all'), none = el('button', 'export rep-none', 'Tout effacer'), undo = el('button', 'export rep-undo', 'Annuler');
      search.type = 'search'; search.placeholder = 'Rechercher un joueur'; search.setAttribute('aria-label', 'Rechercher un joueur');
      all.type = none.type = undo.type = 'button'; undo.hidden = true; count.setAttribute('role', 'status');
      tools.append(count, search, all, none, undo);
      let previous = null;
      const rows = () => [...panel.querySelectorAll('.report-minute-line')];
      const shown = () => rows().filter((l) => !l.classList.contains('squad-list-hidden') && !l.classList.contains('rep-search-hidden'));
      const duration = () => Number(panel.querySelector('.bilan-duration input')?.value || currentReport?.info?.duration) || 90;
      const write = (input, value) => { if (input.disabled || input.readOnly || input.value === value) return; input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); };
      const remember = (list) => { previous = list.map((l) => [nameOf(l), minuteOf(l)?.value ?? '']); undo.hidden = false; };
      search.oninput = () => {
        const q = norm(search.value).trim();
        for (const l of rows()) l.classList.toggle('rep-search-hidden', !!q && !norm(nameOf(l)).includes(q));
        paint();
      };
      all.onclick = () => { const list = shown().filter((l) => minuteOf(l) && minuteOf(l).value === ''); remember(list); for (const l of list) write(minuteOf(l), String(duration())); paint(); };
      none.onclick = () => { const list = shown().filter((l) => minuteOf(l)?.value); remember(list); for (const l of list) write(minuteOf(l), ''); paint(); };
      undo.onclick = () => {
        if (!previous) return;
        const byName = new Map(); for (const l of rows()) { const k = nameOf(l); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(l); }
        for (const [name, value] of previous) { const l = byName.get(name)?.shift(); if (l && minuteOf(l)) write(minuteOf(l), value); }
        previous = null; undo.hidden = true; paint();
      };
      function paint() {
        const list = rows(), played = list.filter((l) => Number(minuteOf(l)?.value) > 0).length, visible = shown().length, d = duration();
        count.textContent = played + (played > 1 ? ' ont joué' : ' a joué');
        all.textContent = 'Tout le match · ' + d + ' min' + (visible < list.length ? ' (' + visible + ')' : '');
        none.textContent = 'Tout effacer' + (visible < list.length ? ' (' + visible + ')' : '');
      }
      panel.addEventListener('input', (event) => { if (event.target.matches('input[aria-label^="Minutes jouées"], .bilan-duration input')) paint(); });
      new MutationObserver(paint).observe(panel, { attributes: true, attributeFilter: ['class'], subtree: true });
      panel.cruzaRepPaint = paint;
      new ResizeObserver(() => panel.style.setProperty('--rep-tools-h', tools.offsetHeight + 'px')).observe(tools);
    }
    const anchor = panel.querySelector(':scope > .squad-list-groups') || lines[0];
    if (tools.nextElementSibling !== anchor) anchor.before(tools);
    tools.querySelector('.rep-search')?.dispatchEvent(new Event('input'));
  }

  let timer = 0;
  const run = () => { const panel = document.getElementById('report-players-panel'); if (panel) { try { enhance(panel); } catch {} } watch.takeRecords(); };
  const watch = new MutationObserver((records) => {
    if (records.some((r) => [...r.addedNodes].some((n) => n.nodeType === 1 && !n.matches?.('.rep-tools') && (n.id === 'report-players-panel' || n.matches?.('.report-minute-line,.squad-list-groups') || n.querySelector?.('#report-players-panel,.report-minute-line'))))) {
      clearTimeout(timer); timer = setTimeout(run, 40);
    }
  });
  watch.observe(document.body, { childList: true, subtree: true });
  run();
})();
