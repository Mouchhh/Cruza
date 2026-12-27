// Séance · passe 2 : « aucune information n'est demandée deux fois ».
// Le même moteur (training-wizard.js) mais un parcours en 4 écrans + un écran « C'est prêt » :
//   1. On vérifie (équipe, date, heure, durée)  2. On travaille quoi ? (tuiles)
//   3. Comment on la construit ? (Cruza / mes exercices)  4. Ta séance (cartes)  5. C'est prêt ✓
// On DÉPLACE les champs existants (ids et écouteurs intacts) ; l'assistant lit la séance en cours.
document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('training-space');
  if (!root || typeof el !== 'function' || !window.trainingWizard) return;
  const $$ = (id) => document.getElementById(id);
  const labelOf = (id) => $$(id)?.closest('label') || null;
  const setText = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };
  const rename = (label, text) => { if (label?.firstChild?.nodeType === 3 && label.firstChild.textContent !== text) label.firstChild.textContent = text; };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const say = (message) => { const status = $$('training-status'); if (status) status.textContent = message; if (typeof notify === 'function') notify(message); };

  function more(title, nodes, className = '') {
    const box = document.createElement('details');
    box.className = ('training-more ' + className).trim();
    const summary = document.createElement('summary');
    summary.textContent = title;
    box.append(summary);
    const body = el('div', 'training-more-body');
    for (const node of nodes) if (node) body.append(node);
    box.append(body);
    return box;
  }
  root.addEventListener('invalid', (event) => {
    const hidden = event.target.closest?.('details.training-more');
    if (hidden) hidden.open = true;
  }, true);

  const steps = [0, 1, 2, 3].map((i) => $$('training-step-' + i));
  if (steps.some((s) => !s)) return;
  const [step0, step1, step2, step3] = steps;
  root.classList.add('training-p2', 'training-one-save');

  // ── Noms des étapes ───────────────────────────────────────────────────────────────────────────
  const names = ['On vérifie', 'On travaille quoi ?', 'Comment on la construit ?', 'Ta séance'];
  const heads = [
    ['On vérifie', 'Tout est déjà rempli : touchez une ligne pour la changer.'],
    ['On travaille quoi ?', 'Touchez un thème, ou directement un ou plusieurs sous-thèmes. Deux thèmes au maximum.'],
    ['Comment on la construit ?', 'Cruza vous la propose, ou vous choisissez vos exercices.'],
    ['Ta séance', 'Changez, retirez, ajoutez : puis enregistrez.'],
  ];
  names.forEach((name, i) => {
    const link = $$('training-step-link-' + i);
    const label = link?.querySelectorAll('span')[1];
    setText(label, name);
    const h2 = $$('training-step-title-' + i);
    setText(h2, heads[i][0]);
    setText(h2?.parentElement?.querySelector('p'), heads[i][1]);
  });

  // ── 1 · On vérifie ─────────────────────────────────────────────────────────────────────────────
  const recap = el('section', 'report-panel p2-recap');
  const recapRows = el('div', 'p2-rows');
  recap.append(recapRows);
  const rows = [
    ['training-team', 'Équipe'], ['training-category', 'Catégorie'],
    ['training-date', 'Date'], ['training-time', 'Heure'], ['training-duration', 'Durée (min)'],
    // Effectif et espace : ils changent vraiment la séance proposée, donc on les vérifie ici.
    ['training-players', 'Joueurs présents'], ['training-keepers', 'Dont gardiens'], ['training-space-size', 'Espace'],
    ['training-space-width', 'Largeur (m)'], ['training-space-length', 'Longueur (m)'],
  ];
  for (const [id, text] of rows) {
    const label = labelOf(id);
    if (!label) continue;
    rename(label, text);
    label.classList.add('p2-row');
    recapRows.append(label);
  }
  step0.append(recap);
  const pointage = el('button','export','Présences de la séance');
  pointage.id='attendance-quick';
  pointage.type='button';
  pointage.onclick=()=>trainingOpenAttendance();
  recap.prepend(pointage);

  // Le reste de l'ancien écran (âge, niveau, contexte, intensité, notes, outils) reste dans la page pour le moteur,
  // mais n'est plus montré : ces réglages ont des valeurs par défaut et n'aidaient pas l'éduc (retour de Hugo).
  const optionNodes = [
    step0.querySelector('.training-current-coach'),
    labelOf('training-age'), labelOf('training-level'), labelOf('training-context'), labelOf('training-coaching-load'),
    $$('training-notes')?.closest('label'), $$('training-report-link'), $$('training-attendance-open')?.closest('.report-panel'), $$('training-whatsapp'),
  ];
  rename(labelOf('training-age'), 'Âge des joueurs');
  rename(labelOf('training-level'), 'Niveau du groupe');
  rename(labelOf('training-context'), 'Contexte');
  rename(labelOf('training-coaching-load'), 'Intensité');
  rename(labelOf('training-notes'), 'Objectif détaillé (facultatif)');
  rename(labelOf('training-title'), 'Nom de la séance');
  // Les anciens panneaux vides sont cachés (jamais retirés : le moteur y écrit encore).
  const hideLeftovers = () => {
    for (const step of [step0, step2]) for (const child of step.children) {
      if (child.matches('.training-step-heading') || child === recap || child.id === 'p2-how') continue;
      const hasContent = child.querySelector('input,select,textarea,button,summary');
      if (!hasContent && child.dataset.p2gone !== '1') { child.dataset.p2gone = '1'; child.hidden = true; }
    }
  };

  // ── 2 · On travaille quoi ? : de grosses tuiles ───────────────────────────────────────────────
  for (const child of [...step1.children]) if (!child.matches('.training-step-heading')) child.classList.add('p2-old');
  const catSelect = $$('training-bmf-category');
  const objSelect = $$('training-bmf-objective');
  const tilesBox = el('div', 'p2-tiles');
  tilesBox.setAttribute('role', 'group');
  tilesBox.setAttribute('aria-label', 'Ce qu’on travaille');
  const picked = []; // jusqu'à 2 axes ; le premier est aussi dans le formulaire existant
  const tileByAxis = new Map();
  // Chaque thème montre ses sous-thèmes : on touche le thème (Cruza choisit), ou directement un sous-thème.
  const hints = { ball: 'Construire, avancer, finir', loss: 'Réagir tout de suite, replier', win: 'Récupérer, jouer vite', off: 'Presser, défendre', ludic: 'Jeux, échauffement, plaisir' };
  const hiddenSubs = typeof trainingAssistantHiddenObjectives !== 'undefined' ? trainingAssistantHiddenObjectives : [];
  const pickedSubs = []; // sous-thèmes choisis, dans l'ordre
  const chipByKey = new Map();
  const dropAxis = (axis) => { for (let i = pickedSubs.length - 1; i >= 0; i--) if (bmfSubcategories[pickedSubs[i]]?.axis === axis) pickedSubs.splice(i, 1); };
  const addAxis = (axis) => {
    if (picked.includes(axis)) return;
    if (picked.length >= 2) dropAxis(picked.shift());
    picked.push(axis);
  };
  for (const [axis, category] of Object.entries(bmfCategories)) {
    const tile = el('div', 'p2-tile');
    tile.dataset.axis = axis;
    tile.dataset.moment = { ball: 'possede', loss: 'perd', win: 'recupere', off: 'nepossede', ludic: 'ludique' }[axis] || '';
    const head = el('button', 'p2-tile-head');
    head.type = 'button';
    head.setAttribute('aria-pressed', 'false');
    head.append(el('strong', '', category.label), el('small', '', hints[axis] || ''));
    head.onclick = () => {
      const at = picked.indexOf(axis);
      if (at >= 0) { picked.splice(at, 1); dropAxis(axis); } else addAxis(axis);
      pushToForm();
      paintTiles();
    };
    const chips = el('div', 'p2-subs');
    for (const [key, sub] of Object.entries(bmfSubcategories)) {
      if (sub.axis !== axis || hiddenSubs.includes(key)) continue;
      const chip = el('button', 'p2-sub', sub.label);
      chip.type = 'button';
      chip.dataset.key = key;
      chip.setAttribute('aria-pressed', 'false');
      chip.onclick = () => {
        const at = pickedSubs.indexOf(key);
        if (at >= 0) pickedSubs.splice(at, 1);
        else { addAxis(axis); pickedSubs.push(key); }
        pushToForm();
        paintTiles();
      };
      chipByKey.set(key, chip);
      chips.append(chip);
    }
    tile.append(head, chips);
    tileByAxis.set(axis, tile);
    tilesBox.append(tile);
  }
  // Travail physique : un bloc de 10 minutes en plus du thème (l'assistant sait le placer après l'échauffement).
  let physicalKind = '';
  const physicalTile = el('div', 'p2-tile p2-tile-physical');
  physicalTile.dataset.moment = 'physique';
  const physicalHead = el('div', 'p2-tile-head p2-tile-head-static');
  physicalHead.append(el('strong', '', 'Travail physique'), el('small', '', 'En plus du thème · 10 min'));
  const physicalChips = el('div', 'p2-subs');
  for (const [kind, label] of [['speed', 'Vitesse'], ['plyo', 'Pliométrie · force'], ['endurance', 'Endurance · intermittent']]) {
    const chip = el('button', 'p2-sub', label);
    chip.type = 'button';
    chip.dataset.physical = kind;
    chip.setAttribute('aria-pressed', 'false');
    chip.onclick = () => {
      physicalKind = physicalKind === kind ? '' : kind;
      for (const other of physicalChips.children) other.setAttribute('aria-pressed', String(other.dataset.physical === physicalKind));
      physicalTile.classList.toggle('on', !!physicalKind);
    };
    physicalChips.append(chip);
  }
  physicalTile.append(physicalHead, physicalChips);
  tilesBox.append(physicalTile);
  function pushToForm() {
    if (!catSelect) return;
    const next = picked[0] || '';
    if (catSelect.value !== next) {
      catSelect.value = next;
      catSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (objSelect) {
      const sub = pickedSubs.find((key) => bmfSubcategories[key]?.axis === next) || '';
      if (objSelect.value !== sub && (!sub || [...objSelect.options].some((o) => o.value === sub))) {
        objSelect.value = sub;
        objSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
  }
  function pullFromForm() {
    const current = catSelect?.value;
    if (current && Object.hasOwn(bmfCategories, current) && picked[0] !== current) {
      const keep = picked.filter((a) => a !== current).slice(0, 1);
      for (const axis of [...picked]) if (axis !== current && !keep.includes(axis)) dropAxis(axis);
      picked.splice(0, picked.length, current, ...keep);
    } else if (!current && picked.length) { picked.length = 0; pickedSubs.length = 0; }
    const sub = objSelect?.value;
    if (sub && bmfSubcategories[sub]?.axis === picked[0] && !pickedSubs.includes(sub)) pickedSubs.unshift(sub);
  }
  function paintTiles() {
    for (const [axis, tile] of tileByAxis) {
      const on = picked.includes(axis);
      const head = tile.querySelector('.p2-tile-head');
      if (head.getAttribute('aria-pressed') !== String(on)) head.setAttribute('aria-pressed', String(on));
      tile.classList.toggle('on', on);
    }
    for (const [key, chip] of chipByKey) {
      const on = pickedSubs.includes(key);
      if (chip.getAttribute('aria-pressed') !== String(on)) chip.setAttribute('aria-pressed', String(on));
    }
    const hint = $$('p2-theme-hint');
    if (hint) setText(hint, picked.length ? '' : 'Facultatif : sans thème, vous choisirez vos exercices dans toute la Bible.');
    // Sans thème, Cruza ne peut pas proposer de séance : on le dit sur la carte, « Je choisis mes exercices » reste ouvert.
    // (On n'écrit que si ça change : chaque écriture relance les observateurs de la page.)
    const auto = $$('p2-propose'), autoText = auto?.querySelector('.p2-choice-text');
    if (auto && auto.classList.contains('p2-choice-off') !== !picked.length) auto.classList.toggle('p2-choice-off', !picked.length);
    const wanted = picked.length ? 'Une séance complète avec le thème choisi, l’échauffement et le retour au calme. Vous la retouchez ensuite.' : 'Choisissez d’abord un thème à l’étape précédente : Cruza construit la séance autour.';
    if (autoText && autoText.textContent !== wanted) autoText.textContent = wanted;
  }
  // L'ancien choix du sous-thème reste dans la page (le moteur l'utilise) mais n'est plus affiché.
  const precise = more('Sous-thème', [objSelect && $$('training-bmf-objective-label'), ...(!$$('training-bmf-objective-label') && objSelect ? [objSelect.closest('label')] : [])], 'p2-precise');
  precise.hidden = true;
  const themeHint = el('p', 'hint p2-theme-hint', '');
  themeHint.id = 'p2-theme-hint';
  themeHint.setAttribute('role', 'status');
  step1.append(tilesBox, precise, themeHint);

  // ── 3 · Comment on la construit ? ──────────────────────────────────────────────────────────────
  for (const child of [...step2.children]) if (!child.matches('.training-step-heading')) child.classList.add('p2-old-keep');
  const how = el('section', 'p2-how');
  how.id = 'p2-how';
  // Deux grandes cartes. (L'ancien champ « Un mot pour Cruza » est retiré : il ne changeait pas la proposition,
  // il était seulement recopié dans les notes de la séance.)
  const card = (cls, icon, title, text) => {
    const button = el('button', 'p2-choice ' + cls);
    button.type = 'button';
    button.append(el('span', 'p2-choice-icon', icon), el('strong', '', title), el('span', 'p2-choice-text', text));
    return button;
  };
  const propose = card('p2-choice-auto', '✦', 'Cruza me la propose', 'Une séance complète avec le thème choisi, l’échauffement et le retour au calme. Vous la retouchez ensuite.');
  propose.id = 'p2-propose';
  const manual = card('p2-choice-manual', '☰', 'Je choisis mes exercices', 'Vous piochez dans la Bible de l’éduc, dans vos exercices ou vous créez les vôtres.');
  manual.id = 'p2-manual';
  const choicesRow = el('div', 'p2-choices');
  choicesRow.append(propose, manual);
  const busy = el('p', 'hint p2-busy', '');
  busy.setAttribute('role', 'status');
  how.append(choicesRow, busy);
  step2.append(how);

  // Objectifs envoyés à l'assistant : le sous-thème précisé, sinon 1 à 2 sous-thèmes de chaque tuile.
  function objectivesToSend() {
    const hiddenKeys = typeof trainingAssistantHiddenObjectives !== 'undefined' ? trainingAssistantHiddenObjectives : [];
    const out = [];
    for (const key of pickedSubs) if (bmfSubcategories[key] && picked.includes(bmfSubcategories[key].axis)) out.push(key);
    const chosen = objSelect?.value;
    if (chosen && bmfSubcategories[chosen]) out.push(chosen);
    for (const axis of picked) {
      if (out.some((key) => bmfSubcategories[key]?.axis === axis)) continue;
      const keys = Object.entries(bmfSubcategories)
        .filter(([key, sub]) => sub.axis === axis && !hiddenKeys.includes(key))
        .map(([key]) => key);
      const take = picked.length === 1 ? 2 : 1;
      out.push(...(axis === 'ludic' ? keys.filter((k) => k === 'ludic-situation').concat(keys).slice(0, 1) : keys.slice(0, take)));
    }
    return [...new Set(out)].slice(0, 4);
  }

  // Thèmes choisis à cet écran, pour la Bible ouverte depuis la séance (training-bible-selection.js).
  window.trainingPickedThemes = () => ({ axes: picked.slice(), subs: pickedSubs.filter((k) => bmfSubcategories[k] && picked.includes(bmfSubcategories[k].axis)) });

  propose.onclick = () => {
    if (!picked.length) { setText(busy, 'Pour que Cruza vous la propose, choisissez d’abord un thème (← Précédent). Sinon, choisissez vos exercices.'); return; }
    if (!applyTrainingForm()) { say('Vérifiez la date, l’heure et la durée.'); window.trainingWizard.go(0); return; }
    const api = window.trainingAssistantAZ;
    if (!api?.proposeFrom) { say('L’assistant n’est pas disponible.'); return; }
    if (currentTraining.blocks.length && !confirm('Remplacer le déroulé actuel par une nouvelle proposition ?')) return;
    propose.disabled = manual.disabled = true;
    setText(busy, 'Cruza prépare votre séance…');
    // Un tour de boucle pour laisser le texte s'afficher avant le calcul.
    setTimeout(() => {
      try {
        const out = api.proposeFrom(structuredClone(currentTraining), { objectives: objectivesToSend(), physical: physicalKind });
        for (const key of ['bmfCategory', 'bmfObjective']) if (currentTraining[key] !== undefined) out[key] = currentTraining[key];
        currentTraining = out;
        saveTrainingDraft();
        syncTrainingForm();
        renderTrainingBlocks();
        if (typeof renderTrainingLibrary === 'function') renderTrainingLibrary();
        setText(busy, '');
        window.trainingWizard.go(3);
      } catch (error) {
        setText(busy, error.message || 'La proposition n’a pas pu être préparée.');
      } finally {
        propose.disabled = manual.disabled = false;
      }
    }, 30);
  };
  manual.onclick = () => {
    if (!applyTrainingForm()) { say('Vérifiez la date, l’heure et la durée.'); window.trainingWizard.go(0); return; }
    currentTraining.creationMode = 'manual';
    if (typeof trainingFriendlyTitle === 'function' && trainingGenericTitle(currentTraining.title)) currentTraining.title = trainingFriendlyTitle(objectivesToSend());
    saveTrainingDraft();
    window.trainingWizard.go(3);
    if (!currentTraining.blocks.length) openAddChoices(true);
  };

  // ── 4 · Ta séance ──────────────────────────────────────────────────────────────────────────────
  const tools = $$('training-proposal-tools');
  const review = $$('training-review-summary');
  const sources = step3.querySelector('details.training-references');
  const toolsSummary = tools?.querySelector('summary');
  if (toolsSummary) toolsSummary.textContent = 'Propositions automatiques · assistant, ChatGPT, référentiel du club';
  const sessionMore = more('Plus d’options', [...optionNodes, tools, review, sources], 'training-more-session');
  // Ajouter un exercice : les deux façons sont montrées directement (plus de bouton qui ouvre un menu).
  const add = el('h3', 'p2-add-title', 'Ajouter un exercice');
  add.id = 'training-add-exercise';
  const choices = el('div', 'training-add-choices p2-choices p2-add-choices');
  choices.id = 'training-add-choices';
  const choice = (cls, icon, title, hint, action) => {
    const button = el('button', 'p2-choice ' + cls);
    button.type = 'button';
    button.append(el('span', 'p2-choice-icon', icon), el('strong', '', title), el('span', 'p2-choice-text', hint));
    button.onclick = action;
    return button;
  };
  choices.append(
    // « Mes exercices » est rangé dans la Bible (choix « Toute la Bible / Mes exercices »).
    choice('p2-choice-auto', '☰', 'Choisir dans la Bible de l’éduc', 'Les exercices du thème de votre séance, et ceux que vous avez créés.', () => $$('training-catalogue-toggle')?.click()),
    choice('p2-choice-manual', '+', 'Créer mon exercice', 'Un nouvel exercice, dessiné à votre façon.', () => $$('training-custom-add')?.click()),
  );
  // Gardé pour les appels existants : les deux choix restent toujours visibles.
  function openAddChoices() {}
  const toolbar = step3.querySelector('.training-custom-toolbar');
  toolbar?.classList.add('training-legacy-doors');
  const blocksHost = $$('training-blocks');
  blocksHost?.after(add, choices, sessionMore);
  sessionMore.hidden = true;
  // Le nom de la séance reste modifiable, en haut de « Ta séance ».
  const titleField = $$('training-title')?.closest('.document-title-field');
  // Le nom de la séance se place dans la barre du bas, sur la ligne d'« Enregistrer la séance » (gain de place).
  if (titleField) { titleField.classList.add('p2-title-field'); titleField.hidden = true; $$('training-next')?.before(titleField); }

  // Cartes : schéma, titre, durée visibles ; ↑ ↓ ⇄ ✕ à portée de pouce ; le reste dans « Régler ».
  const keepText = (text) => /^[↑↓]$/.test(text) || text === 'Remplacer' || text === 'Retirer l’exercice';
  function decorateCards() {
    if (!blocksHost) return;
    for (const card of blocksHost.querySelectorAll(':scope > .training-block')) {
      if (card.dataset.p2 === '1') continue;
      card.dataset.p2 = '1';
      const controls = card.querySelector('.training-block-controls');
      if (!controls) continue;
      const tune = el('details', 'p2-tune');
      tune.append(el('summary', '', 'Régler cet exercice'));
      const tuneBody = el('div', 'p2-tune-body');
      const quick = el('div', 'p2-quick');
      for (const node of [...controls.children]) {
        const text = node.tagName === 'BUTTON' ? node.textContent.trim() : '';
        if (node.tagName === 'BUTTON' && keepText(text)) {
          if (text === 'Remplacer') { node.textContent = '⇄'; node.title = 'Remplacer par un autre exercice'; node.setAttribute('aria-label', node.title); node.classList.add('p2-replace'); }
          else if (text === 'Retirer l’exercice') { node.textContent = '✕'; node.title = 'Retirer cet exercice'; node.setAttribute('aria-label', node.title); node.classList.add('p2-remove'); }
          else { node.title = node.getAttribute('aria-label') || ''; node.classList.add('p2-move'); }
          quick.append(node);
        } else tuneBody.append(node);
      }
      // Les détails (temps de récupération, ajustements) vont dans « Régler » : la carte reste lisible.
      for (const extra of card.querySelectorAll(':scope > .training-block-budget, :scope > label.report-field')) tuneBody.append(extra);
      tune.append(tuneBody);
      controls.replaceChildren(tune);
      // Les 4 boutons rapides se placent à droite du titre, à portée de pouce.
      const heading = card.querySelector(':scope > .section-heading');
      if (heading) { heading.classList.add('p2-card-head'); heading.append(quick); } else controls.prepend(quick);
      const detail = card.querySelector(':scope > details:not(.p2-tune)');
      if (detail) detail.open = false;
    }
  }
  if (blocksHost) {
    let queued = false;
    new MutationObserver(() => {
      if (queued) return;
      queued = true;
      queueMicrotask(() => { queued = false; decorateCards(); });
    }).observe(blocksHost, { childList: true });
    decorateCards();
  }

  // ── Boutons du pied de page selon l'écran ──────────────────────────────────────────────────────
  const nextBtn = $$('training-next');
  const prevBtn = $$('training-previous');
  const stepIndex = () => steps.findIndex((s) => !s.hidden);
  function syncFooter() {
    const i = stepIndex();
    if (i < 0) return;
    const label = ['C’est bon →', 'Suivant →', '', 'Enregistrer la séance ✓'][i];
    if (titleField && titleField.hidden !== (i !== 3)) titleField.hidden = i !== 3;
    if (nextBtn) {
      if (label && nextBtn.textContent !== label) nextBtn.textContent = label;
      if (nextBtn.hidden !== (i === 2)) nextBtn.hidden = i === 2;
    }
    // Chaque étape est une nouvelle page : on repart du haut.
    if (root.dataset.p2step !== undefined && root.dataset.p2step !== String(i)) root.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
    root.dataset.p2step = String(i);
    root.style.setProperty('--p2-progress', ((i + 1) / 4 * 100).toFixed(0) + '%');
    pullFromForm();
    paintTiles();
    hideLeftovers();
  }
  // Le thème est facultatif : on peut passer l'écran 2 sans tuile (on choisira alors dans toute la Bible).
  new MutationObserver(syncFooter).observe(root, { attributes: true, attributeFilter: ['hidden', 'class'], subtree: true, childList: false });
  if (nextBtn) new MutationObserver(syncFooter).observe(nextBtn, { childList: true, characterData: true, subtree: true });
  document.addEventListener('training-library-updated', syncFooter);
  syncFooter();

  // ── 5 · C'est prêt ✓ ───────────────────────────────────────────────────────────────────────────
  const ready = el('section', 'p2-ready');
  ready.id = 'p2-ready';
  ready.hidden = true;
  ready.setAttribute('role', 'status');
  const readyTitle = el('h2', '', 'C’est prêt ✓');
  const readyLine = el('p', 'hint', '');
  const actions = el('div', 'p2-ready-actions');
  const mk = (text, cls, fn) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = fn; actions.append(b); return b; };
  let lastSaved = null;
  mk('Voir la fiche', 'primary', () => {
    if (!lastSaved) return;
    const copy = structuredClone(lastSaved);
    ready.hidden = true;
    const proceed = () => { currentTraining = copy; saveTrainingDraft(); syncTrainingForm(); renderTrainingBlocks(); window.trainingWizard.go(3); setTimeout(() => $$('training-pdf')?.click(), 60); };
    proceed();
  });
  mk('Mode terrain', 'export', () => {
    if (!lastSaved) return;
    const copy = structuredClone(lastSaved);
    ready.hidden = true;
    currentTraining = copy; saveTrainingDraft(); syncTrainingForm(); renderTrainingBlocks(); window.trainingWizard.go(3);
    setTimeout(() => $$('training-field-open')?.click(), 60);
  });
  mk('Partager', 'export', async () => {
    if (!lastSaved) return;
    const text = [lastSaved.title || 'Séance', trainingDateClair?.(lastSaved.date, lastSaved.time), (lastSaved.duration || '') + ' min', ...lastSaved.blocks.map((b, i) => (i + 1) + '. ' + (trainingExerciseForBlock(b)?.title || 'Exercice') + ' (' + b.duration + ' min)')].filter(Boolean).join('\n');
    try {
      if (navigator.share) await navigator.share({ title: lastSaved.title || 'Séance', text });
      else { await navigator.clipboard.writeText(text); say('Résumé copié : collez-le dans votre messagerie.'); }
    } catch { /* partage annulé */ }
  });
  mk('+ Créer une autre séance', 'export', () => { ready.hidden = true; window.trainingWizard.go(0); });
  mk('Mes séances', 'export', () => { ready.hidden = true; window.trainingWizard.openLibrary(); });
  ready.append(readyTitle, readyLine, actions);
  step3.after(ready);

  // Après l'enregistrement, le moteur remet une séance vierge : on garde la copie et on montre « C'est prêt ».
  const originalReset = window.trainingResetAfterSave;
  if (typeof originalReset === 'function') {
    window.trainingResetAfterSave = function () {
      const saved = structuredClone(currentTraining);
      const ok = originalReset.apply(this, arguments);
      if (ok) {
        lastSaved = saved;
        setText(readyLine, (typeof trainingCleanTitle === 'function' ? trainingCleanTitle(saved.title) : saved.title || 'Ta séance') + ' · ' + (saved.blocks?.length || 0) + ((saved.blocks?.length || 0) > 1 ? ' exercices' : ' exercice') + ' · rangée dans « Mes séances ».');
        for (const s of steps) s.hidden = true;
        ready.hidden = false;
        root.querySelector('.training-step-footer').hidden = true;
        root.dataset.p2step = 'ready';
        ready.scrollIntoView?.({ block: 'start', behavior: reduced() ? 'instant' : 'smooth' });
      }
      return ok;
    };
  }
  // Toute navigation ordinaire ferme « C'est prêt ».
  const leaveReady = () => {
    if (ready.hidden) return;
    const elsewhere = steps.some((s) => !s.hidden) || !$$('training-library-page').hidden || root.classList.contains('training-exercises-open');
    if (elsewhere) { ready.hidden = true; root.querySelector('.training-step-footer').hidden = false; }
  };
  new MutationObserver(leaveReady).observe(root, { attributes: true, attributeFilter: ['hidden', 'class'], subtree: true });
});

// Ajouter une fiche de la Bible à sa séance : plus de fenêtre « confirm » bloquante (invisible dans certains
// navigateurs intégrés, qui répondent « Annuler » tout seuls). On ajoute, puis un message donne la remarque éventuelle.
(() => {
  if (typeof addSuppliedExercise !== 'function') return;
  addSuppliedExercise = function (e) {
    if (!applyTrainingForm()) return notify('Vérifiez les paramètres de la séance.');
    if (currentTraining.blocks.length >= 20) return notify('20 exercices maximum dans une séance.');
    try {
      const result = suppliedExerciseBlock(e, suppliedSessionContext());
      const added = trainingCommitBlocks((blocks) => blocks.push(result.block));
      if (added === false) return added;
      const note = result.warnings.length ? ' · À ajuster : ' + result.warnings.join(' ') : '';
      notify('« ' + (e.title || 'Exercice') + ' » ajouté à votre séance' + note);
      return added;
    } catch (error) { notify(error.message); }
  };
})();
