// « Créer mon exercice », au style de la Bible : d'abord le schéma (une seule image), puis la fiche
// (nom, but, consignes, thèmes de la Bible au choix, aperçu de la carte).
// Habille l'éditeur existant sans changer le format des exercices : les thèmes vont dans block.clubObjectives
// (le premier aussi dans block.clubObjective, comme les exercices proposés par Cruza).
(() => {
  const AXES = [['ball', 'possede', '#2855a2'], ['loss', 'perd', '#b45309'], ['win', 'recupere', '#247342'], ['off', 'nepossede', '#b92635'], ['ludic', 'ludique', '#b8860b']];
  const MOMENT = Object.fromEntries(AXES.map(([axis, moment]) => [axis, moment]));
  const PLACE = new Set(['blue', 'red', 'keeper', 'ball', 'cone', 'disc', 'goal', 'mini', 'pole', 'dummy', 'hurdle', 'ladder', 'hoop', 'bib']);
  const TOOLS = [
    // « Acteurs » (demande d'Hugo) : la couleur d'un joueur se choisit sur le bouton Joueur lui-même (palette de 10 couleurs).
    ['Acteurs', [['player', 'Joueur'], ['keeper', 'Gardien'], ['coach', 'Coach'], ['ball', 'Ballon']]],
    // Trois flèches : passe (pleine), course (pointillé), conduite (ondulée) ; la couleur se choisit ensuite.
    ['Flèches', [['pass', 'Flèche'], ['run', 'Pointillé'], ['dribble', 'Conduite']]],
    ['Délimiter', [['zone', 'Rectangle'], ['zoneRound', 'Rond'], ['zonePoly', 'Forme libre'], ['limit', 'Ligne']]],
    ['Matériel', [['cone', 'Plot'], ['disc', 'Coupelle'], ['goal', 'But'], ['mini', 'Mini-but'], ['coneLine', 'Rangée'], ['pole', 'Jalon'], ['dummy', 'Mannequin'], ['hurdle', 'Haie'], ['ladder', 'Échelle'], ['hoop', 'Cerceau'], ['bib', 'Chasuble'], ['text', 'Texte']]],
  ];
  // Une couleur par famille d'outils : on reconnaît la famille d'un coup d'œil.
  const GROUP_COLORS = { Bouger: '#0d1b36', Acteurs: '#2855a2', Joueurs: '#2855a2', Flèches: '#d62f32', Délimiter: '#1f6bff', Matériel: '#d97706' };
  // Couleurs proposées pour tout élément choisi (joueur, plot, coupelle, flèche, ligne, zone, texte).
  const PALETTE = [['Rouge', '#e5383b'], ['Orange', '#ff8a1f'], ['Jaune', '#ffd23f'], ['Bleu', '#1f5fe0'], ['Noir', '#111111']];
  // Joueurs en plus (retour du coach Julien) : un seul outil « Couleur » ouvre 8 couleurs bien visibles sur le vert
  // (neutres, 3e équipe, chasubles…), chacune numérotée à part ; plus le coach. Ce sont des joueurs « bleus » d'une
  // autre couleur (le coach porte en plus role: 'coach') : les schémas restent lisibles par les anciennes versions.
  const SHIRTS = [['orange', 'Orange', '#ff8a1f'], ['yellow', 'Jaune', '#ffd23f'], ['lime', 'Vert clair', '#8fd14f'], ['cyan', 'Turquoise', '#22c3e6'],
    ['violet', 'Violet', '#8e44ec'], ['pink', 'Rose', '#ff4fa3'], ['white', 'Blanc', '#ffffff'], ['grey', 'Gris', '#7d8796']];
  const PLAYER_KINDS = {
    ...Object.fromEntries(SHIRTS.map(([key, name, color]) => [key, { color, shirt: true, name: 'un joueur ' + name.toLowerCase(), title: 'Joueur ' + name.toLowerCase() }])),
    // Déjà en ligne : « Neutre » (orange, ci-dessus) et « Équipe 3 » (vert foncé), gardés pour les schémas existants.
    green: { color: '#22a35a', name: 'un joueur vert', title: 'Joueur vert' },
    coach: { color: '#142d50', role: 'coach', label: 'C', name: 'le coach', title: 'Coach' },
  };
  // Palette du bouton Joueur : bleu (joueur de l'équipe) et rouge (type « red », comme les anciens adversaires), puis les 8 maillots.
  const COLOURS = [['blue', 'Bleu', '#2855a2'], ['red', 'Rouge', '#e41f28'], ...SHIRTS];
  const kindOf = (o) => (o?.role === 'coach' ? 'coach' : o?.type !== 'blue' ? o?.type : Object.keys(PLAYER_KINDS).find((k) => k !== 'coach' && PLAYER_KINDS[k].color === String(o.color || '').toLowerCase()) || 'blue');
  const NAMES = { blue: 'un joueur bleu', red: 'un joueur rouge', keeper: 'un gardien', ball: 'un ballon', cone: 'un plot', disc: 'une coupelle', goal: 'un but', mini: 'un mini-but', pole: 'un jalon', dummy: 'un mannequin', hurdle: 'une haie', ladder: 'une échelle', hoop: 'un cerceau', bib: 'une chasuble' };
  const ZONE_SHAPES = { zoneRound: 'round', zoneDiamond: 'diamond' };
  const DRAWING_NAMES = { pass: 'Flèche', run: 'Flèche pointillée', dribble: 'Conduite', shot: 'Flèche', limit: 'Ligne', text: 'Texte' };
  const ARROW_NAMES = { pass: 'pleine', run: 'en pointillé', dribble: 'ondulée (conduite de balle)', shot: 'pleine' };

  document.addEventListener('DOMContentLoaded', () => {
    const dialog = $('custom-training-dialog'), form = $('custom-training-form');
    const canvas = $('exercise-board-canvas'), editor = form?.querySelector('.exercise-editor');
    const left = form?.querySelector('.tactical-tools'), footer = form?.querySelector('.studio-footer');
    if (!dialog || !form || !canvas || !editor || !left || !footer) return;
    const heading = form.querySelector(':scope>.section-heading'), sheet = $('exercise-studio-sheet');
    const layout = form.querySelector('.studio-board-layout'), submit = form.querySelector('button[type=submit]');
    form.classList.add('cruza-creator');


    dialog.classList.add('cruza-creator-dialog');

    let playerKind = null, pendingKind = null, shirt = 'blue';
    let step = 2, subs = [], created = false, picked = null, drag = null, arrowKind = null, zoneShape = null, polyMode = false, poly = [], knownDrawings = 0, knownObjects = 0, restoreTool = null, before = null;
    const undo = [];

    // ---------- Le schéma ----------
    const tools = el('div', 'creator-tools');
    tools.setAttribute('role', 'toolbar'); tools.setAttribute('aria-label', 'Outils du schéma');
    const toolButtons = new Map();
    function toolIcon(key) {
      if (key === 'player') key = shirt;
      const kind = PLAYER_KINDS[key === 'color' ? shirt : key];
      if ((PLACE.has(key) || kind) && typeof cruzaDrawLabToken === 'function') {
        const icon = document.createElement('canvas'); icon.width = 96; icon.height = 72; icon.setAttribute('aria-hidden', 'true');
        const c = icon.getContext('2d'); c.translate(48, 36);
        const big = { goal: .62, mini: .9, ladder: .5, dummy: .6, hurdle: .7, hoop: .7, bib: .7, pole: .7 }[key] || 1;
        c.scale(big, big);
        cruzaDrawLabToken(c, kind ? { type: 'blue', x: 0, y: 0, rotation: 0, scale: 1, label: '', color: kind.color, role: kind.role } : { type: key, x: 0, y: 0, rotation: 0, scale: 1, label: '', color: { blue: '#2855a2', red: '#e41f28', keeper: '#edc641' }[key] || '#ffb23e' });
        if (['blue', 'red', 'keeper'].includes(key) || kind) {
          c.font = '700 24px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillStyle = key === 'keeper' ? '#0d1b36' : '#fff'; c.fillText(key === 'keeper' ? 'G' : kind?.label || '1', 0, 1.5);
        }
        return icon;
      }
      const svg = {
        select: '<path d="M7 4v16l4.5-4.5 3 6 2.2-1-3-6H20Z" fill="#0d1b36"/>',
        pass: '<line x1="4" y1="20" x2="16" y2="8" stroke="#e5383b" stroke-width="2.4" stroke-linecap="round"/><path d="M20 4l-1.4 7.2-5.8-5.8Z" fill="#e5383b"/>',
        run: '<line x1="4" y1="20" x2="16" y2="8" stroke="#111" stroke-width="2.4" stroke-dasharray="3 2.4" stroke-linecap="round"/><path d="M20 4l-1.4 7.2-5.8-5.8Z" fill="#111"/>',
        dribble: '<path d="M4 20c1.6-3.4 4.6-1.2 6-4.4s4.4-1 6-4.6" stroke="#111" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M20 4l-1.4 7.2-5.8-5.8Z" fill="#111"/>',
        shot: '<line x1="4" y1="20" x2="16" y2="8" stroke="#e5383b" stroke-width="2.4" stroke-linecap="round"/><path d="M20 4l-1.4 7.2-5.8-5.8Z" fill="#e5383b"/>',
        limit: '<line x1="4" y1="19" x2="20" y2="5" stroke="#1f6bff" stroke-width="2.4" stroke-dasharray="3.4 2.6"/><circle cx="4" cy="19" r="2" fill="#1f6bff"/><circle cx="20" cy="5" r="2" fill="#1f6bff"/><rect x="0" y="0" width="0" height="0" fill="none" stroke="#9fb3d1" stroke-width="1.2"/>',
        zone: '<rect x="3.5" y="5.5" width="17" height="13" fill="rgba(31,107,255,.1)" stroke="#1f6bff" stroke-width="1.8" stroke-dasharray="3 2.2"/>',
        zoneRound: '<ellipse cx="12" cy="12" rx="9" ry="7" fill="rgba(31,107,255,.1)" stroke="#1f6bff" stroke-width="1.8" stroke-dasharray="3 2.2"/>',
        zoneDiamond: '<path d="M12 3.5 21 12 12 20.5 3 12Z" fill="rgba(31,107,255,.1)" stroke="#1f6bff" stroke-width="1.8" stroke-dasharray="3 2.2"/>',
        zonePoly: '<path d="M4 8 11 4 20 7 18 18 7 20Z" fill="rgba(31,107,255,.1)" stroke="#1f6bff" stroke-width="1.8" stroke-dasharray="3 2.2"/><g fill="#1f6bff"><circle cx="4" cy="8" r="1.7"/><circle cx="11" cy="4" r="1.7"/><circle cx="20" cy="7" r="1.7"/><circle cx="18" cy="18" r="1.7"/><circle cx="7" cy="20" r="1.7"/></g>',
        coneLine: '<g fill="#ffd23f" stroke="#a07a00" stroke-width=".8"><ellipse cx="5" cy="12" rx="3" ry="1.9"/><ellipse cx="12" cy="12" rx="3" ry="1.9"/><ellipse cx="19" cy="12" rx="3" ry="1.9"/></g>',
        text: '<path d="M5 5h14M12 5v14M8.5 19h7" stroke="#0d1b36" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
      }[key] || '';
      const span = el('span', 'creator-tool-svg'); span.setAttribute('aria-hidden', 'true');
      span.innerHTML = '<svg viewBox="0 0 24 24" width="34" height="34">' + svg + '</svg>';
      return span;
    }
    function toolButton(key, label) {
      // Pas d'infobulle native (title) : le nom est écrit sous l'icône, et l'infobulle recouvrait la palette.
      const b = el('button', 'creator-tool'); b.type = 'button'; b.dataset.tool = key; b.dataset.name = label; b.setAttribute('aria-label', label);
      b.append(toolIcon(key), el('span', 'creator-tool-label', label));
      // Retoucher l'outil en main le repose : on revient au déplacement (plus besoin d'un bouton « Déplacer »).
      b.onclick = () => pick(b.getAttribute('aria-pressed') === 'true' ? 'select' : key);
      if (key === 'player') playerButton(b);
      toolButtons.set(key, b); return b;
    }
    // Palette du bouton Joueur : 10 couleurs ; la tuile prend la couleur choisie, qui reste pour les joueurs suivants.
    const shirts = el('div', 'creator-shirts'); shirts.setAttribute('role', 'group'); shirts.setAttribute('aria-label', 'Couleur du joueur'); shirts.hidden = true;
    for (const [key, name, color] of COLOURS) {
      const b = el('button', 'creator-shirt'); b.type = 'button'; b.dataset.shirt = key; b.style.setProperty('--c', color);
      b.append(el('span', 'creator-shirt-dot'), el('span', '', name)); b.setAttribute('aria-label', 'Joueur ' + name.toLowerCase());
      b.onclick = () => { shirt = key; closeShirts(); paintShirtTool(); pick('player'); };
      shirts.append(b);
    }
    function paintShirtTool() {
      const b = toolButtons.get('player'); if (!b) return;
      b.firstChild.replaceWith(toolIcon('player')); b.style.setProperty('--shirt', COLOURS.find(([k]) => k === shirt)[2]);
      b.dataset.name = 'Joueur ' + COLOURS.find(([k]) => k === shirt)[1].toLowerCase(); b.setAttribute('aria-label', b.dataset.name + ', choisir la couleur'); b.removeAttribute('title');
      for (const x of shirts.children) x.setAttribute('aria-pressed', String(x.dataset.shirt === shirt));
    }
    let shutTimer = 0;
    function openShirts(button, focus = false) {
      clearTimeout(shutTimer);
      if (shirts.parentElement !== button.closest('.creator-tool-group')) button.closest('.creator-tool-group').append(shirts);
      shirts.hidden = false; button.setAttribute('aria-expanded', 'true'); paintShirtTool(); placeShirts();
      if (focus) shirts.querySelector('[aria-pressed="true"]')?.focus();
    }
    // Palette toujours entière dans la fenêtre : sous le bouton s'il y a la place, sinon au-dessus,
    // décalée vers la gauche si elle déborde à droite ; défile seulement si la fenêtre est vraiment trop basse.
    // Palette Joueur : toujours entière dans la fenêtre. Elle s'ouvre sous le bouton, ou au-dessus s'il y a plus
    // de place ; si la hauteur manque (téléphone à l'horizontale), elle s'élargit (5, 4 ou 3 colonnes) au lieu de défiler.
    function placeShirts() {
      const button = toolButtons.get('player'); if (shirts.hidden || !button) return;
      const m = 8, gap = 6, b = button.getBoundingClientRect(), g = button.closest('.creator-tool-group').getBoundingClientRect();
      const below = innerHeight - b.bottom - gap - m, above = b.top - gap - m, room = Math.max(below, above);
      let best = null;
      // 2 × 5 d'abord, puis 5 × 2 (pas de couleur seule sur sa ligne), puis 4 ou 3 colonnes si la largeur manque.
      for (const cols of [2, 5, 4, 3]) {
        const w = Math.min(innerWidth - 2 * m, Math.max(g.width, 132 * cols));
        if (cols > 2 && w < 112 * cols) continue;
        Object.assign(shirts.style, { position: 'fixed', width: w + 'px', left: '0px', top: '0px', right: 'auto', bottom: 'auto', maxHeight: '', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` });
        best = { cols, w, h: shirts.offsetHeight };
        if (best.h <= room || w >= innerWidth - 2 * m) break;
      }
      const { w, h } = best;
      const under = below >= h || below >= above;
      const space = under ? below : above;
      if (h > space) shirts.style.maxHeight = Math.max(120, space) + 'px';
      shirts.style.overflow = h > space ? 'auto' : 'visible';
      const shown = Math.min(h, Math.max(120, space));
      const top = under ? b.bottom + gap : b.top - gap - shown;
      const left = Math.min(Math.max(m, g.left), innerWidth - m - w);
      shirts.style.left = left + 'px'; shirts.style.top = Math.max(m, top) + 'px';
      shirts.classList.toggle('creator-shirts-above', !under);
    }
    addEventListener('resize', placeShirts); document.addEventListener('scroll', placeShirts, true);
    function closeShirts() { clearTimeout(shutTimer); shirts.hidden = true; toolButtons.get('player')?.setAttribute('aria-expanded', 'false'); }
    // Bouton Joueur : un clic pose la couleur affichée ; la palette s'ouvre au survol (souris) ou au toucher,
    // et reste ouverte tant que la souris passe du bouton à la palette (fermeture différée, annulée au retour).
    function playerButton(b) {
      b.setAttribute('aria-haspopup', 'true'); b.setAttribute('aria-expanded', 'false'); b.classList.add('creator-tool-player');
      const more = el('span', 'creator-player-more'); more.setAttribute('aria-hidden', 'true');
      const dots = el('span', 'creator-player-dots');
      for (const [, , c] of COLOURS.slice(1, 6)) { const d = el('i', ''); d.style.background = c; dots.append(d); }
      more.append(el('span', 'creator-player-caret', '▾'), dots); b.append(more);
      let touch = false;
      b.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') openShirts(b); });
      b.addEventListener('pointerdown', (event) => { touch = event.pointerType !== 'mouse'; });
      b.onclick = (event) => {
        const on = b.getAttribute('aria-pressed') === 'true';
        if (touch || event.detail === 0) { if (!on) pick('player'); if (shirts.hidden) openShirts(b, event.detail === 0); else if (on) closeShirts(); }
        else pick(on ? 'select' : 'player');
        touch = false;
      };
      b.addEventListener('keydown', (event) => { if (event.key === 'ArrowDown') { event.preventDefault(); openShirts(b, true); } });
    }
    tools.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse' && !shirts.hidden) shutTimer = setTimeout(closeShirts, 350); });
    tools.addEventListener('pointerover', (event) => { if (event.pointerType === 'mouse' && !shirts.hidden && (shirts.contains(event.target) || event.target.closest?.('[data-tool="player"]'))) clearTimeout(shutTimer); });
    tools.addEventListener('pointerout', (event) => {
      if (event.pointerType !== 'mouse' || shirts.hidden) return;
      const to = event.relatedTarget, inside = (n) => n && (shirts.contains(n) || n.closest?.('[data-tool="player"]'));
      if (inside(event.target) && !inside(to)) { clearTimeout(shutTimer); shutTimer = setTimeout(closeShirts, 350); }
    });
    document.addEventListener('pointerdown', (event) => { if (!shirts.hidden && !shirts.contains(event.target) && !event.target.closest?.('[data-tool="player"]')) closeShirts(); }, true);
    shirts.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.stopPropagation(); closeShirts(); toolButtons.get('player')?.focus(); } });
    for (const [name, list] of TOOLS) {
      const group = el('div', 'creator-tool-group'); group.setAttribute('role', 'group'); group.setAttribute('aria-label', name);
      group.style.setProperty('--g', GROUP_COLORS[name]); group.dataset.group = name;
      group.append(el('span', 'creator-tool-group-name', name));
      const row = el('div', 'creator-tool-row'); for (const [key, label] of list) row.append(toolButton(key, label));
      group.append(row); tools.append(group);
    }
    paintShirtTool();

    const finishPoly = el('button', 'primary creator-poly-done', 'Terminer la forme'); finishPoly.type = 'button'; finishPoly.hidden = true;
    const hint = el('p', 'creator-hint'); hint.setAttribute('aria-live', 'polite');
    const mode = el('span', 'creator-mode'); mode.setAttribute('aria-hidden', 'true');
    const textField = $('exercise-drawing-text')?.closest('label');
    const helpRow = el('div', 'creator-help-row'); helpRow.append(mode, hint); if (textField) helpRow.append(textField);

    // Élément sélectionné : tourner, taille, dupliquer, supprimer.
    const selection = el('div', 'creator-selection'); selection.hidden = true;
    const selName = el('strong', 'creator-selection-name');
    const turn = el('button', 'export', '↻ Tourner'), colour = el('button', 'export', 'Couleur'), copy = el('button', 'export', 'Dupliquer'), remove = el('button', 'export creator-danger', 'Supprimer');
    for (const b of [turn, colour, copy, remove]) b.type = 'button';
    copy.classList.add('creator-copy');
    // Le nuancier de couleur existant ne s'ouvre que sur demande (il cachait le terrain).
    const swatches = el('div', 'creator-swatches'); swatches.setAttribute('role', 'group'); swatches.setAttribute('aria-label', 'Couleur');
    const penColor = {}; // dernière couleur choisie par sorte de flèche / ligne : reprise pour la suivante
    for (const [name, hex] of PALETTE) {
      const b = el('button', 'creator-swatch'); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.dataset.color = hex; b.style.setProperty('--c', hex);
      b.onclick = () => paint(hex); swatches.append(b);
    }
    // Pour un joueur : les couleurs de maillot en plus (bleu de l'équipe, puis les 8 de l'outil « Couleur »).
    for (const [name, hex] of [['Bleu équipe', '#2855a2'], ...SHIRTS.map(([, n, c]) => [n, c])]) {
      if (PALETTE.some(([, c]) => c === hex)) continue;
      const b = el('button', 'creator-swatch creator-swatch-shirt'); b.type = 'button'; b.title = name; b.setAttribute('aria-label', name); b.dataset.color = hex; b.style.setProperty('--c', hex);
      b.onclick = () => paint(hex); swatches.append(b);
    }
    function paint(hex) {
      if (!exerciseDraft) return;
      const o = selected(), zone = picked ? null : window.cruzaLabZoneSelection;
      remember(); exercisePlayback++;
      // Un joueur qui change de maillot prend le numéro suivant de sa nouvelle couleur.
      let label = null;
      if (o && o.type === 'blue' && !o.role && /^[0-9]+$/.test(o.label || '') && String(o.color || '').toLowerCase() !== hex) {
        const target = kindOf({ ...o, color: hex });
        label = String(exerciseDraft.frames[0].objects.filter((x) => x.id !== o.id && x.type === 'blue' && kindOf(x) === target).length + 1);
      }
      if (o) for (const f of exerciseDraft.frames) { const x = f.objects.find((y) => y.id === o.id); if (x) { x.color = hex; if (label) x.label = label; } }
      else if (picked) { picked.color = hex; if (picked.type !== 'text') penColor[picked.type] = hex; }
      else if (zone) zone.color = hex;
      exerciseEnabled = true; exerciseEditorRefresh();
    }
    const currentColor = () => { const o = selected(); return o ? o.color : picked ? picked.color : window.cruzaLabZoneSelection?.color; };
    colour.hidden = true;
    let lastSelected = null;
    const sizeLabel = $('exercise-scale')?.closest('label');
    if (sizeLabel) { sizeLabel.firstChild.textContent = 'Taille '; sizeLabel.classList.add('creator-size'); }
    // Zone choisie : coupelles et dimensions en une ligne (remplace l'ancien panneau qui faisait rétrécir le terrain).
    const zoneTools = el('div', 'creator-zone-tools');
    const coneBox = el('span', 'creator-zone-cones'), coneLess = el('button', 'creator-mini', '−'), coneCount = el('strong', '', '8'), coneMore = el('button', 'creator-mini', '+');
    const coneIcon = el('span', 'creator-zone-ico'); coneIcon.setAttribute('aria-hidden', 'true');
    coneIcon.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><ellipse cx="12" cy="13" rx="8" ry="4.6" fill="#ffd23f" stroke="#a07a00" stroke-width="1.2"/></svg>';
    coneLess.type = coneMore.type = 'button'; coneLess.setAttribute('aria-label', 'Moins de coupelles'); coneMore.setAttribute('aria-label', 'Plus de coupelles');
    coneBox.title = 'Coupelles autour de la zone'; coneBox.append(coneIcon, coneLess, coneCount, coneMore);
    const zoneZone = () => (picked ? null : window.cruzaLabZoneSelection);
    const setCones = (dir) => { const z = zoneZone(); if (!z) return; remember(); z.cones = Math.max(0, Math.min(24, (z.cones || 0) + dir * 4)); exercisePlayback++; exerciseEnabled = true; exerciseEditorRefresh(); };
    coneLess.onclick = () => setCones(-1); coneMore.onclick = () => setCones(1);
    const dimension = (key, sign, label) => {
      const box = el('label', 'creator-zone-dim'), input = document.createElement('input');
      input.type = 'number'; input.min = '1'; input.max = '200'; input.step = '0.5'; input.inputMode = 'decimal'; input.placeholder = '–'; input.setAttribute('aria-label', label + ' en mètres');
      input.addEventListener('focus', remember);
      input.addEventListener('input', () => {
        const z = zoneZone(); if (!z) return; const v = Number(input.value.replace(',', '.'));
        if (input.value && Number.isFinite(v) && v >= 1 && v <= 200) z[key] = v; else delete z[key];
        exercisePlayback++; exerciseEnabled = true; exerciseEditorRefresh();
      });
      box.append(el('span', 'creator-zone-sign', sign), input, el('span', '', 'm')); box.title = label; return [box, input];
    };
    const [lengthBox, lengthInput] = dimension('lengthM', '↔', 'Longueur'), [widthBox, widthInput] = dimension('widthM', '↕', 'Largeur');
    // Dimensions écrites à côté du schéma ; sur le terrain seulement si on coche (réglage de tout l'exercice).
    const showBox = el('label', 'creator-zone-show'), showInput = document.createElement('input');
    showInput.type = 'checkbox'; showBox.title = 'Écrit les dimensions des zones sur le schéma. Sinon, elles restent dans la fiche et à l’impression.';
    showInput.onchange = () => { if (!exerciseDraft) return; remember(); if (showInput.checked) exerciseDraft.showZoneSizes = true; else delete exerciseDraft.showZoneSizes; exercisePlayback++; exerciseEnabled = true; exerciseEditorRefresh(); };
    showBox.append(showInput, el('span', '', 'Afficher sur le terrain'));
    zoneTools.append(lengthBox, widthBox, showBox);
    function paintZoneTools(zone) {
      zoneTools.hidden = !zone; if (!zone) return;
      coneCount.textContent = String(zone.cones || 0); coneLess.disabled = !zone.cones; coneMore.disabled = (zone.cones || 0) >= 24;
      if (document.activeElement !== lengthInput) lengthInput.value = zone.lengthM ?? '';
      if (document.activeElement !== widthInput) widthInput.value = zone.widthM ?? '';
      showInput.checked = exerciseDraft?.showZoneSizes === true;
    }
    selection.append(selName, swatches, zoneTools, turn, colour, ...(sizeLabel ? [sizeLabel] : []), copy, remove);
    turn.onclick = () => { const o = selected(); if (!o) return; remember(); $('exercise-rotation').value = String((Math.round(o.rotation / 45) * 45 + 45) % 360); $('exercise-rotation').dispatchEvent(new Event('change')); };
    // Dupliquer : un élément, ou une zone (mêmes dimensions, posée un peu à côté et sélectionnée).
    function duplicateZone(source, nth = 1) {
      if (!exerciseDraft || !source) return false;
      exerciseDraft.drawings ||= [];
      if (exerciseDraft.drawings.length >= 200) { notify('200 tracés maximum.'); return false; }
      const copyZone = structuredClone(source), w = Math.abs(source.xx - source.x), h = Math.abs(source.yy - source.y);
      const shift = (lo, size, d) => { let v = lo + d; if (v + size > 100) v = lo - d; return Math.max(0, Math.min(100 - size, v)); };
      // Jamais pile sur une zone déjà là (sinon la copie se cache dessous) : on décale d'un cran de plus.
      const taken = (x, y) => exerciseDraft.drawings.some((d) => d.type === 'zone' && Math.abs(Math.min(d.x, d.xx) - x) < .5 && Math.abs(Math.min(d.y, d.yy) - y) < .5);
      let nx, ny;
      for (let k = nth; k < nth + 12; k++) { nx = shift(Math.min(source.x, source.xx), w, 4 * k); ny = shift(Math.min(source.y, source.yy), h, 6 * k); if (!taken(nx, ny)) break; }
      const dx = nx - Math.min(source.x, source.xx), dy = ny - Math.min(source.y, source.yy);
      copyZone.x = +(source.x + dx).toFixed(3); copyZone.xx = +(source.xx + dx).toFixed(3); copyZone.y = +(source.y + dy).toFixed(3); copyZone.yy = +(source.yy + dy).toFixed(3);
      remember(); exercisePlayback++;
      exerciseDraft.drawings.push(copyZone);
      exerciseSelected = null; picked = null; window.cruzaLabZoneSelection = copyZone; knownDrawings = exerciseDraft.drawings.length;
      exerciseEnabled = true; exerciseEditorRefresh();
      return true;
    }
    copy.onclick = () => {
      const zone = picked ? null : window.cruzaLabZoneSelection;
      if (!selected() && zone) { duplicateZone(zone); return; }
      remember(); $('exercise-duplicate').click();
    };
    // Clavier (ordinateur) : Ctrl/Cmd+C puis Ctrl/Cmd+V duplique la zone ou l'élément choisi. Jamais pendant la saisie d'un texte.
    let clip = null, pastes = 0;
    const typing = (t) => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    document.addEventListener('keydown', (event) => {
      if (!dialog.open || !exerciseDraft || step !== 2 || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      if (typing(event.target) || typing(document.activeElement)) return;
      const key = event.key.toLowerCase();
      if (key === 'c') {
        const o = selected(), zone = picked ? null : window.cruzaLabZoneSelection;
        if (!o && !zone) return;
        clip = o ? { id: o.id } : { zone: structuredClone(zone) }; pastes = 0;
        event.preventDefault(); notify(o ? 'Élément copié : Ctrl+V pour le dupliquer.' : 'Zone copiée : Ctrl+V pour la dupliquer.');
      } else if (key === 'v' && clip) {
        event.preventDefault(); pastes++;
        if (clip.zone) duplicateZone(clip.zone, pastes);
        else if (exerciseDraft.frames[exerciseFrame].objects.some((x) => x.id === clip.id)) {
          exerciseSelected = clip.id; picked = null; window.cruzaLabZoneSelection = null;
          remember(); $('exercise-duplicate').click(); clip = { id: exerciseSelected };
        }
      }
    });
    remove.onclick = () => {
      remember();
      if (exerciseSelected) $('exercise-delete').click();
      else if (picked) { exerciseDraft.drawings = (exerciseDraft.drawings || []).filter((d) => d !== picked); picked = null; exerciseEnabled = true; exerciseEditorRefresh(); }
      else if (window.cruzaLabZoneSelection) { exerciseDraft.drawings = (exerciseDraft.drawings || []).filter((d) => d !== window.cruzaLabZoneSelection); window.cruzaLabZoneSelection = null; exerciseEnabled = true; exerciseEditorRefresh(); }
    };
    $('exercise-scale')?.addEventListener('pointerdown', remember);

    // Sous le terrain : annuler, réglages simples du terrain, tout effacer.
    const terrain = el('div', 'creator-terrain');
    const undoButton = el('button', 'export'); undoButton.type = 'button';
    undoButton.append('↶ ', el('span', 'creator-long', 'Annuler')); undoButton.setAttribute('aria-label', 'Annuler la dernière modification');
    undoButton.onclick = () => {
      const last = undo.pop(); if (!last) return;
      exercisePlayback++; exerciseDraft = JSON.parse(last); exerciseSelected = null; picked = null; window.cruzaLabZoneSelection = null;
      knownDrawings = (exerciseDraft.drawings || []).length; knownObjects = exerciseDraft.frames[0].objects.length; exerciseEnabled = true; exerciseEditorRefresh();
    };
    // Zoom du schéma : tous les éléments plus petits (− : place pour 22 joueurs) ou plus gros (+), d'un coup.
    // Les tailles restent les mêmes entre elles ; enregistré avec l'exercice (board.zoom).
    const ZOOMS = [.45, .55, .65, .75, .85, 1, 1.15, 1.3, 1.5];
    const zoomBar = el('div', 'creator-zoom'); zoomBar.setAttribute('role', 'group'); zoomBar.setAttribute('aria-label', 'Taille des éléments');
    const zoomOut = el('button', 'creator-zoom-btn', '−'), zoomLevel = el('span', 'creator-zoom-level', '100 %'), zoomIn = el('button', 'creator-zoom-btn', '+');
    for (const b of [zoomOut, zoomIn]) b.type = 'button';
    zoomOut.setAttribute('aria-label', 'Dézoomer : éléments plus petits'); zoomIn.setAttribute('aria-label', 'Zoomer : éléments plus gros');
    const zoomIcon = el('span', 'creator-zoom-icon'); zoomIcon.setAttribute('aria-hidden', 'true');
    zoomIcon.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="#0d1b36" stroke-width="2.2"/><path d="M15.5 15.5 21 21" stroke="#0d1b36" stroke-width="2.4" stroke-linecap="round"/></svg>';
    zoomBar.append(zoomIcon, zoomOut, zoomLevel, zoomIn);
    const zoomNow = () => (typeof exerciseDraft?.zoom === 'number' ? exerciseDraft.zoom : 1);
    function stepZoom(dir) {
      if (!exerciseDraft) return;
      const i = ZOOMS.findIndex((v) => v >= zoomNow() - .001), next = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, (i < 0 ? 5 : i) + dir))];
      remember(); exercisePlayback++;
      if (next === 1) delete exerciseDraft.zoom; else exerciseDraft.zoom = next;
      exerciseEnabled = true; exerciseEditorRefresh();
    }
    zoomIn.onclick = () => stepZoom(1); zoomOut.onclick = () => stepZoom(-1);
    function paintZoom() { const k = zoomNow(); zoomLevel.textContent = Math.round(k * 100) + ' %'; zoomOut.disabled = k <= ZOOMS[0]; zoomIn.disabled = k >= ZOOMS.at(-1); }
    form.querySelector('.studio-stage')?.append(zoomBar);
    // Fond du schéma : terrain entier, demi-terrain ou feuille vierge. Les zones se tracent ensuite avec « Délimiter ».
    const surface = el('div', 'creator-surface'), surfaceGroup = el('div', 'creator-segs');
    const surfaceButtons = [['full', 'Terrain'], ['half', 'Demi-terrain'], ['blank', 'Feuille vierge']].map(([k, t]) => {
      const b = el('button', 'creator-seg'); b.type = 'button'; b.dataset.surface = k; b.onclick = () => setSurface(k);
      const pic = el('span', 'creator-seg-pic'); pic.setAttribute('aria-hidden', 'true');
      pic.innerHTML = '<svg viewBox="0 0 40 26" width="40" height="26">' + {
        full: '<rect x="1" y="1" width="38" height="24" rx="2" fill="#eef6ef" stroke="#cbd8e7"/><g fill="none" stroke="#0d1b36" stroke-width="1"><rect x="2.5" y="2.5" width="35" height="21"/><line x1="20" y1="2.5" x2="20" y2="23.5"/><circle cx="20" cy="13" r="4"/><rect x="2.5" y="8" width="5" height="10"/><rect x="32.5" y="8" width="5" height="10"/></g>',
        half: '<rect x="1" y="1" width="38" height="24" rx="2" fill="#eef6ef" stroke="#cbd8e7"/><g fill="none" stroke="#0d1b36" stroke-width="1"><rect x="2.5" y="2.5" width="35" height="21"/><path d="M2.5 9a4 4 0 0 1 0 8"/><rect x="28" y="6" width="9.5" height="14"/><rect x="34" y="10" width="3.5" height="6"/></g>',
        blank: '<rect x="1" y="1" width="38" height="24" rx="2" fill="#fff" stroke="#cbd8e7"/><g stroke="#dbe6f3" stroke-width=".8"><path d="M8 1v24M16 1v24M24 1v24M32 1v24M1 7h38M1 13h38M1 19h38"/></g>',
      }[k] + '</svg>';
      b.append(pic, el('span', 'creator-seg-text', t)); return b;
    });
    surfaceGroup.append(...surfaceButtons);
    surface.append(el('span', 'creator-area-title', 'Fond'), surfaceGroup);
    // Taille des joueurs : Petit / Normal / Grand (board.playerSize). Le matériel garde sa taille.
    const SIZES = [[.8, 'Petit', 7], [1, 'Normal', 9], [1.25, 'Grand', 11.5]];
    const playerBox = el('div', 'creator-surface creator-player-size'), playerGroup = el('div', 'creator-segs');
    playerGroup.setAttribute('role', 'group'); playerGroup.setAttribute('aria-label', 'Taille des joueurs');
    const playerButtons = SIZES.map(([k, t, r]) => {
      const b = el('button', 'creator-seg'); b.type = 'button'; b.dataset.size = String(k); b.onclick = () => setPlayerSize(k);
      const pic = el('span', 'creator-seg-pic'); pic.setAttribute('aria-hidden', 'true');
      pic.innerHTML = '<svg viewBox="0 0 26 26" width="26" height="26"><circle cx="13" cy="13" r="' + r + '" fill="#2855a2" stroke="#fff" stroke-width="1.6"/></svg>';
      b.append(pic, el('span', 'creator-seg-text', t)); b.setAttribute('aria-label', 'Joueurs : ' + t.toLowerCase()); return b;
    });
    playerGroup.append(...playerButtons);
    playerBox.append(el('span', 'creator-area-title', 'Joueurs'), playerGroup);
    const playerSizeNow = () => (typeof exerciseDraft?.playerSize === 'number' ? exerciseDraft.playerSize : 1);
    function setPlayerSize(k) {
      if (!exerciseDraft || playerSizeNow() === k) return;
      remember(); exercisePlayback++;
      if (k === 1) delete exerciseDraft.playerSize; else exerciseDraft.playerSize = k;
      exerciseEnabled = true; exerciseEditorRefresh();
    }
    function paintPlayerSize() { const k = playerSizeNow(); for (const b of playerButtons) b.setAttribute('aria-pressed', String(Number(b.dataset.size) === k)); }
    const tokenSize = (o) => (window.cruzaTokenSize ? window.cruzaTokenSize(exerciseDraft, o) : zoomNow());
    const surfaceMode = () => (exerciseDraft?.half ? 'half' : exerciseDraft?.blank ? 'blank' : exerciseDraft?.lines ? 'full' : '');
    function setLines(v) { exerciseDraft.lines = v; const box = $('exercise-lines'); if (box) box.checked = v; }
    function setSurface(mode) {
      if (!exerciseDraft) return; remember();
      delete exerciseDraft.half; delete exerciseDraft.blank; delete exerciseDraft.area; setLines(mode === 'full');
      if (mode === 'half') exerciseDraft.half = true;
      if (mode === 'blank') exerciseDraft.blank = true;
      exerciseEnabled = true; exerciseEditorRefresh();
    }
    function paintSurface() {
      const mode = surfaceMode();
      for (const b of surfaceButtons) b.setAttribute('aria-pressed', String(b.dataset.surface === mode));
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
      notify('Schéma effacé. Touchez « Annuler » pour le retrouver.');
    };
    terrain.append(surface, playerBox);
    tools.prepend(terrain);

    layout.before(tools, helpRow);
    helpRow.append(finishPoly, selection);
    const zoneProps = form.querySelector('.exercise-live-properties'); if (zoneProps) helpRow.append(zoneProps);

    const current = () => left.querySelector('button[aria-pressed="true"]')?.dataset.tool || 'select';
    // Joueur bleu, rouge ou d'une autre couleur : c'est toujours le bouton « Joueur » qui est enfoncé.
    const shown = () => { const k = shownTool(); return k === 'blue' || k === 'red' || k === 'color' || PLAYER_KINDS[k]?.shirt ? 'player' : k; };
    const shownTool = () => {
      const t = current();
      if (t !== 'pass') arrowKind = null;
      if (t !== 'blue') playerKind = null;
      if (t !== 'zone') zoneShape = null;
      if (t !== 'select' && polyMode) { polyMode = false; closePoly(); }
      if (polyMode) return 'zonePoly';
      if (zoneShape && t === 'zone') return Object.keys(ZONE_SHAPES).find((k) => ZONE_SHAPES[k] === zoneShape);
      if (playerKind && t === 'blue') return PLAYER_KINDS[playerKind]?.shirt ? 'color' : playerKind;
      return arrowKind && t === 'pass' ? arrowKind : t;
    };
    const selected = () => exerciseDraft?.frames[exerciseFrame]?.objects.find((o) => o.id === exerciseSelected);
    function pick(key) {
      if (key !== 'zonePoly' && polyMode) { polyMode = false; closePoly(); }
      arrowKind = ['dribble', 'shot', 'limit'].includes(key) ? key : null;
      zoneShape = ZONE_SHAPES[key] || null;
      if (key === 'color' || key === 'player') key = shirt;
      playerKind = PLAYER_KINDS[key] ? key : null;
      polyMode = key === 'zonePoly';
      window.cruzaLabPendingArrow?.(arrowKind);
      window.cruzaLabPendingZone = zoneShape;
      const base = arrowKind ? 'pass' : zoneShape ? 'zone' : polyMode ? 'select' : playerKind ? 'blue' : key;
      left.querySelector('button[data-tool="' + base + '"]')?.click();
      syncTools();
    }
    function syncTools() {
      const key = shown();
      window.cruzaLabPendingArrow?.(arrowKind);
      window.cruzaLabPendingZone = zoneShape;
      for (const [k, b] of toolButtons) b.setAttribute('aria-pressed', String(k === key));
      // Pastille « outil en main » : même icône et même couleur que la tuile choisie.
      const active = toolButtons.get(key);
      mode.hidden = !active;
      if (active) {
        const icon = active.firstChild, copy = icon.tagName === 'CANVAS' ? Object.assign(document.createElement('canvas'), { width: icon.width, height: icon.height }) : icon.cloneNode(true);
        if (icon.tagName === 'CANVAS') copy.getContext('2d').drawImage(icon, 0, 0);
        mode.replaceChildren(copy, el('span', '', active.dataset.name || active.title));
        mode.style.setProperty('--g', getComputedStyle(active).getPropertyValue('--g') || '#2855a2');
      }
      hint.textContent = key === 'select' ? 'Choisissez un outil, puis touchez le terrain. Pour bouger un élément, faites-le glisser ; touchez-le pour changer sa couleur.'
        : key === 'player' || PLACE.has(key) || PLAYER_KINDS[key] ? 'Touchez le terrain pour poser ' + (PLAYER_KINDS[key === 'player' ? shirt : key]?.name || NAMES[key === 'player' ? shirt : key]) + '. Ensuite, l’outil revient sur « Déplacer » : vous pouvez le faire glisser.'
        : ARROW_NAMES[key] ? 'Glissez du départ vers l’arrivée pour tracer une flèche ' + ARROW_NAMES[key] + '. Touchez-la ensuite pour changer sa couleur ou la déplacer.'
        : key === 'limit' ? 'Glissez pour tracer une ligne : couper une zone en deux, marquer un hors-jeu… Touchez-la ensuite pour changer sa couleur.'
        : key === 'zone' || ZONE_SHAPES[key] ? 'Glissez sur le terrain pour tracer la zone (' + { zone: 'rectangle', zoneRound: 'rond', zoneDiamond: 'losange' }[key] + '). Touchez-la ensuite pour ses dimensions, ses coupelles et sa couleur.'
        : key === 'zonePoly' ? (poly.length ? 'Touchez le point suivant. Pour finir, touchez le premier point (ou « Terminer la forme »).' : 'Touchez le terrain à chaque coin de votre zone, un par un. Pour finir, touchez le premier point.')
        : key === 'coneLine' ? 'Glissez sur le terrain pour aligner une rangée de coupelles.'
        : key === 'text' ? 'Écrivez le texte, puis touchez le terrain pour le placer.' : '';
    }
    new MutationObserver(syncTools).observe(left, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });

    // Forme libre : un point par coin, fermée en touchant le premier point. Les coins sont gardés
    // en proportion du cadre de la zone, pour suivre ses poignées quand on l'agrandit.
    finishPoly.onclick = () => { closePoly(); syncTools(); };
    function closePoly() {
      const points = poly; poly = []; finishPoly.hidden = true;
      if (points.length < 3 || !exerciseDraft) { exerciseEditorRefresh(); return; }
      const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
      const x = Math.min(...xs), xx = Math.max(...xs), y = Math.min(...ys), yy = Math.max(...ys);
      if (xx - x < 2 || yy - y < 2) { exerciseEditorRefresh(); return; }
      remember();
      const zone = { type: 'zone', shape: 'poly', x, y, xx, yy, cones: 0, text: '',
        points: points.map((p) => ({ u: +((p.x - x) / (xx - x)).toFixed(4), v: +((p.y - y) / (yy - y)).toFixed(4) })) };
      exerciseDraft.drawings ||= []; exerciseDraft.drawings.push(zone);
      window.cruzaLabZoneSelection = zone; exerciseEnabled = true; exerciseEditorRefresh();
      polyMode = false; pick('select');
    }

    // Même conversion de position que l'éditeur de terrain.
    function point(e) {
      const r = canvas.getBoundingClientRect(), u = (e.clientX - r.left) / r.width * 100, v = (e.clientY - r.top) / r.height * 100;
      if (canvas.dataset.portrait === 'true') return { x: Math.max(0, Math.min(100, 100 - v)), y: Math.max(0, Math.min(100, u)) };
      const start = exerciseDraft.view === 'half' ? 50 : exerciseDraft.view === 'area' ? 73 : 0;
      return { x: Math.max(0, Math.min(100, start + u / 100 * (100 - start))), y: Math.max(0, Math.min(100, v)) };
    }
    // Touché franchement sur l'élément (pas à côté) : un ballon se pose au pied d'un joueur.
    const hit = (p) => [...exerciseDraft.frames[exerciseFrame].objects].reverse().find((o) => o.type !== 'zone' && Math.hypot((o.x - p.x) * 12, (o.y - p.y) * 7.5) < (['blue', 'red', 'keeper'].includes(o.type) ? 24 : o.type === 'goal' ? 40 : 16) * o.scale * tokenSize(o));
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
      if (polyMode) {
        e.preventDefault(); e.stopImmediatePropagation();
        const p = point(e), first = poly[0];
        if (first && poly.length >= 3 && Math.hypot((first.x - p.x) * 12, (first.y - p.y) * 7.5) < 26) { closePoly(); syncTools(); return; }
        if (poly.length < 40) poly.push(p);
        finishPoly.hidden = poly.length < 3; syncTools(); exerciseEditorRefresh(); return;
      }
      before = JSON.stringify(exerciseDraft);
      const p = point(e), t = current();
      // Un outil « poser » touché sur un élément existant : on le déplace au lieu d'en ajouter un.
      if (PLACE.has(t) && hit(p)) left.querySelector('button[data-tool="select"]')?.click();
      if (current() === 'select') {
        const zone = window.cruzaLabZoneSelection;
        const corner = zone && [[zone.x, zone.y], [zone.xx, zone.y], [zone.x, zone.yy], [zone.xx, zone.yy]].some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 3);
        if (hit(p)) picked = null;
        else if (!corner) {
          // Flèche ou texte touché : on le choisit et on peut le faire glisser.
          const line = (exerciseDraft.drawings || []).findLast((d) => d.type !== 'zone' && nearDrawing(d, p));
          if (line) {
            e.preventDefault(); e.stopImmediatePropagation();
            picked = line; exerciseSelected = null; window.cruzaLabZoneSelection = null;
            drag = { d: line, from: p, orig: { x: line.x, y: line.y, xx: line.xx, yy: line.yy } };
            exerciseEditorRefresh(); return;
          }
          picked = null;
          window.cruzaLabZoneSelection = (exerciseDraft.drawings || []).findLast((d) => d.type === 'zone' && p.x >= Math.min(d.x, d.xx) && p.x <= Math.max(d.x, d.xx) && p.y >= Math.min(d.y, d.yy) && p.y <= Math.max(d.y, d.yy)) || null;
          // Zone touchée à l'intérieur : elle se déplace en glissant.
          const z = window.cruzaLabZoneSelection;
          // (pas si l'éditeur de base attrape un joueur tout proche : même rayon que lui)
          const nearObject = exerciseDraft.frames[exerciseFrame].objects.some((o) => o.type !== 'zone' && Math.hypot((o.x - p.x) * 1.6, o.y - p.y) < 7 * o.scale);
          if (z && !nearObject) drag = { d: z, from: p, orig: { x: z.x, y: z.y, xx: z.xx, yy: z.yy } };
        }
      }
    }, true);
    // Glisser une zone, une flèche ou un texte : tout le tracé suit le doigt, sans sortir de la feuille.
    document.addEventListener('pointermove', (e) => {
      if (!drag || !dialog.open || !exerciseDraft) return;
      const p = point(e), o = drag.orig;
      let dx = p.x - drag.from.x, dy = p.y - drag.from.y;
      if (!drag.moved && Math.hypot(dx * 12, dy * 7.5) < 6) return;
      drag.moved = true;
      dx = Math.max(-Math.min(o.x, o.xx), Math.min(100 - Math.max(o.x, o.xx), dx));
      dy = Math.max(-Math.min(o.y, o.yy), Math.min(100 - Math.max(o.y, o.yy), dy));
      Object.assign(drag.d, { x: o.x + dx, xx: o.xx + dx, y: o.y + dy, yy: o.yy + dy });
      exercisePlayback++; exerciseEnabled = true; exerciseEditorRefresh();
    }, true);
    document.addEventListener('pointerup', () => {
      drag = null;
      if (before === null) return;
      setTimeout(() => {
        if (before !== null && exerciseDraft && JSON.stringify(exerciseDraft) !== before) { undo.push(before); if (undo.length > 40) undo.shift(); paintUndo(); }
        before = null; pendingKind = null;
        // Une fois l'élément posé ou tracé, l'outil repasse sur « Déplacer » : un nouveau clic le bouge au lieu d'en recréer un.
        if (created) { created = false; if (current() !== 'select' || arrowKind || zoneShape) pick('select'); }
      }, 0);
    }, true);
    function nearDrawing(d, p) {
      const ax = d.x * 12, ay = d.y * 7.5, bx = d.xx * 12, by = d.yy * 7.5, px = p.x * 12, py = p.y * 7.5;
      if (d.type === 'text') return Math.hypot(px - ax, py - ay) < 40;
      const len2 = (bx - ax) ** 2 + (by - ay) ** 2, t = len2 ? Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / len2)) : 0;
      return Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay))) < 18;
    }

    const refresh = exerciseEditorRefresh;
    exerciseEditorRefresh = function () {
      const d = exerciseDraft;
      if (d) {
        const n = (d.drawings || []).length;
        if (n > knownDrawings) {
          const last = d.drawings[n - 1];
          if (arrowKind && last.type === 'pass') last.type = arrowKind;
          // Pas de coupelles posées d'office autour d'une zone : l'éducateur les ajoute avec l'outil Coupelle s'il en veut.
          if (last.type === 'zone') last.cones = 0;
          if (penColor[last.type] && last.type !== 'zone' && last.type !== 'text') last.color = penColor[last.type];
          // La flèche qu'on vient de tracer est choisie (pas le joueur touché à son départ ou à son arrivée).
          created = true; if (last.type !== 'zone') { picked = last; exerciseSelected = null; }
          // Ligne presque droite : on la redresse (elle reste où on l'a tracée, pour couper une zone ou marquer un hors-jeu).
          if (last.type === 'limit') {
            const dx = Math.abs(last.xx - last.x) * 12, dy = Math.abs(last.yy - last.y) * 7.5;
            if (dy < dx * .12) last.yy = last.y; else if (dx < dy * .12) last.xx = last.x;
          }
          if (last.type === 'zone') { if (zoneShape && !last.shape) last.shape = zoneShape; window.cruzaLabZoneSelection = last; }
        }
        knownDrawings = n;
        // Un but posé près d'un côté se tourne face au jeu.
        const objects = d.frames[0].objects, latest = objects.at(-1);
        if (objects.length > knownObjects) { created = true; picked = null; }
        // Joueur neutre, 3e équipe ou coach : couleur et numéro propres à sa sorte (le coach porte « C »).
        // (l'éditeur de base repose la couleur bleue juste après : on la remet jusqu'au lâcher du doigt)
        if (objects.length > knownObjects && latest?.type === 'blue' && /^[0-9]+$/.test(latest.label || '')) {
          const kind = playerKind && !latest.role ? playerKind : null;
          if (kind) pendingKind = { id: latest.id, kind };
          const target = kind || kindOf(latest);
          const label = PLAYER_KINDS[kind]?.label || String(objects.filter((x) => x !== latest && x.type === 'blue' && kindOf(x) === target).length + 1);
          for (const frame of d.frames) { const o = frame.objects.find((x) => x.id === latest.id); if (o) o.label = label; }
        }
        if (pendingKind) {
          const kind = PLAYER_KINDS[pendingKind.kind];
          for (const frame of d.frames) { const o = frame.objects.find((x) => x.id === pendingKind.id); if (o) { o.color = kind.color; if (kind.role) o.role = kind.role; } }
        }
        if (objects.length > knownObjects && latest && ['goal', 'mini'].includes(latest.type) && !latest.rotation && (latest.x < 25 || latest.x > 75))
          for (const frame of d.frames) { const o = frame.objects.find((x) => x.id === latest.id); if (o) o.rotation = latest.x < 25 ? 90 : 270; }
        knownObjects = objects.length;
        if (!(d.drawings || []).includes(window.cruzaLabZoneSelection)) window.cruzaLabZoneSelection = null;
        if (!(d.drawings || []).includes(picked) || exerciseSelected) picked = null;
      }
      refresh.apply(this, arguments);
      if (!d || !dialog.open) return;
      // Redessin au propre avec un repère de sélection bleu, lisible sur le fond clair.
      drawExerciseBoard(canvas, d, d.frames[exerciseFrame].objects, exerciseFrame ? d.frames[exerciseFrame - 1].objects : null);
      const o = selected();
      if (o) {
        const c = canvas.getContext('2d'), r = (['blue', 'red', 'keeper'].includes(o.type) ? 44 : o.type === 'goal' ? 64 : 34) * o.scale * tokenSize(o);
        c.save(); c.strokeStyle = '#1f6bff'; c.lineWidth = 4; c.setLineDash([9, 7]); c.beginPath();
        if (d.view && d.view !== 'full' && canvas.dataset.portrait !== 'true') {
          const start = d.view === 'half' ? .5 : .73;
          c.ellipse((o.x / 100 - start) / (1 - start) * canvas.width, o.y / 100 * canvas.height, r * 2 / (1 - start), r * 2, 0, 0, Math.PI * 2);
        } else c.arc(o.x * 12, o.y * 7.5, r, 0, Math.PI * 2);
        c.stroke(); c.restore();
      }
      if (poly.length) {
        const c = canvas.getContext('2d');
        c.save(); c.strokeStyle = '#1f6bff'; c.fillStyle = '#1f6bff'; c.lineWidth = 3; c.setLineDash([12, 9]);
        c.beginPath(); poly.forEach((p, i) => (i ? c.lineTo(p.x * 12, p.y * 7.5) : c.moveTo(p.x * 12, p.y * 7.5))); c.stroke(); c.setLineDash([]);
        poly.forEach((p, i) => { c.beginPath(); c.arc(p.x * 12, p.y * 7.5, i ? 8 : 14, 0, Math.PI * 2); c.fill(); });
        c.restore();
      }
      if (picked) {
        const c = canvas.getContext('2d'), a = [picked.x * 12, picked.y * 7.5], b = [picked.xx * 12, picked.yy * 7.5];
        c.save(); c.strokeStyle = 'rgba(31,107,255,.28)'; c.lineWidth = 22; c.lineCap = 'round';
        c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke();
        c.fillStyle = '#1f6bff'; c.strokeStyle = '#fff'; c.lineWidth = 3;
        for (const [x, y] of picked.type === 'text' ? [a] : [a, b]) { c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill(); c.stroke(); }
        c.restore();
      }
      paintSurface(); paintZoom(); paintPlayerSize();
      const zone = picked ? null : window.cruzaLabZoneSelection;
      selection.hidden = !o && !zone && !picked;
      if (zoneProps) zoneProps.classList.add('creator-off');
      paintZoneTools(!o && zone ? zone : null);
      selName.textContent = o ? (o.role === 'coach' ? 'Coach' : (PLAYER_KINDS[kindOf(o)]?.title || exerciseEquipment[o.type] || 'Élément') + (o.label && o.label.length < 4 ? ' ' + o.label : '')) : zone ? 'Zone' : picked ? (DRAWING_NAMES[picked.type] || 'Tracé') : '';
      turn.hidden = !o || ['blue', 'red', 'keeper', 'ball', 'disc'].includes(o.type);
      copy.hidden = !o && !zone; if (sizeLabel) sizeLabel.hidden = true; // tailles fixes : on zoome le schéma à la place
      colour.hidden = true;
      const now = String(currentColor() || '').toLowerCase();
      for (const b of swatches.children) b.setAttribute('aria-pressed', String(b.dataset.color === now));
      const shirtable = !!o && o.type === 'blue' && o.role !== 'coach';
      for (const b of swatches.querySelectorAll('.creator-swatch-shirt')) b.hidden = !shirtable;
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
    const sizes = el('div', 'creator-sizes'); sizes.append(field('duration'), field('length'), field('width'));
    const extra = el('details', 'creator-extra'); extra.append(el('summary', '', 'Plus de détails (facultatif)'), field('organisation'), field('material'), field('success'), field('kind'));
    const texts = el('div', 'creator-texts'); texts.append(field('goal'), field('instructions'));
    // Chasubles d'après le schéma : une ligne par couleur de joueurs posée (le coach n'en porte pas).
    const bibs = el('div', 'creator-bibs'); bibs.hidden = true;
    const bibsText = el('p', 'creator-bibs-text'), bibsAdd = el('button', 'export creator-bibs-add', 'Ajouter au matériel'); bibsAdd.type = 'button';
    bibs.append(bibsText, bibsAdd);
    const PLURAL = { blue: 'bleues', red: 'rouges', orange: 'orange', yellow: 'jaunes', lime: 'vert clair', cyan: 'turquoise', violet: 'violettes', pink: 'roses', white: 'blanches', grey: 'grises', green: 'vertes' };
    function bibsLine() {
      const objects = exerciseDraft?.frames?.[0]?.objects || [], count = new Map();
      for (const o of objects) {
        if (o.role === 'coach' || !['blue', 'red', 'keeper'].includes(o.type)) continue;
        const k = o.type === 'blue' ? kindOf(o) : o.type; count.set(k, (count.get(k) || 0) + 1);
      }
      const order = ['blue', 'red', ...SHIRTS.map(([k]) => k), 'green'], parts = [];
      for (const k of order) if (count.get(k)) { const n = count.get(k), w = PLURAL[k] || k; parts.push(n + ' ' + (n > 1 ? w : w.replace(/s$/, ''))); }
      if (!parts.length && !count.get('keeper')) return '';
      let line = parts.length ? 'Chasubles : ' + parts.join(', ') : '';
      if (count.get('keeper')) line += (line ? ' · ' : '') + count.get('keeper') + ' tenue' + (count.get('keeper') > 1 ? 's' : '') + ' de gardien';
      return line;
    }
    function paintBibs() {
      const line = bibsLine(), material = $('custom-training-material');
      bibs.hidden = !line; bibsText.textContent = line ? 'D’après le schéma · ' + line : '';
      const has = material && material.value.split('\n').some((l) => l.trim() === line);
      bibsAdd.hidden = !material || has; bibsAdd.textContent = material && /^(Chasubles|\d+ tenues? de gardien)/m.test(material.value) ? 'Mettre à jour le matériel' : 'Ajouter au matériel';
    }
    bibsAdd.onclick = () => {
      const material = $('custom-training-material'), line = bibsLine(); if (!material || !line) return;
      const rest = material.value.split('\n').filter((l) => !/^(Chasubles\b|\d+ tenues? de gardien)/.test(l.trim()));
      material.value = [line, ...rest.filter((l, i) => l.trim() || i < rest.length - 1)].join('\n').trim();
      material.dispatchEvent(new Event('input', { bubbles: true })); extra.open = true; paintBibs();
    };
    $('custom-training-material')?.addEventListener('input', paintBibs);
    fields.append(el('h3', 'creator-title', 'Présentez votre exercice'), field('title'), texts, sizes, bibs, extra);
    sheet?.querySelector('.custom-training-grid')?.remove();

    // Thèmes : tous ceux de la Bible, un exercice peut en avoir plusieurs (ex. perte et récupération du ballon).
    const themes = el('section', 'creator-themes');
    themes.append(el('h3', 'creator-themes-title', 'Dans quels thèmes de la Bible ?'), el('p', 'creator-themes-lead', 'Cochez-en un ou plusieurs : l’exercice apparaîtra dans chacun.'));
    const themeButtons = [];
    for (const [key, , color] of AXES) {
      const group = el('div', 'creator-theme-group'); group.style.setProperty('--moment-color', color);
      group.append(el('span', 'creator-theme-axis', bmfCategories[key]?.label || key));
      const chips = el('div', 'creator-theme-chips');
      for (const [subKey, value] of Object.entries(bmfSubcategories)) {
        if (value.axis !== key) continue;
        const [first, ...rest] = value.label.split(' · ');
        const b = el('button', 'creator-theme-chip'); b.type = 'button'; b.dataset.sub = subKey;
        if (rest.length) b.append(el('span', 'creator-theme-zone', first.replace(/^Zone /, 'Z')), ' ', rest.join(' · ')); else b.append(first);
        b.onclick = () => { subs = subs.includes(subKey) ? subs.filter((k) => k !== subKey) : [...subs, subKey]; paintThemes(); schedulePreview(); };
        chips.append(b); themeButtons.push(b);
      }
      group.append(chips); themes.append(group);
    }
    function paintThemes() { for (const b of themeButtons) b.setAttribute('aria-pressed', String(subs.includes(b.dataset.sub))); }
    ficheStep.append(fields, themes, preview);

    let previewTimer = 0;
    const schedulePreview = () => { clearTimeout(previewTimer); previewTimer = setTimeout(paintPreview, 120); };
    fields.addEventListener('input', schedulePreview);
    function paintPreview() {
      const custom = { title: $('custom-training-title').value.trim(), goal: $('custom-training-goal').value.trim(), width: $('custom-training-width').value, length: $('custom-training-length').value };
      const axis = bmfSubcategories[subs[0]]?.axis || '';
      const card = el('article', 'creator-card'); card.dataset.moment = MOMENT[axis] || '';
      card.style.setProperty('--moment-color', AXES.find(([k]) => k === axis)?.[2] || '#142d50');
      const picture = el('div', 'creator-card-picture');
      const drawn = exerciseDraft && (exerciseEnabled || exerciseDraft.frames[0].objects.length || (exerciseDraft.drawings || []).length);
      if (drawn) {
        const image = document.createElement('canvas'); image.dataset.portrait = 'false';
        image.setAttribute('aria-label', 'Schéma de l’exercice'); drawExerciseBoard(image, exerciseDraft); picture.append(image);
      } else picture.append(el('span', 'creator-card-empty', 'Sans schéma'));
      const themeText = [bmfCategories[axis]?.label, bmfSubcategories[subs[0]]?.label].filter(Boolean).join(' · ') + (subs.length > 1 ? ' · + ' + (subs.length - 1) + ' autre' + (subs.length > 2 ? 's' : '') : '');
      card.append(picture, el('p', 'creator-card-theme', axis ? themeText : 'Sans thème : cochez-en un'), el('span', 'bible-mine-badge', 'Mon exercice'), el('h3', '', custom.title || 'Nom de votre exercice'));
      card.append(el('p', 'creator-card-goal', custom.goal || 'Le but de l’exercice apparaîtra ici.'));
      const facts = el('p', 'creator-card-facts');
      const minutes = $('custom-training-duration').value;
      for (const fact of [minutes ? minutes + ' min' : '', custom.width && custom.length ? custom.width + ' × ' + custom.length + ' m' : '', ...(drawn ? exerciseZoneSizes(exerciseDraft, true) : [])]) if (fact) facts.append(el('span', '', fact));
      card.append(facts);
      const redraw = el('button', 'creator-redraw', '✎ Modifier le schéma'); redraw.type = 'button'; redraw.onclick = () => goStep(2);
      preview.replaceChildren(el('p', 'creator-preview-title', 'Aperçu dans la Bible'), card, redraw);
    }

    editor.after(ficheStep);

    // ---------- Navigation : le schéma, puis la fiche ----------
    const back = el('button', 'export creator-back'), next = el('button', 'primary creator-next');
    back.append('← ', el('span', 'creator-long', 'Revenir au schéma'), el('span', 'creator-short', 'Schéma')); back.setAttribute('aria-label', 'Revenir au schéma');
    next.append(el('span', 'creator-long', 'Suivant : la fiche'), el('span', 'creator-short', 'Suivant'), ' →');
    back.type = next.type = 'button';
    back.onclick = () => goStep(2);
    next.onclick = () => goStep(3);
    undoButton.classList.add('creator-undo');
    footer.prepend(back); footer.append(next);
    // « Annuler » et « Tout effacer » en tête de la boîte à outils.
    clear.classList.add('creator-clear'); clear.textContent = ''; clear.append('✕ ', el('span', '', 'Tout effacer'));
    const actions = el('div', 'creator-actions'); actions.append(undoButton, clear); tools.prepend(actions);
    if (submit) submit.textContent = 'Enregistrer l’exercice';
    function goStep(n) {
      if (n !== 2 && polyMode) pick('select');
      step = n; form.dataset.creatorStep = String(n);
      editor.hidden = n !== 2; ficheStep.hidden = n !== 3;
      back.hidden = n === 2; next.hidden = n === 3; undoButton.hidden = n !== 2;
      if (sheet) sheet.hidden = true;
      const anim = form.querySelector('.studio-animation'); if (anim) anim.hidden = true;
      const title = form.querySelector('h2'); if (title) title.dataset.part = n === 2 ? 'Le schéma' : 'La fiche';
      if (n === 2) { syncTools(); paintUndo(); requestAnimationFrame(() => { window.dispatchEvent(new Event('resize')); try { exerciseEditorRefresh(); } catch {} }); }
      if (n === 3) { paintThemes(); paintPreview(); paintBibs(); }
      dialog.scrollTop = 0; form.scrollTop = 0;
    }
    form.addEventListener('invalid', () => goStep(3), true);

    // Les thèmes cochés suivent l'exercice : block.clubObjectives (tous) et block.clubObjective (le premier).
    let pendingTheme = null;
    form.addEventListener('submit', () => {
      pendingTheme = { subs: subs.filter((k) => bmfSubcategories[k]), editing: typeof trainingCustomEditing !== 'undefined' ? trainingCustomEditing : null };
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
          if (target && target.exerciseId === 'custom') {
            if (theme.subs.length) target.clubObjective = theme.subs[0]; else delete target.clubObjective;
            if (theme.subs.length > 1) target.clubObjectives = theme.subs.slice(); else delete target.clubObjectives;
          }
          return result;
        }, ...rest);
      };
    }

    // Fermer sans enregistrer : une question dans la page, pas de fenêtre confirm() (bloquée par certains navigateurs).
    let baseline = '';
    const signature = () => JSON.stringify([[...Object.keys(customTrainingLabels), 'kind', 'width', 'length', 'duration'].map((k) => $('custom-training-' + k)?.value), serializeExerciseBoard(), subs]);
    // Ni role « alertdialog » ni libellé commençant par « Fermer » : external-modal-close.js prendrait ce bouton
    // pour une croix de fermeture et le masquerait (on ne pouvait plus quitter un exercice commencé).
    const leave = el('div', 'creator-leave'); leave.hidden = true; leave.setAttribute('role', 'group'); leave.setAttribute('aria-live', 'assertive');
    const leaveText = el('p', '', 'Quitter sans enregistrer ? Vos changements seront perdus.');
    const leaveYes = el('button', 'export creator-danger', 'Quitter sans enregistrer'), leaveNo = el('button', 'primary', 'Continuer');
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
      const valid = (k) => k && bmfSubcategories[k];
      const saved = [...(Array.isArray(block?.clubObjectives) ? block.clubObjectives : []), block?.clubObjective].filter(valid);
      // Nouvel exercice : le thème de la séance est déjà coché (on peut le décocher).
      subs = [...new Set(saved.length || block?.custom?.title ? saved : [session?.bmfObjective].filter(valid))];
      undo.length = 0; created = false; picked = null; drag = null; arrowKind = null; zoneShape = null; polyMode = false; poly = []; finishPoly.hidden = true; restoreTool = null;
      window.cruzaLabPendingArrow?.(null); window.cruzaLabPendingZone = null; window.cruzaLabZoneSelection = null;
      knownDrawings = (exerciseDraft?.drawings || []).length; knownObjects = exerciseDraft?.frames[0].objects.length || 0; exerciseFrame = 0;
      const editing = !!block?.custom?.title;
      // Les nouveaux exercices commencent sur un terrain entier.
      if (!editing && exerciseDraft && !block?.custom?.board) { setLines(true); delete exerciseDraft.half; delete exerciseDraft.area; delete exerciseDraft.blank; delete exerciseDraft.showNumbers; exerciseEditorRefresh(); }
      const title = form.querySelector('h2'); if (title) title.textContent = editing ? 'Modifier mon exercice' : 'Créer mon exercice';
      extra.open = false;
      pick('select'); paintThemes(); goStep(editing ? 3 : 2);
      leave.hidden = true; setTimeout(() => { baseline = signature(); }, 0);
    };
    paintThemes(); goStep(2);
  });
})();
