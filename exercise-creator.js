// « Créer mon exercice » en 3 étapes, au style de la Bible :
// ① le thème (mêmes tuiles colorées que la Bible) ② le schéma, en une seule image ③ la fiche, avec son aperçu.
// Habille l'éditeur existant sans changer le format des exercices : le thème va dans block.clubObjective.
(() => {
  const AXES = [['ball', 'possede', '#2855a2'], ['loss', 'perd', '#b45309'], ['win', 'recupere', '#247342'], ['off', 'nepossede', '#b92635'], ['ludic', 'ludique', '#b8860b']];
  const MOMENT = Object.fromEntries(AXES.map(([axis, moment]) => [axis, moment]));
  const PLACE = new Set(['blue', 'red', 'keeper', 'ball', 'cone', 'disc', 'goal', 'mini', 'pole', 'dummy', 'hurdle', 'ladder', 'hoop', 'bib']);
  const TOOLS = [
    ['Bouger', [['select', 'Déplacer']]],
    ['Joueurs', [['blue', 'Joueur'], ['red', 'Adversaire'], ['keeper', 'Gardien'], ['ball', 'Ballon']]],
    ['Flèches', [['pass', 'Passe / frappe'], ['run', 'Course'], ['dribble', 'Conduite']]],
    ['Terrain', [['cone', 'Plot'], ['disc', 'Coupelle'], ['goal', 'But'], ['mini', 'Mini-but'], ['zone', 'Zone'], ['limit', 'Limite'], ['text', 'Texte']]],
  ];
  const MORE = [['coneLine', 'Ligne de coupelles'], ['pole', 'Jalon'], ['dummy', 'Mannequin'], ['hurdle', 'Haie'], ['ladder', 'Échelle'], ['hoop', 'Cerceau'], ['bib', 'Chasuble']];
  const NAMES = { blue: 'un joueur', red: 'un adversaire', keeper: 'un gardien', ball: 'un ballon', cone: 'un plot', disc: 'une coupelle', goal: 'un but', mini: 'un mini-but', pole: 'un jalon', dummy: 'un mannequin', hurdle: 'une haie', ladder: 'une échelle', hoop: 'un cerceau', bib: 'une chasuble' };
  const ARROW_NAMES = { pass: 'de passe ou de frappe (trait rouge)', run: 'de course (pointillé noir)', dribble: 'de conduite de balle (trait noir)', shot: 'de frappe (trait rouge)' };

  document.addEventListener('DOMContentLoaded', () => {
    const dialog = $('custom-training-dialog'), form = $('custom-training-form');
    const canvas = $('exercise-board-canvas'), editor = form?.querySelector('.exercise-editor');
    const left = form?.querySelector('.tactical-tools'), footer = form?.querySelector('.studio-footer');
    if (!dialog || !form || !canvas || !editor || !left || !footer) return;
    const heading = form.querySelector(':scope>.section-heading'), sheet = $('exercise-studio-sheet');
    const layout = form.querySelector('.studio-board-layout'), submit = form.querySelector('button[type=submit]');
    form.classList.add('cruza-creator');
    dialog.classList.add('cruza-creator-dialog');

    let step = 1, axis = '', sub = '', arrowKind = null, knownDrawings = 0, knownObjects = 0, restoreTool = null, before = null;
    const undo = [];

    // ---------- Étapes ----------
    const stepper = el('ol', 'creator-steps');
    const stepButtons = [[1, 'Thème'], [2, 'Schéma'], [3, 'Fiche']].map(([n, label]) => {
      const li = el('li'), b = el('button', 'creator-step');
      b.type = 'button'; b.dataset.step = n;
      b.append(el('span', 'creator-step-number', String(n)), el('span', 'creator-step-label', label));
      b.onclick = () => goStep(n);
      li.append(b); stepper.append(li); return b;
    });
    (heading.querySelector('.studio-intro') || heading.firstElementChild).after(stepper);

    // ---------- ① Thème ----------
    const themeStep = el('section', 'creator-theme');
    themeStep.append(el('h3', 'creator-title', 'Que travaille cet exercice ?'),
      el('p', 'creator-lead', 'Choisissez le moment du jeu, puis la zone. Votre exercice sera rangé à cet endroit dans la Bible.'));
    const axesBox = el('div', 'creator-axes'), subsBox = el('div', 'creator-subs');
    for (const [key, moment, color] of AXES) {
      const b = el('button', 'creator-axis', bmfCategories[key]?.label || key);
      b.type = 'button'; b.dataset.axis = key; b.dataset.moment = moment; b.style.setProperty('--moment-color', color);
      b.onclick = () => { axis = key; if (sub && bmfSubcategories[sub]?.axis !== key) sub = ''; paintTheme(); };
      axesBox.append(b);
    }
    themeStep.append(axesBox, subsBox);
    function paintTheme() {
      for (const b of axesBox.children) b.setAttribute('aria-pressed', String(b.dataset.axis === axis));
      subsBox.replaceChildren();
      const color = AXES.find(([k]) => k === axis)?.[2];
      if (axis) {
        subsBox.style.setProperty('--moment-color', color);
        subsBox.append(el('h4', 'creator-subtitle', axis === 'ludic' ? 'Quel type d’exercice ?' : 'Dans quelle zone ?'));
        const grid = el('div', 'creator-sub-grid');
        for (const [key, value] of Object.entries(bmfSubcategories)) {
          if (value.axis !== axis) continue;
          const [first, ...rest] = value.label.split(' · ');
          const b = el('button', 'creator-sub'); b.type = 'button'; b.dataset.sub = key;
          if (rest.length) b.append(el('span', 'creator-sub-zone', first), el('strong', '', rest.join(' · ')));
          else b.append(el('strong', '', first));
          b.setAttribute('aria-pressed', String(key === sub));
          b.onclick = () => { sub = key; paintTheme(); };
          grid.append(b);
        }
        subsBox.append(grid);
      }
      updateNav();
    }

    // ---------- ② Schéma ----------
    const tools = el('div', 'creator-tools');
    tools.setAttribute('role', 'toolbar'); tools.setAttribute('aria-label', 'Outils du schéma');
    const toolButtons = new Map();
    function toolIcon(key) {
      if (PLACE.has(key) && typeof cruzaDrawLabToken === 'function') {
        const icon = document.createElement('canvas'); icon.width = 96; icon.height = 72; icon.setAttribute('aria-hidden', 'true');
        const c = icon.getContext('2d'); c.translate(48, 36);
        const big = { goal: .62, mini: .9, ladder: .5, dummy: .6, hurdle: .7, hoop: .7, bib: .7, pole: .7 }[key] || 1;
        c.scale(big, big);
        cruzaDrawLabToken(c, { type: key, x: 0, y: 0, rotation: 0, scale: 1, label: '', color: { blue: '#2855a2', red: '#e41f28', keeper: '#edc641' }[key] || '#ffb23e' });
        if (['blue', 'red', 'keeper'].includes(key)) {
          c.font = '700 24px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = key === 'keeper' ? '#0d1b36' : '#fff'; c.fillText(key === 'keeper' ? 'G' : '1', 0, 1.5);
        }
        return icon;
      }
      const svg = {
        select: '<path d="M7 4v16l4.5-4.5 3 6 2.2-1-3-6H20Z" fill="#0d1b36"/>',
        pass: '<line x1="4" y1="20" x2="16" y2="8" stroke="#e5383b" stroke-width="2.4" stroke-linecap="round"/><path d="M20 4l-1.4 7.2-5.8-5.8Z" fill="#e5383b"/>',
        run: '<line x1="4" y1="20" x2="16" y2="8" stroke="#111" stroke-width="2.4" stroke-dasharray="3 2.4" stroke-linecap="round"/><path d="M20 4l-1.4 7.2-5.8-5.8Z" fill="#111"/>',
        dribble: '<line x1="4" y1="20" x2="16" y2="8" stroke="#111" stroke-width="2.4" stroke-linecap="round"/><path d="M20 4l-1.4 7.2-5.8-5.8Z" fill="#111"/>',
        shot: '<line x1="4" y1="20" x2="16" y2="8" stroke="#e5383b" stroke-width="2.4" stroke-linecap="round"/><path d="M20 4l-1.4 7.2-5.8-5.8Z" fill="#e5383b"/>',
        limit: '<line x1="12" y1="3" x2="12" y2="21" stroke="#1f6bff" stroke-width="2.4" stroke-dasharray="3.4 2.6"/><rect x="3.5" y="5.5" width="17" height="13" fill="none" stroke="#9fb3d1" stroke-width="1.2"/>',
        zone: '<rect x="3.5" y="5.5" width="17" height="13" fill="rgba(31,107,255,.1)" stroke="#1f6bff" stroke-width="1.8" stroke-dasharray="3 2.2"/>',
        coneLine: '<g fill="#ffd23f" stroke="#a07a00" stroke-width=".8"><ellipse cx="5" cy="12" rx="3" ry="1.9"/><ellipse cx="12" cy="12" rx="3" ry="1.9"/><ellipse cx="19" cy="12" rx="3" ry="1.9"/></g>',
        text: '<path d="M5 5h14M12 5v14M8.5 19h7" stroke="#0d1b36" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
      }[key] || '';
      const span = el('span', 'creator-tool-svg'); span.setAttribute('aria-hidden', 'true');
      span.innerHTML = '<svg viewBox="0 0 24 24" width="34" height="34">' + svg + '</svg>';
      return span;
    }
    function toolButton(key, label) {
      const b = el('button', 'creator-tool'); b.type = 'button'; b.dataset.tool = key; b.title = label;
      b.append(toolIcon(key), el('span', 'creator-tool-label', label));
      b.onclick = () => { pick(key); if (more.open && MORE.some(([k]) => k === key)) more.open = false; };
      toolButtons.set(key, b); return b;
    }
    for (const [name, list] of TOOLS) {
      const group = el('div', 'creator-tool-group'); group.setAttribute('role', 'group'); group.setAttribute('aria-label', name);
      group.append(el('span', 'creator-tool-group-name', name));
      const row = el('div', 'creator-tool-row'); for (const [key, label] of list) row.append(toolButton(key, label));
      group.append(row); tools.append(group);
    }
    const more = el('details', 'creator-more'), moreSummary = el('summary', 'creator-tool');
    moreSummary.append(el('span', 'creator-tool-svg', '＋'), el('span', 'creator-tool-label', 'Plus'));
    const moreRow = el('div', 'creator-more-list'); for (const [key, label] of MORE) moreRow.append(toolButton(key, label));
    more.append(moreSummary, moreRow);
    tools.lastElementChild.querySelector('.creator-tool-row').append(more);
    document.addEventListener('pointerdown', (e) => { if (more.open && !more.contains(e.target)) more.open = false; });

    const hint = el('p', 'creator-hint'); hint.setAttribute('aria-live', 'polite');
    const textField = $('exercise-drawing-text')?.closest('label');
    const helpRow = el('div', 'creator-help-row'); helpRow.append(hint); if (textField) helpRow.append(textField);

    // Élément sélectionné : tourner, taille, dupliquer, supprimer.
    const selection = el('div', 'creator-selection'); selection.hidden = true;
    const selName = el('strong', 'creator-selection-name');
    const turn = el('button', 'export', '↻ Tourner'), colour = el('button', 'export', 'Couleur'), copy = el('button', 'export', 'Dupliquer'), remove = el('button', 'export creator-danger', 'Supprimer');
    for (const b of [turn, colour, copy, remove]) b.type = 'button';
    // Le nuancier de couleur existant ne s'ouvre que sur demande (il cachait le terrain).
    colour.onclick = () => dialog.classList.toggle('creator-colors');
    let lastSelected = null;
    const sizeLabel = $('exercise-scale')?.closest('label');
    if (sizeLabel) { sizeLabel.firstChild.textContent = 'Taille '; sizeLabel.classList.add('creator-size'); }
    selection.append(selName, turn, colour, ...(sizeLabel ? [sizeLabel] : []), copy, remove);
    turn.onclick = () => { const o = selected(); if (!o) return; remember(); $('exercise-rotation').value = String((Math.round(o.rotation / 45) * 45 + 45) % 360); $('exercise-rotation').dispatchEvent(new Event('change')); };
    copy.onclick = () => { remember(); $('exercise-duplicate').click(); };
    remove.onclick = () => {
      remember();
      if (exerciseSelected) $('exercise-delete').click();
      else if (window.cruzaLabZoneSelection) { exerciseDraft.drawings = (exerciseDraft.drawings || []).filter((d) => d !== window.cruzaLabZoneSelection); window.cruzaLabZoneSelection = null; exerciseEnabled = true; exerciseEditorRefresh(); }
    };
    $('exercise-scale')?.addEventListener('pointerdown', remember);

    // Sous le terrain : annuler, réglages simples du terrain, tout effacer.
    const terrain = el('div', 'creator-terrain');
    const undoButton = el('button', 'export'); undoButton.type = 'button';
    undoButton.append('↶ ', el('span', 'creator-long', 'Annuler')); undoButton.setAttribute('aria-label', 'Annuler la dernière modification');
    undoButton.onclick = () => {
      const last = undo.pop(); if (!last) return;
      exercisePlayback++; exerciseDraft = JSON.parse(last); exerciseSelected = null; window.cruzaLabZoneSelection = null;
      knownDrawings = (exerciseDraft.drawings || []).length; knownObjects = exerciseDraft.frames[0].objects.length; exerciseEnabled = true; exerciseEditorRefresh();
    };
    // Surface de jeu : zone libre (taille et forme au choix), terrain entier ou demi-terrain.
    const surface = el('div', 'creator-surface'), surfaceGroup = el('div', 'creator-segs');
    const surfaceButtons = [['free', 'Zone libre'], ['full', 'Terrain'], ['half', 'Demi-terrain']].map(([k, t]) => {
      const b = el('button', 'creator-seg', t); b.type = 'button'; b.dataset.surface = k; b.onclick = () => setSurface(k); return b;
    });
    surfaceGroup.append(...surfaceButtons);
    const shapeGroup = el('div', 'creator-segs creator-shapes');
    const shapeButtons = [
      ['rect', 'Rectangle', '<rect x="3" y="6" width="18" height="12" fill="none" stroke="currentColor" stroke-width="2"/>'],
      ['rounded', 'Coins arrondis', '<rect x="3" y="6" width="18" height="12" rx="4.5" fill="none" stroke="currentColor" stroke-width="2"/>'],
      ['round', 'Rond', '<ellipse cx="12" cy="12" rx="9" ry="6.5" fill="none" stroke="currentColor" stroke-width="2"/>'],
    ].map(([k, t, icon]) => {
      const b = el('button', 'creator-seg creator-shape'); b.type = 'button'; b.dataset.shape = k; b.title = t; b.setAttribute('aria-label', 'Forme : ' + t);
      b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' + icon + '</svg>'; b.onclick = () => setShape(k); return b;
    });
    shapeGroup.append(...shapeButtons);
    const areaBox = el('div', 'creator-area'); areaBox.append(shapeGroup); // longueur et largeur ajoutées avec la fiche
    surface.append(el('span', 'creator-area-title', 'Surface'), surfaceGroup, areaBox);
    const readArea = () => {
      const length = Number($('custom-training-length')?.value), width = Number($('custom-training-width')?.value);
      return length >= 5 && length <= 120 && width >= 5 && width <= 120 ? { length, width } : null;
    };
    const surfaceMode = () => (exerciseDraft?.half ? 'half' : exerciseDraft?.area ? 'free' : exerciseDraft?.lines ? 'full' : 'free');
    function setLines(v) { exerciseDraft.lines = v; const box = $('exercise-lines'); if (box) box.checked = v; }
    function setSurface(mode) {
      if (!exerciseDraft) return; remember();
      const shape = exerciseDraft.area?.shape;
      delete exerciseDraft.half; delete exerciseDraft.area; setLines(mode === 'full');
      if (mode === 'half') exerciseDraft.half = true;
      if (mode === 'free') { const a = readArea(); if (a) exerciseDraft.area = shape ? { ...a, shape } : a; }
      exerciseEnabled = true; exerciseEditorRefresh();
    }
    function setShape(shape) {
      if (!exerciseDraft) return; remember();
      const a = exerciseDraft.area || readArea(); if (!a) return;
      delete exerciseDraft.half; setLines(false);
      exerciseDraft.area = { length: a.length, width: a.width, ...(shape === 'rect' ? {} : { shape }) };
      exerciseEnabled = true; exerciseEditorRefresh();
    }
    function paintSurface() {
      const mode = surfaceMode(), shape = exerciseDraft?.area?.shape || 'rect';
      for (const b of surfaceButtons) b.setAttribute('aria-pressed', String(b.dataset.surface === mode));
      for (const b of shapeButtons) b.setAttribute('aria-pressed', String(b.dataset.shape === shape));
      areaBox.hidden = mode !== 'free';
    }
    const numbers = left.querySelector('.exercise-quick-adjustments input[type=checkbox]')?.closest('label');
    if (numbers) numbers.classList.add('creator-check');
    // « Découpage » retiré de la barre (demande d'Hugo) : le réglage reste lu pour les anciens exercices.
    const clear = el('button', 'export creator-danger', 'Tout effacer'); clear.type = 'button';
    // Sans fenêtre de confirmation (bloquée dans certains navigateurs) : « Annuler » remet tout.
    clear.onclick = () => {
      if (!exerciseDraft) return;
      remember(); exercisePlayback++;
      exerciseDraft.frames = [{ objects: [] }]; exerciseDraft.drawings = [];
      exerciseFrame = 0; exerciseSelected = null; window.cruzaLabZoneSelection = null; knownDrawings = 0; knownObjects = 0;
      exerciseEnabled = true; exerciseEditorRefresh();
      notify('Terrain effacé. Touchez « Annuler » pour le retrouver.');
    };
    terrain.append(surface, ...(numbers ? [numbers] : []), clear);

    layout.before(tools, helpRow);
    helpRow.append(selection);
    const zoneProps = form.querySelector('.exercise-live-properties'); if (zoneProps) helpRow.append(zoneProps);
    layout.after(terrain);

    const current = () => left.querySelector('button[aria-pressed="true"]')?.dataset.tool || 'select';
    const shown = () => { const t = current(); if (t !== 'pass') arrowKind = null; return arrowKind && t === 'pass' ? arrowKind : t; };
    const selected = () => exerciseDraft?.frames[exerciseFrame]?.objects.find((o) => o.id === exerciseSelected);
    function pick(key) {
      arrowKind = ['dribble', 'shot', 'limit'].includes(key) ? key : null;
      window.cruzaLabPendingArrow?.(arrowKind);
      left.querySelector('button[data-tool="' + (arrowKind ? 'pass' : key) + '"]')?.click();
      syncTools();
    }
    function syncTools() {
      const key = shown();
      window.cruzaLabPendingArrow?.(arrowKind);
      for (const [k, b] of toolButtons) b.setAttribute('aria-pressed', String(k === key));
      moreSummary.classList.toggle('creator-more-active', MORE.some(([k]) => k === key));
      hint.textContent = key === 'select' ? 'Un exercice tient en une image : posez les joueurs, puis tracez passes et courses avec les flèches. Touchez un élément pour le déplacer.'
        : PLACE.has(key) ? 'Touchez le terrain pour poser ' + NAMES[key] + '. Touchez encore pour en ajouter. Touchez un élément déjà posé pour le déplacer.'
        : ARROW_NAMES[key] ? 'Glissez sur le terrain, du départ vers l’arrivée, pour tracer une flèche ' + ARROW_NAMES[key] + '.'
        : key === 'limit' ? 'Glissez sur le terrain pour tracer une ligne qui sépare deux zones de jeu. Droite, elle va toute seule d’un bord à l’autre.'
        : key === 'zone' ? 'Glissez sur le terrain pour tracer une zone. Touchez-la ensuite pour régler ses dimensions et ses coupelles.'
        : key === 'coneLine' ? 'Glissez sur le terrain pour aligner des coupelles.'
        : key === 'text' ? 'Écrivez le texte, puis touchez le terrain pour le placer.' : '';
    }
    new MutationObserver(syncTools).observe(left, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });

    // Même conversion de position que l'éditeur de terrain.
    function point(e) {
      const r = canvas.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * 100, v = (e.clientY - r.top) / r.height * 100;
      if (canvas.dataset.portrait === 'true') return { x: Math.max(0, Math.min(100, 100 - v)), y: Math.max(0, Math.min(100, u)) };
      const start = exerciseDraft.view === 'half' ? 50 : exerciseDraft.view === 'area' ? 73 : 0;
      return { x: Math.max(0, Math.min(100, start + u / 100 * (100 - start))), y: Math.max(0, Math.min(100, v)) };
    }
    // Touché franchement sur l'élément (pas à côté) : un ballon se pose au pied d'un joueur.
    const hit = (p) => [...exerciseDraft.frames[exerciseFrame].objects].reverse().find((o) => o.type !== 'zone' && Math.hypot((o.x - p.x) * 12, (o.y - p.y) * 7.5) < (['blue', 'red', 'keeper'].includes(o.type) ? 24 : o.type === 'goal' ? 40 : 16) * o.scale);
    function remember() {
      if (!exerciseDraft) return;
      const now = JSON.stringify(exerciseDraft);
      if (undo.at(-1) !== now) undo.push(now);
      if (undo.length > 40) undo.shift();
      paintUndo();
    }
    function paintUndo() { undoButton.disabled = !undo.length; }
    document.addEventListener('pointerdown', (e) => {
      if (e.target !== canvas || !dialog.open || !exerciseDraft) return;
      before = JSON.stringify(exerciseDraft);
      const p = point(e), t = current();
      // Un outil « poser » touché sur un élément existant : on le déplace au lieu d'en ajouter un.
      if (PLACE.has(t) && hit(p)) { restoreTool = t; left.querySelector('button[data-tool="select"]')?.click(); }
      if (current() === 'select') {
        const zone = window.cruzaLabZoneSelection;
        const corner = zone && [[zone.x, zone.y], [zone.xx, zone.y], [zone.x, zone.yy], [zone.xx, zone.yy]].some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 3);
        if (!corner && !exerciseDraft.frames[exerciseFrame].objects.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 4))
          window.cruzaLabZoneSelection = (exerciseDraft.drawings || []).findLast((d) => d.type === 'zone' && p.x >= Math.min(d.x, d.xx) && p.x <= Math.max(d.x, d.xx) && p.y >= Math.min(d.y, d.yy) && p.y <= Math.max(d.y, d.yy)) || null;
      }
    }, true);
    document.addEventListener('pointerup', () => {
      if (before === null) return;
      setTimeout(() => {
        if (before !== null && exerciseDraft && JSON.stringify(exerciseDraft) !== before) { undo.push(before); if (undo.length > 40) undo.shift(); paintUndo(); }
        before = null;
        if (restoreTool) { const t = restoreTool; restoreTool = null; pick(t); }
      }, 0);
    }, true);

    const refresh = exerciseEditorRefresh;
    exerciseEditorRefresh = function () {
      const d = exerciseDraft;
      if (d) {
        const n = (d.drawings || []).length;
        if (n > knownDrawings) {
          const last = d.drawings[n - 1];
          if (arrowKind && last.type === 'pass') last.type = arrowKind;
          // Ligne de zone presque droite : on la redresse.
          if (last.type === 'limit') {
            const dx = Math.abs(last.xx - last.x) * 12, dy = Math.abs(last.yy - last.y) * 7.5;
            const box = window.cruzaLabFieldBox?.(d) || { x: 2.5, y: 4, xx: 97.5, yy: 96 };
            // Droite : elle va d'un bord du terrain à l'autre.
            if (dy < dx * .22) { last.yy = last.y; last.x = box.x; last.xx = box.xx; }
            else if (dx < dy * .22) { last.xx = last.x; last.y = box.y; last.yy = box.yy; }
          }
          if (last.type === 'zone') window.cruzaLabZoneSelection = last;
        }
        knownDrawings = n;
        // Un but posé près d'un côté se tourne face au jeu.
        const objects = d.frames[0].objects, latest = objects.at(-1);
        if (objects.length > knownObjects && latest && ['goal', 'mini'].includes(latest.type) && !latest.rotation && (latest.x < 25 || latest.x > 75))
          for (const frame of d.frames) { const o = frame.objects.find((x) => x.id === latest.id); if (o) o.rotation = latest.x < 25 ? 90 : 270; }
        knownObjects = objects.length;
        if (!(d.drawings || []).includes(window.cruzaLabZoneSelection)) window.cruzaLabZoneSelection = null;
      }
      refresh.apply(this, arguments);
      if (!d || !dialog.open) return;
      // Redessin au propre avec un repère de sélection bleu, lisible sur le fond clair.
      drawExerciseBoard(canvas, d, d.frames[exerciseFrame].objects, exerciseFrame ? d.frames[exerciseFrame - 1].objects : null);
      const o = selected();
      if (o) {
        const c = canvas.getContext('2d'), r = (['blue', 'red', 'keeper'].includes(o.type) ? 44 : o.type === 'goal' ? 64 : 34) * o.scale;
        c.save(); c.strokeStyle = '#1f6bff'; c.lineWidth = 4; c.setLineDash([9, 7]); c.beginPath();
        if (d.view && d.view !== 'full' && canvas.dataset.portrait !== 'true') {
          const start = d.view === 'half' ? .5 : .73;
          c.ellipse((o.x / 100 - start) / (1 - start) * canvas.width, o.y / 100 * canvas.height, r * 2 / (1 - start), r * 2, 0, 0, Math.PI * 2);
        } else c.arc(o.x * 12, o.y * 7.5, r, 0, Math.PI * 2);
        c.stroke(); c.restore();
      }
      paintSurface();
      const zone = window.cruzaLabZoneSelection;
      selection.hidden = !o && !zone;
      if (zoneProps) zoneProps.classList.toggle('creator-off', !!o || !zone);
      selName.textContent = o ? (exerciseEquipment[o.type] || 'Élément') + (o.label && o.label.length < 4 ? ' ' + o.label : '') : zone ? 'Zone' : '';
      turn.hidden = !o || ['blue', 'red', 'keeper', 'ball', 'disc'].includes(o.type);
      copy.hidden = !o; if (sizeLabel) sizeLabel.hidden = !o;
      colour.hidden = !o || !['blue', 'red', 'keeper'].includes(o.type);
      if ((o?.id || null) !== lastSelected) { lastSelected = o?.id || null; dialog.classList.remove('creator-colors'); }
      if (step === 3) schedulePreview();
    };

    // ---------- ③ Fiche ----------
    const ficheStep = el('section', 'creator-fiche');
    const fields = el('div', 'creator-fiche-fields'), preview = el('aside', 'creator-preview');
    const field = (key) => $('custom-training-' + key)?.closest('label');
    const rename = (key, text, placeholder) => { const label = field(key); if (!label) return; label.firstChild.textContent = text; if (placeholder) $('custom-training-' + key).placeholder = placeholder; };
    rename('title', 'Nom de l’exercice', 'Ex. Conservation 4 contre 2');
    rename('goal', 'But de l’exercice', 'Ce que les joueurs doivent réussir…');
    rename('instructions', 'Consignes', 'Comment ça se joue, les règles, les points à corriger…');
    rename('duration', 'Durée (min)'); rename('width', 'Largeur (m)'); rename('length', 'Longueur (m)');
    rename('organisation', 'Organisation des joueurs'); rename('kind', 'Type d’exercice');
    const sizes = el('div', 'creator-sizes'); sizes.append(field('duration'));
    // Taille du terrain : réglée sous le schéma (étape ②) ; le cadre se dessine à ces proportions.
    rename('length', 'Longueur'); rename('width', 'Largeur');
    areaBox.append(field('length'), el('span', 'creator-area-x', '×'), field('width'), el('span', 'creator-area-unit', 'm'));
    for (const k of ['length', 'width']) $('custom-training-' + k)?.addEventListener('input', () => {
      const a = readArea(); if (!a || !exerciseDraft) return;
      const shape = exerciseDraft.area?.shape;
      delete exerciseDraft.half; setLines(false);
      exerciseDraft.area = shape ? { ...a, shape } : a; exerciseEnabled = true; exerciseEditorRefresh();
    });
    const extra = el('details', 'creator-extra'); extra.append(el('summary', '', 'Plus de détails (facultatif)'), field('organisation'), field('material'), field('success'), field('kind'));
    fields.append(el('h3', 'creator-title', 'Présentez votre exercice'), field('title'), field('goal'), field('instructions'), sizes, extra);
    sheet?.querySelector('.custom-training-grid')?.remove();
    ficheStep.append(fields, preview);

    let previewTimer = 0;
    const schedulePreview = () => { clearTimeout(previewTimer); previewTimer = setTimeout(paintPreview, 120); };
    fields.addEventListener('input', schedulePreview);
    function paintPreview() {
      const custom = { title: $('custom-training-title').value.trim(), goal: $('custom-training-goal').value.trim(), width: $('custom-training-width').value, length: $('custom-training-length').value };
      const card = el('article', 'creator-card'); card.dataset.moment = MOMENT[axis] || '';
      card.style.setProperty('--moment-color', AXES.find(([k]) => k === axis)?.[2] || '#142d50');
      const picture = el('div', 'creator-card-picture');
      const drawn = exerciseDraft && (exerciseEnabled || exerciseDraft.frames[0].objects.length || (exerciseDraft.drawings || []).length);
      if (drawn) {
        const image = document.createElement('canvas'); image.dataset.portrait = 'false';
        image.setAttribute('aria-label', 'Schéma de l’exercice'); drawExerciseBoard(image, exerciseDraft); picture.append(image);
      } else picture.append(el('span', 'creator-card-empty', 'Sans schéma'));
      const themeText = [bmfCategories[axis]?.label, bmfSubcategories[sub]?.label].filter(Boolean).join(' · ');
      card.append(picture, el('p', 'creator-card-theme', themeText || 'Sans thème : choisissez-le à l’étape 1'), el('span', 'bible-mine-badge', 'Mon exercice'), el('h3', '', custom.title || 'Nom de votre exercice'));
      card.append(el('p', 'creator-card-goal', custom.goal || 'Le but de l’exercice apparaîtra ici.'));
      const facts = el('p', 'creator-card-facts');
      const minutes = $('custom-training-duration').value;
      for (const fact of [minutes ? minutes + ' min' : '', custom.width && custom.length ? custom.width + ' × ' + custom.length + ' m' : '']) if (fact) facts.append(el('span', '', fact));
      card.append(facts);
      preview.replaceChildren(el('p', 'creator-preview-title', 'Votre fiche, telle qu’elle apparaîtra dans la Bible'), card);
    }

    form.insertBefore(themeStep, editor);
    editor.after(ficheStep);

    // ---------- Navigation ----------
    const back = el('button', 'export creator-back'), next = el('button', 'primary creator-next', 'Suivant →');
    back.append('← ', el('span', 'creator-long', 'Retour')); back.setAttribute('aria-label', 'Retour à l’étape précédente');
    back.type = next.type = 'button';
    back.onclick = () => goStep(Math.max(1, step - 1));
    next.onclick = () => goStep(Math.min(3, step + 1));
    undoButton.classList.add('creator-undo');
    footer.prepend(back, undoButton); footer.append(next);
    if (submit) submit.textContent = 'Enregistrer l’exercice';
    function updateNav() {
      back.hidden = step === 1; next.hidden = step === 3; undoButton.hidden = step !== 2;
      next.disabled = step === 1 && !sub;
      next.replaceChildren();
      if (step === 1 && !sub) next.append('Choisissez une zone');
      else next.append(el('span', 'creator-long', step === 1 ? 'Suivant : le schéma' : 'Suivant : la fiche'), el('span', 'creator-short', 'Suivant'), ' →');
      stepButtons.forEach((b, i) => { b.setAttribute('aria-current', String(i + 1 === step)); b.classList.toggle('creator-step-done', i + 1 < step || (i === 0 && !!sub)); });
    }
    function goStep(n) {
      step = n; form.dataset.creatorStep = String(n);
      themeStep.hidden = n !== 1; editor.hidden = n !== 2; ficheStep.hidden = n !== 3;
      if (sheet) sheet.hidden = true;
      const anim = form.querySelector('.studio-animation'); if (anim) anim.hidden = true;
      updateNav();
      if (n === 2) { syncTools(); paintUndo(); requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); try { exerciseEditorRefresh(); } catch {} }); }
      if (n === 3) paintPreview();
      dialog.scrollTop = 0; form.scrollTop = 0;
    }
    form.addEventListener('invalid', () => goStep(3), true);

    // Le thème choisi suit l'exercice : rangé dans block.clubObjective, comme les exercices proposés par Cruza.
    let pendingTheme = null;
    form.addEventListener('submit', () => {
      pendingTheme = { sub, editing: typeof trainingCustomEditing !== 'undefined' ? trainingCustomEditing : null };
      setTimeout(() => { pendingTheme = null; }, 0);
    }, true);
    if (typeof trainingCommitBlocks === 'function') {
      const commit = trainingCommitBlocks;
      trainingCommitBlocks = function (change, ...rest) {
        const theme = pendingTheme;
        if (!theme) return commit.call(this, change, ...rest);
        pendingTheme = null;
        return commit.call(this, (blocks) => {
          const known = new Set(blocks.map((b) => b.id)), result = change(blocks);
          if (result === false) return false;
          const target = theme.editing ? blocks.find((b) => b.id === theme.editing) : blocks.find((b) => !known.has(b.id));
          if (target && target.exerciseId === 'custom') { if (theme.sub) target.clubObjective = theme.sub; else delete target.clubObjective; }
          return result;
        }, ...rest);
      };
    }

    // Fermer sans enregistrer : une question dans la page, pas de fenêtre confirm() (bloquée par certains navigateurs).
    let baseline = '';
    const signature = () => JSON.stringify([[...Object.keys(customTrainingLabels), 'kind', 'width', 'length', 'duration'].map((k) => $('custom-training-' + k)?.value), serializeExerciseBoard(), sub]);
    const leave = el('div', 'creator-leave'); leave.hidden = true; leave.setAttribute('role', 'alertdialog');
    const leaveText = el('p', '', 'Fermer sans enregistrer ? Vos changements seront perdus.');
    const leaveYes = el('button', 'export creator-danger', 'Fermer sans enregistrer'), leaveNo = el('button', 'primary', 'Continuer');
    leaveYes.type = leaveNo.type = 'button';
    leave.append(leaveText, leaveNo, leaveYes); footer.before(leave);
    leaveNo.onclick = () => { leave.hidden = true; };
    leaveYes.onclick = () => { leave.hidden = true; baseline = signature(); dialog.close(); };
    const askLeave = (event) => {
      if (!dialog.open || signature() === baseline) return;
      event.preventDefault(); event.stopImmediatePropagation();
      leave.hidden = false; leaveNo.focus();
    };
    dialog.addEventListener('click', (event) => { if (event.target.closest('#custom-training-close')) askLeave(event); }, true);
    document.addEventListener('cancel', (event) => { if (event.target === dialog) askLeave(event); }, true);
    dialog.addEventListener('close', () => { leave.hidden = true; });

    const open = openCustomTrainingExercise;
    openCustomTrainingExercise = function (block = null) {
      open.apply(this, arguments);
      if (!dialog.open) return;
      const session = typeof currentTraining !== 'undefined' ? currentTraining : null;
      const valid = (k) => (k && bmfSubcategories[k] ? k : '');
      sub = valid(block?.clubObjective) || valid(session?.bmfObjective);
      axis = sub ? bmfSubcategories[sub].axis : (typeof bmfCanonicalCategory === 'function' ? bmfCanonicalCategory(session?.bmfCategory || '') : '');
      undo.length = 0; arrowKind = null; restoreTool = null; window.cruzaLabPendingArrow?.(null); window.cruzaLabZoneSelection = null;
      knownDrawings = (exerciseDraft?.drawings || []).length; knownObjects = exerciseDraft?.frames[0].objects.length || 0; exerciseFrame = 0;
      const editing = !!block?.custom?.title;
      // Nouvel exercice : le cadre prend tout de suite la taille proposée (les anciens schémas restent tels quels).
      if (!editing && exerciseDraft && !exerciseDraft.area) {
        const L = $('custom-training-length'), W = $('custom-training-width');
        // La longueur se lit à l'horizontale : on la garde plus grande que la largeur.
        if (L && W && Number(L.value) < Number(W.value)) [L.value, W.value] = [W.value, L.value];
        const a = readArea(); if (a) { exerciseDraft.area = a; exerciseEditorRefresh(); }
      }
      const title = form.querySelector('h2'); if (title) title.textContent = editing ? 'Modifier mon exercice' : 'Créer mon exercice';
      extra.open = false; more.open = false;
      pick('select'); paintTheme(); goStep(editing ? 3 : 1);
      leave.hidden = true; setTimeout(() => { baseline = signature(); }, 0);
    };
    paintTheme(); goStep(1);
  });
})();
