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
    // « + Séance en plus, hors agenda » passe dans le bandeau, sous « Ouvrir la séance », en lien discret.
    // (training-shelf.js ne fait que vider et remplir ces deux blocs : on peut les déplacer.)
    const shelfBanner = shelf?.querySelector('.animation-shelf-banner');
    const shelfActions = shelfBanner?.querySelector('.match-shelf-banner-actions');
    const createRow = shelf?.querySelector('.training-create-row');
    if (shelfBanner && shelfActions && createRow) {
      const side = el('div', 'training-banner-side');
      shelfActions.before(side);
      side.append(shelfActions, createRow);
    }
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
      const n = cards ? cards.querySelectorAll('.training-saved-card:not(.is-other-group)').length : 0; // « Mon groupe » masque les séances des autres groupes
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
    // Seule action gardée de l'ancienne rangée (« Ma séance en cours », « Mes exercices » sont cachés en page).
    const bibleCreate = el('button', 'primary bible-banner-create', '+ Créer mon exercice');
    bibleCreate.type = 'button';
    bibleCreate.onclick = () => $$('training-custom-add')?.click();
    const bibleBannerSide = el('div', 'bible-banner-side');
    bibleBannerSide.append(bibleBannerSearch, bibleCreate);
    bibleBanner.append(bibleBannerText, bibleBannerSide);
    if (catalogue && search) {
      search.before(searchHome);
      catalogue.prepend(bibleBanner);
    }
    function placeBibleSearch(inBible) {
      if (!catalogue || !search) return;
      if (inBible && search.parentNode !== bibleBannerSearch) bibleBannerSearch.append(search);
      if (!inBible && search.parentNode === bibleBannerSearch) searchHome.after(search);
    }

    // Filtres de la Bible en tuiles : un moment du jeu par tuile ; ses sous-thèmes s'affichent sous les tuiles quand on le choisit.
    // Les tuiles pilotent les boutons et la liste d'origine (exercise-reference-library.js), cachés en page.
    const refNav = document.querySelector('.exercise-reference-navigation');
    const refButtons = refNav?.querySelector('.exercise-reference-intentions');
    const refSelect = refNav?.querySelector('select');
    if (refNav && refButtons && refSelect && typeof bmfCategories !== 'undefined') {
      const moments = { ball: 'possede', loss: 'perd', win: 'recupere', off: 'nepossede', ludic: 'ludique' };
      const hints = { ball: 'Construire, avancer, finir', loss: 'Réagir tout de suite, replier', win: 'Récupérer, jouer vite', off: 'Presser, défendre', ludic: 'Jeux, échauffement, plaisir' };
      const tiles = el('div', 'bible-tiles');
      tiles.setAttribute('role', 'group');
      tiles.setAttribute('aria-label', 'Que voulez-vous travailler ?');
      const head = el('div', 'bible-tiles-head');
      const all = el('button', 'export bible-tiles-all', 'Tout voir');
      all.type = 'button';
      // « Tout voir » remet aussi la recherche à zéro : il remplace « Effacer les filtres », caché en page.
      all.onclick = () => { $$('bible-reset')?.click(); refButtons.querySelector('button[data-intention=""]')?.click(); paintTiles(); };
      head.append(el('h2', '', 'Que voulez-vous travailler ?'), all);
      const grid = el('div', 'bible-tiles-grid');
      const subsBox = el('div', 'bible-subs-box');
      const pickAxis = (axis) => refButtons.querySelector('button[data-intention="' + axis + '"]')?.click();
      for (const [axis, category] of Object.entries(bmfCategories)) {
        const tile = el('button', 'bible-tile');
        tile.type = 'button';
        tile.dataset.axis = axis;
        tile.dataset.moment = moments[axis] || '';
        tile.append(el('strong', '', category.label), el('small', '', hints[axis] || ''));
        // Toucher le thème choisi le désélectionne ; sinon on le choisit et ses sous-thèmes apparaissent.
        tile.onclick = () => {
          const on = refButtons.querySelector('button[aria-pressed="true"]')?.dataset.intention === axis;
          pickAxis(on ? '' : axis);
          paintTiles();
        };
        const subs = el('div', 'bible-tile-subs');
        subs.dataset.axis = axis;
        subs.dataset.moment = moments[axis] || '';
        for (const [key, sub] of Object.entries(bmfSubcategories)) {
          if (sub.axis !== axis) continue;
          const chip = el('button', 'bible-sub', sub.label);
          chip.type = 'button';
          chip.dataset.key = key;
          chip.onclick = () => {
            if (refSelect.value === key) { pickAxis(axis); paintTiles(); return; }
            pickAxis(axis);
            refSelect.value = key;
            refSelect.onchange?.();
            paintTiles();
            showResults();
          };
          subs.append(chip);
        }
        grid.append(tile);
        subsBox.append(subs);
      }
      tiles.append(head, grid, subsBox);
      refNav.before(tiles);
      // Depuis une séance (tiroir), le thème est déjà choisi : on affiche directement ses exercices,
      // avec un bandeau « thème de la séance » ; les tuiles ne s'ouvrent que sur « Changer de thème ».
      const themeBar = el('div', 'bible-theme-bar');
      const themeText = el('div', 'bible-theme-text');
      const themeChange = el('button', 'export bible-theme-change', 'Changer de thème');
      themeChange.type = 'button';
      themeChange.onclick = () => { tiles.classList.toggle('bible-tiles-open'); paintTiles(); };
      themeBar.append(themeText, themeChange);
      tiles.before(themeBar);
      subsBox.addEventListener('click', (event) => { if (event.target.closest('.bible-sub')) { tiles.classList.remove('bible-tiles-open'); paintTiles(); } });
      // Après un choix, on descend jusqu'aux fiches (sur téléphone, les tuiles prennent tout l'écran).
      const showResults = () => requestAnimationFrame(() => document.querySelector('.bible-results-row')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      function paintTiles() {
        const axis = refButtons.querySelector('button[aria-pressed="true"]')?.dataset.intention || '';
        const sub = refSelect.value;
        all.hidden = !axis && !sub && !search?.value;
        for (const tile of grid.children) {
          const on = tile.dataset.axis === axis;
          tile.classList.toggle('on', on);
          tile.setAttribute('aria-pressed', String(on));
        }
        for (const subs of subsBox.children) {
          subs.hidden = subs.dataset.axis !== axis;
          for (const chip of subs.children) chip.setAttribute('aria-pressed', String(chip.dataset.key === sub));
        }
        tiles.classList.toggle('has-theme', !!axis);
        themeBar.hidden = !axis;
        themeBar.dataset.moment = { ball: 'possede', loss: 'perd', win: 'recupere', off: 'nepossede', ludic: 'ludique' }[axis] || '';
        themeText.replaceChildren(el('span', '', 'Thème de la séance'), el('strong', '', [bmfCategories[axis]?.label, bmfSubcategories[sub]?.label].filter(Boolean).join(' · ')));
        themeChange.textContent = tiles.classList.contains('bible-tiles-open') ? 'Fermer les thèmes' : 'Changer de thème';
      }
      new MutationObserver(() => requestAnimationFrame(paintTiles)).observe(refButtons, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
      refSelect.addEventListener('change', paintTiles);
      search?.addEventListener('input', paintTiles);
      paintTiles();
    }

    // Le nombre d'exercices juste au-dessus des fiches (le choix de la bibliothèque y est rangé, caché en page).
    const results = $$('bible-results');
    const sourceLabel = document.querySelector('.supplied-library-filter');
    const list = $$('training-catalogue');
    if (results && list) {
      const row = el('div', 'bible-results-row');
      list.before(row);
      row.append(results);
      if (sourceLabel) row.append(sourceLabel);
    }
    // ── « Mes exercices » dans la Bible ─────────────────────────────────────────────────────────
    // Les exercices créés par l'éduc (training-exercise-library.js) s'affichent dans la Bible :
    // un choix « Toute la Bible / Mes exercices · N », et ses exercices en tête quand il cherche un mot.
    const tilesBlock = document.querySelector('.bible-tiles');
    let mineOnly = false;
    const mineSwitch = el('div', 'bible-source-switch');
    mineSwitch.setAttribute('role', 'group');
    mineSwitch.setAttribute('aria-label', 'Quels exercices afficher');
    const allSource = el('button', 'bible-source', 'Toute la Bible');
    const mineSource = el('button', 'bible-source', '★ Favoris');
    allSource.type = mineSource.type = 'button';
    mineSwitch.append(allSource, mineSource);
    const mineBox = el('section', 'bible-mine');
    mineBox.setAttribute('aria-label', 'Mes favoris');
    const normal = (text) => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('fr');
    // Seuls les exercices que l'éduc a créés : pas les fiches de la Bible copiées dans une séance
    // (elles gardent `importedExerciseId` et ont déjà leur fiche), ni le bloc « Bilan / Retour au calme » de l'assistant.
    const createdByCoach = (entry) => {
      const custom = entry.block?.custom || {};
      if (custom.importedExerciseId) return false;
      if (/^(\d+\.\s*)?Bilan \/ Retour au calme$/.test(String(custom.title || '').trim())) return false;
      return true;
    };
    const mineEntries = () => {
      try { return typeof trainingPersonalExercises === 'function' ? trainingPersonalExercises().filter(createdByCoach) : []; } catch { return []; }
    };
    function mineCard(entry) {
      const custom = entry.block.custom || {};
      const card = el('article', 'bible-mine-card');
      card.append(el('span', 'bible-mine-badge', 'Mon exercice'), el('h3', '', custom.title || 'Exercice sans titre'));
      if (custom.goal) card.append(el('p', 'bible-mine-goal', custom.goal));
      const facts = el('p', 'bible-mine-facts');
      for (const fact of [custom.width && custom.length ? custom.width + ' × ' + custom.length + ' m' : '', entry.block.duration ? entry.block.duration + ' min' : ''].filter(Boolean)) facts.append(el('span', '', fact));
      card.append(facts);
      const actions = el('div', 'bible-mine-actions');
      const add = el('button', 'primary', '+ Ajouter à ma séance');
      add.type = 'button';
      add.onclick = () => {
        if (currentTraining.blocks.length >= 20) { notify('20 exercices maximum dans une séance.'); return; }
        const copy = structuredClone(entry.block);
        copy.id = crypto.randomUUID();
        if (trainingCommitBlocks((blocks) => blocks.push(copy))) notify('« ' + (custom.title || 'Exercice') + ' » ajouté à votre séance.');
        paintMine();
      };
      const remove = el('button', 'bible-mine-delete', 'Supprimer');
      remove.type = 'button';
      remove.onclick = () => {
        if (!confirm('Supprimer « ' + (custom.title || 'cet exercice') + ' » de Mes exercices ? Les séances qui l’utilisent déjà le gardent.')) return;
        if (typeof trainingDeletePersonalExercise === 'function' && trainingDeletePersonalExercise(entry, activeCoach.id)) paintMine();
      };
      actions.append(add, remove);
      card.append(actions);
      return card;
    }
    // ── Favoris : une étoile sur chaque fiche de la Bible, gardée pour cet éduc ─────────────────
    const FAV_KEY = 'cruza-bible-favoris';
    const readFavs = () => { try { const v = JSON.parse(coachStorageGet(FAV_KEY) || '[]'); return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []); } catch { return new Set(); } };
    const writeFavs = (set) => {
      try { coachStorageSet(FAV_KEY, JSON.stringify([...set].slice(0, 2000))); } catch { return; }
      // Envoi au compte privé (coach-private-sync.js) pour retrouver ses favoris sur ses autres appareils.
      document.dispatchEvent(new CustomEvent('coach-private-changed', { detail: { kind: 'settings', key: 'profile' } }));
    };
    const favButton = (id) => {
      // Une simple étoile, posée en haut à droite de la fiche.
      const button = el('button', 'bible-fav');
      button.type = 'button';
      const paint = () => {
        const on = readFavs().has(id);
        button.textContent = on ? '★' : '☆';
        button.setAttribute('aria-pressed', String(on));
        button.title = on ? 'Retirer de mes favoris' : 'Ajouter à mes favoris';
        button.setAttribute('aria-label', button.title);
      };
      button.onclick = () => {
        const favs = readFavs();
        if (favs.has(id)) favs.delete(id); else favs.add(id);
        writeFavs(favs);
        paint();
        notify(favs.has(id) ? 'Ajouté à vos favoris.' : 'Retiré de vos favoris.');
        paintMine();
      };
      button.repaintFavorite = paint;
      paint();
      return button;
    };
    const decorateCatalogue = () => {
      for (const card of document.querySelectorAll('#training-catalogue .bible-card[data-exercise]')) {
        if (card.querySelector('.bible-fav')) continue;
        card.append(favButton(card.dataset.exercise));
      }
    };
    const catalogueHost = $$('training-catalogue');
    if (catalogueHost) new MutationObserver(() => { decorateCatalogue(); injectMine(); }).observe(catalogueHost, { childList: true });
    decorateCatalogue();
    // Une fiche favorite : exactement la même fiche que dans la Bible (schéma, thème, type, but, format).
    function favCard(e) {
      const card = el('article', 'training-catalogue-card bible-card supplied-exercise-card bible-fav-card');
      card.dataset.exercise = e.id;
      card.dataset.moment = e.moment || '';
      const picture = el('button', 'bible-card-picture');
      picture.type = 'button';
      picture.setAttribute('aria-label', 'Voir le schéma : ' + (e.title || 'exercice'));
      picture.onclick = () => { if (typeof openSuppliedSheet === 'function') openSuppliedSheet(e); };
      try { const svg = suppliedReferenceBoard(e).svg; svg.setAttribute('aria-hidden', 'true'); picture.append(svg, el('span', 'bible-card-picture-label', 'Voir le schéma')); } catch { picture.append(el('span', 'bible-card-picture-label', 'Voir le schéma')); }
      const moment = typeof suppliedExerciseEngine !== 'undefined' ? suppliedExerciseEngine.moments?.[e.moment]?.label : '';
      card.append(picture, el('p', 'exercise-classification', [moment, e.sub].filter(Boolean).join(' · ')));
      if (e.type) card.append(el('span', 'eyebrow', e.type));
      card.append(el('h3', '', e.title || 'Exercice'));
      if (e.obj || e.goal) card.append(el('p', 'bible-card-goal', e.obj || e.goal));
      const format = el('p', 'bible-card-format');
      for (const fact of [e.players?.[1] ? e.players[1] + ' joueurs' : '', e.duration ? e.duration + ' min' : '', e.size?.length ? e.size.join(' × ') + ' m' : ''].filter(Boolean)) format.append(el('span', 'exercise-reference-badge', fact));
      card.append(format);
      const actions = el('div', 'bible-card-actions');
      const add = el('button', 'primary', '+ Ajouter à ma séance');
      add.type = 'button';
      add.onclick = () => { if (typeof addSuppliedExercise === 'function') addSuppliedExercise(e); };
      const open = el('button', 'export', 'Voir l’exercice');
      open.type = 'button';
      open.onclick = () => { if (typeof openSuppliedSheet === 'function') openSuppliedSheet(e); };
      actions.append(add, open);
      card.append(actions, favButton(e.id));
      return card;
    }
    // Chaque exercice perso est rangé dans ses thèmes (il peut en avoir plusieurs), sinon dans celui de la séance où il a été créé.
    const themeOf = (entry) => {
      const session = (typeof trainingLibrary !== 'undefined' && trainingLibrary.find((s) => s.id === entry.sessionId)) || (entry.draft ? currentTraining : null);
      const own = [...(Array.isArray(entry.block.clubObjectives) ? entry.block.clubObjectives : []), entry.block.clubObjective].filter((k) => k && bmfSubcategories[k]);
      const subs = [...new Set(own.length ? own : [session?.bmfObjective].filter((k) => k && bmfSubcategories[k]))];
      const sub = subs[0] || '';
      return { sub, subs, axis: bmfSubcategories[sub]?.axis || (bmfCategories[session?.bmfCategory] ? session.bmfCategory : '') };
    };
    // Mes exercices qui correspondent au thème, au sous-thème et à la recherche affichés dans la Bible.
    function mineFilter() {
      const entries = mineEntries();
      const query = normal(search?.value.trim());
      const pickedAxis = document.querySelector('.exercise-reference-intentions button[aria-pressed="true"]')?.dataset.intention || '';
      const pickedSub = document.querySelector('.exercise-reference-navigation select')?.value || '';
      const subKey = bmfSubcategories[pickedSub] ? pickedSub : '';
      const inTheme = (entry) => {
        if (!pickedAxis) return true;
        const theme = themeOf(entry);
        if (!theme.subs.length) return theme.axis === pickedAxis;
        return theme.subs.some((k) => bmfSubcategories[k].axis === pickedAxis && (!subKey || k === subKey));
      };
      const mine = entries.filter((entry) => inTheme(entry) && normal([entry.block.custom?.title, entry.block.custom?.goal].join(' ')).includes(query));
      return { entries, query, pickedAxis, subKey, mine };
    }
    // Une fiche « Mon exercice » au format des fiches de la Bible : schéma, thème, titre, but, format, actions.
    const momentOfAxis = { ball: 'possede', loss: 'perd', win: 'recupere', off: 'nepossede', ludic: 'ludique' };
    function bibleMineCard(entry) {
      const custom = entry.block.custom || {};
      const found = themeOf(entry);
      // Thème affiché : celui de la tuile choisie dans la Bible, sinon le premier de l'exercice.
      const picked = document.querySelector('.exercise-reference-intentions button[aria-pressed="true"]')?.dataset.intention || '';
      const shownSub = found.subs.find((k) => bmfSubcategories[k].axis === picked) || found.sub;
      const theme = { ...found, sub: shownSub, axis: bmfSubcategories[shownSub]?.axis || found.axis };
      const card = el('article', 'training-catalogue-card bible-card supplied-exercise-card bible-card-mine');
      card.dataset.moment = momentOfAxis[theme.axis] || '';
      card.dataset.mine = (trainingPersonalExerciseKey?.(entry.block) || custom.title || '') + '@' + picked;
      const picture = el('div', 'bible-card-picture bible-card-mine-picture');
      if (custom.board && typeof exerciseBoardPreview === 'function') {
        try { picture.append(exerciseBoardPreview(custom.board, custom.title || 'Mon exercice')); } catch { picture.append(el('span', 'bible-card-mine-noboard', 'Mon exercice')); }
      } else picture.append(el('span', 'bible-card-mine-noboard', 'Sans schéma'));
      const others = theme.subs.length - 1;
      const themeText = [bmfCategories[theme.axis]?.label, bmfSubcategories[theme.sub]?.label].filter(Boolean).join(' · ') + (others > 0 ? ' · + ' + others + ' autre' + (others > 1 ? 's' : '') : '');
      card.append(picture, el('p', 'exercise-classification', themeText || 'Sans thème'), el('span', 'eyebrow', 'Mon exercice'), el('h3', '', custom.title || 'Exercice sans titre'));
      if (custom.goal) card.append(el('p', 'bible-card-goal', custom.goal));
      const facts = [entry.block.duration ? entry.block.duration + ' min' : '', custom.width && custom.length ? custom.width + ' × ' + custom.length + ' m' : '', ...(typeof exerciseZoneSizes === 'function' ? exerciseZoneSizes(custom.board, true) : [])].filter(Boolean);
      if (facts.length) { const format = el('p', 'bible-card-format'); for (const fact of facts) format.append(el('span', 'exercise-reference-badge', fact)); card.append(format); }
      const actions = mineCard(entry).querySelector('.bible-mine-actions');
      if (actions) { actions.className = 'bible-card-actions'; card.append(actions); }
      return card;
    }
    // « Toute la Bible » : mes exercices sont mélangés aux fiches, en tête de la première page, et comptés.
    function injectMine() {
      const host = $$('training-catalogue');
      if (!host) return;
      const { mine, pickedAxis } = mineFilter();
      const show = !mineOnly && (typeof bibleCataloguePage === 'undefined' || bibleCataloguePage === 0) ? mine : [];
      // La tuile choisie fait partie de la clé : un exercice à plusieurs thèmes affiche celui de la tuile.
      const wanted = show.map((entry) => (trainingPersonalExerciseKey?.(entry.block) || entry.block.custom?.title || '') + '@' + pickedAxis).join('|');
      const present = [...host.querySelectorAll(':scope > .bible-card-mine')];
      if (present.map((card) => card.dataset.mine).join('|') !== wanted) {
        present.forEach((card) => card.remove());
        const cards = show.map(bibleMineCard);
        const firstCard = host.querySelector(':scope > article, :scope > p.hint');
        if (firstCard) firstCard.before(...cards); else host.prepend(...cards);
        host.querySelector(':scope > p.hint')?.toggleAttribute('hidden', cards.length > 0);
      }
      const results = $$('bible-results');
      if (results) {
        // La Bible réécrit « N exercice(s) trouvé(s) » à chaque rendu ; on y ajoute les miens.
        const raw = results.textContent;
        const base = raw.includes('à vous') ? Number(results.dataset.base) : Number((raw.match(/^(\d+)/) || [])[1]);
        const own = mineOnly ? 0 : mine.length;
        if (Number.isFinite(base)) {
          results.dataset.base = String(base);
          const next = (base + own) + ' exercice(s) trouvé(s)' + (own ? ' · dont ' + own + ' à vous' : '');
          if (raw !== next) results.textContent = next;
        }
      }
    }
    function paintMine() {
      const { entries, query, pickedAxis, subKey, mine } = mineFilter();
      // Favoris : mêmes tuiles et même recherche que la Bible.
      const favs = readFavs();
      let favList = [];
      if (favs.size && typeof suppliedCatalogueExercises === 'function') {
        try { favList = suppliedCatalogueExercises({ axis: pickedAxis, objective: subKey, query: search?.value.trim() || '' }).filter((e) => favs.has(e.id)); } catch { favList = []; }
      }
      mineSource.textContent = '★ Favoris · ' + (entries.length + favs.size);
      allSource.setAttribute('aria-pressed', String(!mineOnly));
      mineSource.setAttribute('aria-pressed', String(mineOnly));
      if (root.classList.contains('bible-mine-only') !== mineOnly) root.classList.toggle('bible-mine-only', mineOnly);
      mineBox.replaceChildren();
      const section = (title, cards) => {
        if (!cards.length) return;
        if (title) mineBox.append(el('h2', 'bible-mine-title', title));
        const grid = el('div', 'bible-mine-grid');
        grid.append(...cards);
        mineBox.append(grid);
      };
      if (mineOnly) {
        // « Favoris » : mes exercices créés (liseret de couleur) et les fiches étoilées, triés par les tuiles, en une seule grille.
        if (!entries.length && !favs.size) {
          mineBox.append(el('p', 'bible-mine-empty', 'Rien ici pour l’instant. Touchez « ☆ Favori » sur une fiche, ou créez votre exercice : il apparaîtra ici.'));
        } else if (!mine.length && !favList.length) {
          mineBox.append(el('p', 'bible-mine-empty', pickedAxis || query ? 'Aucun favori dans ce thème. Changez de thème pour voir les autres.' : 'Aucun favori.'));
        } else {
          section('', [...mine.map(bibleMineCard), ...favList.map(favCard)]);
        }
      }
      // « Toute la Bible » : ils sont directement dans la grille des fiches (injectMine).
      mineBox.hidden = !mineBox.childElementCount;
      injectMine();
    }
    if (tilesBlock && search) {
      tilesBlock.before(mineSwitch);
      document.querySelector('.bible-results-row')?.before(mineBox);
      allSource.onclick = () => { mineOnly = false; paintMine(); };
      mineSource.onclick = () => { mineOnly = true; paintMine(); };
      search.addEventListener('input', paintMine);
      // Le thème choisi (tuile ou sous-thème) trie aussi vos exercices.
      const intentionNav = document.querySelector('.exercise-reference-intentions');
      if (intentionNav) new MutationObserver(() => requestAnimationFrame(paintMine)).observe(intentionNav, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
      document.querySelector('.exercise-reference-navigation select')?.addEventListener('change', paintMine);
      document.addEventListener('training-library-updated', paintMine);
      // Favoris reçus d'un autre appareil : on rafraîchit les étoiles et « Mes exercices ».
      document.addEventListener('cruza-favorites-updated', () => {
        for (const button of document.querySelectorAll('.bible-fav')) button.repaintFavorite?.();
        paintMine();
      });
      // À chaque ouverture de la Bible (en page depuis le menu, ou en tiroir depuis une séance),
      // on repart sur « Toute la Bible » avec un compte à jour.
      const layout = root.querySelector('.training-layout');
      const pageOpen = () => root.classList.contains('training-exercises-open') && !root.hidden;
      const drawerOpen = () => !!layout?.classList.contains('catalogue-open');
      // Au chargement, on fait comme si la Bible venait de s'ouvrir (la page peut se rouvrir directement dessus).
      let wasPage = false, wasDrawer = false;
      const watch = () => {
        const page = pageOpen(), drawer = drawerOpen();
        if (page && !wasPage) {
          // Ouverte depuis le menu, la Bible montre tout : on retire le filtre caché hérité de la séance ouverte.
          const hidden = $$('training-filter');
          if (hidden?.value) { hidden.value = ''; hidden.dispatchEvent(new Event('change', { bubbles: true })); }
          // Même chose pour le thème que la séance a pu fixer : on repart de « tous les thèmes ».
          const clearTheme = () => {
            const pressed = document.querySelector('.exercise-reference-intentions button[aria-pressed="true"]');
            if (pressed?.dataset.intention) document.querySelector('.exercise-reference-intentions button[data-intention=""]')?.click();
          };
          clearTheme();
          // Au premier affichage, la Bible remet son dernier thème un peu après : on repasse derrière.
          setTimeout(clearTheme, 250);
        }
        if (drawer && !wasDrawer) {
          document.querySelector('.bible-tiles')?.classList.remove('bible-tiles-open');
          // Depuis une séance, la Bible s'ouvre directement sur le thème de la séance (sous-thème s'il y en a un),
          // affiché sur les tuiles ; l'ancien filtre caché est vidé pour ne pas filtrer deux fois.
          const hidden = $$('training-filter');
          const known = (k) => typeof bmfSubcategories !== 'undefined' && (bmfSubcategories[k] || (typeof bmfCategories !== 'undefined' && bmfCategories[k]));
          const found = [currentTraining?.bmfObjective, currentTraining?.bmfCategory, hidden?.value].find((k) => k && known(k));
          const key = typeof bmfCanonicalSubcategory === 'function' && bmfCanonicalSubcategory(found) ? bmfCanonicalSubcategory(found) : found;
          const navButtons = document.querySelector('.exercise-reference-intentions');
          const navSelect = document.querySelector('.exercise-reference-navigation select');
          if (hidden?.value) { hidden.value = ''; hidden.dispatchEvent(new Event('change', { bubbles: true })); }
          if (key && navButtons && navSelect) {
            const axis = bmfSubcategories[key]?.axis || key;
            navButtons.querySelector('button[data-intention="' + axis + '"]')?.click();
            if (bmfSubcategories[key]) { navSelect.value = key; navSelect.dispatchEvent(new Event('change')); }
          }
        }
        if ((page && !wasPage) || (drawer && !wasDrawer)) { mineOnly = false; paintMine(); }
        if (!page && !drawer && mineOnly) { mineOnly = false; paintMine(); }
        wasPage = page;
        wasDrawer = drawer;
      };
      new MutationObserver(watch).observe(root, { attributes: true, attributeFilter: ['class', 'hidden'] });
      if (layout) new MutationObserver(watch).observe(layout, { attributes: true, attributeFilter: ['class'] });
      // Après les autres scripts de démarrage, qui peuvent encore régler les filtres.
      setTimeout(watch, 0);
      paintMine();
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
  // Plus de bouton « Modifier » : « ← Précédent » en bas ramène déjà aux réglages.
  recap.append(recapText);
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
