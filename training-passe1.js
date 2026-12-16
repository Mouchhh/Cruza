// Séance · passe 1 (rangement) : le même moteur, mais l'écran est rangé.
// On ne réécrit rien : on DÉPLACE des éléments déjà là (ids, écouteurs et données restent intacts)
// dans des blocs « Plus d'options » / « Mes séances », et on retire les doublons.
// Chargé en dernier : tous les écrans de training-*.js existent déjà.
document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('training-space');
  if (!root || typeof el !== 'function') return;
  const $$ = (id) => document.getElementById(id);
  const labelOf = (id) => $$(id)?.closest('label') || null;
  const rename = (label, text) => {
    if (label?.firstChild?.nodeType === 3) label.firstChild.textContent = text;
  };

  // Un bloc repliable. Les champs obligatoires restent valides même repliés : si l'un d'eux est refusé,
  // le bloc s'ouvre tout seul pour que le navigateur puisse l'afficher.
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

  // ── Étape 1 · Mon équipe : l'essentiel d'abord ────────────────────────────────────────────────
  const step0 = $$('training-step-0');
  if (step0) {
    const extras = [step0.querySelector('.training-current-coach'), $$('training-title')?.closest('.document-title-field')];
    for (const id of ['training-age', 'training-level', 'training-context', 'training-coaching-load']) extras.push(labelOf(id));
    step0.append(more('Plus d’options', extras, 'training-more-team'));
    rename(labelOf('training-age'), 'Âge des joueurs');
    rename(labelOf('training-level'), 'Niveau du groupe');
    rename(labelOf('training-context'), 'Contexte');
    rename(labelOf('training-coaching-load'), 'Intensité');
  }

  // ── Étape 2 · Mon intention : un thème, ou l'assistant ────────────────────────────────────────
  const step1 = $$('training-step-1');
  if (step1) {
    const choice = step1.querySelector('.training-creation-choice');
    if (choice) {
      choice.querySelector(':scope > div')?.remove(); // le titre « Comment préparer votre séance ? » en double
      step1.append(more('Plus d’options', [choice], 'training-more-mode'));
    }
    const heading = step1.querySelector('.training-step-heading');
    const h2 = heading?.querySelector('h2');
    if (h2) h2.textContent = 'Qu’est-ce qu’on travaille ?';
    const lead = heading?.querySelector('p');
    if (lead) lead.textContent = 'Choisissez un thème, ou laissez Cruza vous proposer une séance.';
    rename(step1.querySelector('label.report-field'), 'Thème');
    rename($$('training-bmf-objective-label'), 'Sous-thème');
    for (const hint of step1.querySelectorAll('.report-panel > p.hint')) hint.hidden = true; // le moteur écrit encore dedans
    // L'assistant A à Z n'a plus d'onglet : on l'ouvre d'ici.
    const assistant = el('button', 'export training-open-assistant', '✨ Cruza me propose une séance complète');
    assistant.type = 'button';
    assistant.id = 'training-open-assistant';
    assistant.onclick = () => $$('training-assistant-open')?.click();
    step1.querySelector('.report-panel')?.append(assistant);
  }
  // Retour depuis l'assistant : un bouton clair dans le panneau.
  const panel = $$('training-assistant-az');
  if (panel) {
    const back = el('button', 'export training-assistant-back', '← Retour à ma séance');
    back.type = 'button';
    back.onclick = () => $$('training-prepare-tab')?.click();
    panel.prepend(back);
  }

  // ── Étape 3 · Le rendez-vous : date et heure ; le reste est rangé ──────────────────────────────
  const step2 = $$('training-step-2');
  if (step2) {
    const panels = [...step2.querySelectorAll(':scope > .report-panel')];
    const form = $$('training-date')?.closest('.training-form');
    const hint = form?.nextElementSibling?.matches('p.hint') ? form.nextElementSibling : null;
    const nodes = ['training-players', 'training-keepers', 'training-space-size'].map(labelOf);
    nodes.push(hint, $$('training-notes')?.closest('label'), $$('training-report-link'), panels[1], $$('training-whatsapp'));
    (panels[0] || step2).after(more('Plus d’options', nodes, 'training-more-meeting'));
    rename(labelOf('training-notes'), 'Objectif détaillé (facultatif)');
    rename(labelOf('training-players'), 'Joueurs présents, gardiens compris');
    rename(labelOf('training-keepers'), 'Dont gardiens');
    rename(labelOf('training-date'), 'Date');
  }

  // ── Étape 4 · Le déroulé : une seule porte « + Ajouter un exercice » ───────────────────────────
  const step3 = $$('training-step-3');
  if (step3) {
    const tools = $$('training-proposal-tools');
    const review = $$('training-review-summary');
    const sources = step3.querySelector('details.training-references');
    const toolsSummary = tools?.querySelector('summary');
    if (toolsSummary) toolsSummary.textContent = 'Propositions automatiques · assistant, ChatGPT, référentiel du club';
    step3.querySelector('.training-step-heading')?.after(more('Plus d’options', [tools, review, sources], 'training-more-session'));
    const toolbar = step3.querySelector('.training-custom-toolbar');
    if (toolbar) {
      const add = el('button', 'primary training-add-exercise', '+ Ajouter un exercice');
      add.type = 'button';
      add.id = 'training-add-exercise';
      add.setAttribute('aria-expanded', 'false');
      add.setAttribute('aria-controls', 'training-add-choices');
      const choices = el('div', 'training-add-choices');
      choices.id = 'training-add-choices';
      choices.hidden = true;
      const choice = (title, hint, action) => {
        const button = el('button', 'training-add-choice');
        button.type = 'button';
        button.append(el('strong', '', title), el('span', '', hint));
        button.onclick = () => {
          choices.hidden = true;
          add.setAttribute('aria-expanded', 'false');
          action();
        };
        return button;
      };
      choices.append(
        choice('La Bible de l’éduc', 'Les exercices proposés par Cruza', () => $$('training-catalogue-toggle')?.click()),
        choice('Mes exercices', 'Ceux que vous avez déjà créés', () => $$('training-personal-exercises')?.click()),
        choice('Créer mon exercice', 'Un nouvel exercice, à votre façon', () => $$('training-custom-add')?.click()),
      );
      add.onclick = () => {
        choices.hidden = !choices.hidden;
        add.setAttribute('aria-expanded', String(!choices.hidden));
      };
      toolbar.before(add, choices);
      // Les anciens boutons restent dans la page (le moteur s'en sert) mais ne sont plus montrés.
      toolbar.classList.add('training-legacy-doors');
    }
    // Un seul « Enregistrer » : celui du bas.
    root.classList.add('training-one-save');
  }

  // ── Page d'accueil Séance : bandeau, puis « Mes séances » repliable ───────────────────────────
  const library = $$('training-library-page');
  if (library) {
    const shelf = $$('training-shelf');
    const heading = library.querySelector('.training-step-heading');
    heading?.querySelector('p')?.remove();
    const h2 = heading?.querySelector('h2');
    if (h2) h2.textContent = 'Séance';
    const resume = $$('training-resume-session');
    const days = el('button', 'export training-days-button', 'Mes jours d’entraînement');
    days.type = 'button';
    days.onclick = () => typeof agendaRecurringConfigure === 'function' && agendaRecurringConfigure();
    const parts = [
      shelf?.querySelector('.animation-shelf-filters'),
      library.querySelector('.mc-search-row'),
      library.querySelector('.training-session-filters'),
      library.querySelector('.training-session-results'),
      library.querySelector('.report-library'),
      days,
      library.querySelector(':scope > p.hint'),
      $$('training-saved-cards'),
    ];
    const box = more('Mes séances', parts, 'training-my-sessions');
    box.id = 'training-my-sessions';
    (shelf || heading || library).after(box);
    // La ligne de recherche est créée un peu plus tard par mobile-comfort.js : on la range dès qu'elle apparaît.
    const adopt = () => {
      const row = library.querySelector(':scope > .mc-search-row');
      if (row) box.querySelector('.training-more-body').prepend(row);
    };
    adopt();
    new MutationObserver(adopt).observe(library, { childList: true });
    if (resume) shelf?.after(resume);
    const [themeFilter, objectiveFilter] = library.querySelectorAll('.training-session-filters label');
    rename(themeFilter, 'Thème');
    rename(objectiveFilter, 'Sous-thème');
  }

  // ── Menu : « Bible de l'éduc » devient une entrée à part ──────────────────────────────────────
  const bibleButton = $$('view-bible');
  const trainingButton = $$('view-training');
  if (bibleButton) {
    bibleButton.onclick = () => workspaceNavigation.run('view-training', () => trainingWizard.openCatalogue());
    // Attention : ne réécrire un attribut que s'il change, sinon l'observateur se relance sans fin.
    const setAttr = (node, name, value) => { if (node.getAttribute(name) !== value) node.setAttribute(name, value); };
    const sync = () => {
      const inBible = document.body.classList.contains('training-mode') && root.classList.contains('training-exercises-open');
      if (bibleButton.classList.contains('active') !== inBible) bibleButton.classList.toggle('active', inBible);
      setAttr(bibleButton, 'aria-pressed', String(inBible));
      if (!inBible && trainingButton && document.body.classList.contains('training-mode')) {
        if (!trainingButton.classList.contains('active')) trainingButton.classList.add('active');
        setAttr(trainingButton, 'aria-pressed', 'true');
        setAttr(trainingButton, 'aria-current', 'page');
      }
      if (inBible && trainingButton) {
        if (trainingButton.classList.contains('active')) trainingButton.classList.remove('active');
        setAttr(trainingButton, 'aria-pressed', 'false');
        if (trainingButton.hasAttribute('aria-current')) trainingButton.removeAttribute('aria-current');
      }
    };
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    if (trainingButton) new MutationObserver(sync).observe(trainingButton, { attributes: true, attributeFilter: ['class', 'aria-pressed'] });
    sync();
    // « Séances » ramène toujours à l'écran Séance : si la Bible est ouverte, on la referme.
    window.addEventListener('click', (event) => {
      if (!event.target.closest || !event.target.closest('#view-training')) return;
      if (!root.classList.contains('training-exercises-open')) return;
      setTimeout(() => {
        if (root.classList.contains('training-exercises-open')) trainingWizard.openLibrary();
        sync();
      }, 0);
    }, true);
  }

  // ── Rappel « équipe · date · durée » en haut des étapes 2 à 4 ─────────────────────────────────
  const recap = el('div', 'training-recap');
  const recapText = el('span', 'training-recap-text');
  const recapEdit = el('button', 'export training-recap-edit', 'Modifier');
  recapEdit.type = 'button';
  recapEdit.onclick = () => trainingWizard.go(0);
  recap.append(recapText, recapEdit);
  const paint = () => {
    if (typeof currentTraining === 'undefined' || typeof trainingDateClair !== 'function') return;
    recapText.textContent = [currentTraining.team || currentTraining.category, trainingDateClair(currentTraining.date, currentTraining.time), currentTraining.duration + ' min'].filter(Boolean).join(' · ');
    const step = trainingWizard.step();
    const anchor = $$('training-step-' + step)?.querySelector('.training-step-heading');
    if (!anchor || step === 0) recap.remove();
    else if (anchor.nextElementSibling !== recap) anchor.after(recap);
  };
  root.addEventListener('click', () => requestAnimationFrame(paint));
  root.addEventListener('input', paint);
  root.addEventListener('change', paint);
  document.addEventListener('training-library-updated', paint);
  new MutationObserver(() => requestAnimationFrame(paint)).observe(root, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  paint();
});
