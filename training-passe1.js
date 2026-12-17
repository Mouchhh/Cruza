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

  // (Les étapes du parcours de création sont rangées par training-passe2.js.)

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
    // « Mes séances » : une vraie rubrique, avec les 3 dernières séances visibles ;
    // la recherche et les filtres sont rangés dans « Rechercher et filtrer ».
    const search = more('Rechercher et filtrer', [
      shelf?.querySelector('.animation-shelf-filters'),
      library.querySelector('.mc-search-row'),
      library.querySelector('.training-session-filters'),
      library.querySelector('.training-session-results'),
      library.querySelector('.report-library'),
      library.querySelector(':scope > p.hint'),
    ], 'p1-search');
    const box = el('section', 'p1-my-sessions');
    box.id = 'training-my-sessions';
    const myTitle = el('h3', '', 'Mes séances');
    const myCount = el('span', 'p1-count', '');
    myTitle.append(myCount);
    const cards = $$('training-saved-cards');
    const showAll = el('button', 'export p1-show-all', '');
    showAll.type = 'button';
    showAll.onclick = () => { box.classList.toggle('p1-all'); paintMine(); };
    box.append(myTitle, search, cards || '', showAll);
    (shelf || heading || library).after(box);
    // Cartes « Mes séances » : un titre lisible, la date, puis Ouvrir / Réutiliser ; Supprimer reste discret.
    function simplifyCards() {
      if (!cards) return;
      for (const card of cards.querySelectorAll('.training-saved-card:not(.training-shelf-todo-card)')) {
        if (card.dataset.p1 === '1') continue;
        card.dataset.p1 = '1';
        card.classList.add('p1-card');
        const title = card.querySelector(':scope > div > strong');
        if (title && typeof trainingCleanTitle === 'function') { title.title = title.textContent; title.textContent = trainingCleanTitle(title.textContent); }
        const buttons = [...card.querySelectorAll(':scope > button')];
        const open = buttons.find((b) => b.textContent.trim() === 'Ouvrir');
        const copy = buttons.find((b) => b.classList.contains('planning-copy'));
        const remove = buttons.find((b) => b.classList.contains('training-session-delete'));
        if (open) open.className = 'primary';
        if (copy) { copy.textContent = 'Réutiliser'; copy.title = 'Copier cette séance sur une autre date'; }
        if (remove) { remove.classList.add('p1-delete'); remove.setAttribute('aria-label', 'Supprimer cette séance'); }
        const actions = el('div', 'p1-card-actions');
        for (const b of [open, copy, remove]) if (b) actions.append(b);
        card.append(actions);
      }
    }
    function paintMine() {
      simplifyCards();
      const n = cards ? cards.querySelectorAll('.training-saved-card').length : 0;
      myCount.textContent = n ? String(n) : '';
      showAll.hidden = true; // les séances sont déjà rangées par thème
      showAll.textContent = box.classList.contains('p1-all') ? 'Voir moins' : 'Voir toutes mes séances (' + n + ')';
    }
    if (cards) new MutationObserver(paintMine).observe(cards, { childList: true, subtree: true });
    paintMine();
    // La ligne de recherche est créée un peu plus tard par mobile-comfort.js : on la range dès qu'elle apparaît.
    const adopt = () => {
      const row = library.querySelector(':scope > .mc-search-row');
      if (row) search.querySelector('.training-more-body').prepend(row);
    };
    adopt();
    new MutationObserver(adopt).observe(library, { childList: true });
    if (resume) shelf?.after(resume);
    // Les entraînements de l'agenda (jours habituels) restent visibles sous le bandeau, hors de « Mes séances ».
    const upcoming = el('section', 'p1-upcoming');
    upcoming.id = 'training-upcoming';
    box.before(upcoming);
    const originalAfter = window.trainingShelfAfter;
    window.trainingShelfAfter = function (list, shown) {
      const result = typeof originalAfter === 'function' ? originalAfter.apply(this, arguments) : false;
      const todo = list?.querySelector(':scope > .training-shelf-todo') || document.querySelector('#training-saved-cards .training-shelf-todo');
      if (todo) {
        const title = todo.querySelector('h3');
        if (title?.firstChild?.nodeType === 3) title.firstChild.textContent = 'À préparer · 2 prochaines semaines ';
        upcoming.replaceChildren(todo, days);
      } else upcoming.replaceChildren(days);
      upcoming.hidden = false;
      return todo && !shown ? false : result;
    };
    if (typeof renderTrainingLibrary === 'function') renderTrainingLibrary();
    const [themeFilter, objectiveFilter] = library.querySelectorAll('.training-session-filters label');
    rename(themeFilter, 'Thème');
    rename(objectiveFilter, 'Sous-thème');
  }

  // ── Menu : « Bible de l'éduc » devient une entrée à part ──────────────────────────────────────
  const bibleButton = $$('view-bible');
  const trainingButton = $$('view-training');
  if (bibleButton) {
    // Le clic de la Bible passe par « Séances » : on le signale pour que « Séances referme la Bible » ne s'applique pas.
    let openingBible = false;
    bibleButton.onclick = () => {
      openingBible = true;
      try { workspaceNavigation.run('view-training', () => trainingWizard.openCatalogue()); } finally { openingBible = false; }
    };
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
        setAttr(bibleButton, 'aria-current', 'page');
      } else if (bibleButton.hasAttribute('aria-current')) bibleButton.removeAttribute('aria-current');
      placeBibleSearch(inBible);
    };
    // Accueil de la Bible : un bandeau comme celui des Séances, avec la recherche dedans.
    // La recherche revient à sa place quand la Bible sert de tiroir pendant la création d'une séance.
    const catalogue = $$('training-catalogue-drawer');
    const search = $$('training-search');
    const searchHome = document.createComment('training-search');
    const bibleBanner = el('div', 'animation-shelf-banner bible-banner');
    const bibleBannerText = el('div', 'animation-shelf-banner-text');
    bibleBannerText.append(
      el('p', 'eyebrow', 'LA BIBLE DE L’ÉDUC'),
      el('h1', '', 'Trouvez l’exercice de votre prochaine séance'),
      el('p', '', 'Des exercices animés, classés par moment du jeu. Cherchez un mot ou choisissez une intention.'),
    );
    const bibleBannerSearch = el('div', 'bible-banner-search');
    bibleBanner.append(bibleBannerText, bibleBannerSearch);
    if (catalogue && search) {
      search.before(searchHome);
      catalogue.prepend(bibleBanner);
    }
    function placeBibleSearch(inBible) {
      if (!catalogue || !search) return;
      if (inBible && search.parentNode !== bibleBannerSearch) bibleBannerSearch.append(search);
      if (!inBible && search.parentNode === bibleBannerSearch) searchHome.after(search);
    }
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    if (trainingButton) new MutationObserver(sync).observe(trainingButton, { attributes: true, attributeFilter: ['class', 'aria-pressed', 'aria-current'] });
    sync();
    // « Séances » ramène toujours à l'écran Séance : si la Bible est ouverte, on la referme.
    window.addEventListener('click', (event) => {
      if (openingBible || !event.target.closest || !event.target.closest('#view-training')) return;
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
