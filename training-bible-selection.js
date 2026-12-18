// La Bible ouverte depuis une séance (tiroir « Choisir dans la Bible de l'éduc ») :
// - assez d'exercices à choisir : ceux des sous-thèmes choisis d'abord, puis le reste du moment de jeu,
//   puis un moment voisin, jusqu'à une vingtaine au moins ;
// - un exercice ajouté disparaît de la liste ;
// - un bandeau léger en bas compte les exercices ajoutés et ramène à la séance (« Valider ma sélection »),
//   à la place du bouton « ← Ma séance » et du message bleu.
document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
  const root = document.getElementById('training-space');
  const drawer = document.getElementById('training-catalogue-drawer');
  const layout = root?.querySelector('.training-layout');
  const closeButton = document.getElementById('training-catalogue-close');
  if (!root || !drawer || !layout || typeof suppliedCatalogueExercises !== 'function' || typeof suppliedExerciseEngine === 'undefined') return;

  const MIN = 24;
  const NEAR = { win: ['loss', 'ball'], loss: ['win', 'off'], ball: ['win'], off: ['loss'], ludic: ['ball'] };
  // La Bible ouverte depuis le menu (« training-exercises-open ») n'est pas une sélection pour une séance : pas de bandeau.
  const drawerOpen = () => layout.classList.contains('catalogue-open') && !root.hidden && !root.classList.contains('training-exercises-open');
  let seanceMode = false; // vrai tant que l'éduc n'a pas changé lui-même de thème ou tapé une recherche
  let openedWith = 0;     // nombre d'exercices de la séance à l'ouverture de la Bible

  // Thèmes de la séance : ceux choisis à l'écran « On travaille quoi ? » (training-passe2.js), sinon ceux enregistrés.
  function seanceThemes() {
    const live = typeof window.trainingPickedThemes === 'function' ? window.trainingPickedThemes() : null;
    if (live && (live.axes.length || live.subs.length)) return live;
    const sub = currentTraining?.bmfObjective, axis = currentTraining?.bmfCategory;
    const subs = sub && bmfSubcategories[sub] ? [sub] : [];
    const axes = [...new Set([...(axis && bmfCategories[axis] ? [axis] : []), ...subs.map((k) => bmfSubcategories[k].axis)])];
    return { axes, subs };
  }
  const addedIds = () => new Set((currentTraining?.blocks || []).map((b) => b.custom?.importedExerciseId).filter(Boolean));

  function seanceList({ axes, subs }) {
    const added = addedIds(), seen = new Set();
    const buckets = [[], [], []];
    const near = [...new Set(axes.flatMap((a) => NEAR[a] || []))].filter((a) => !axes.includes(a));
    for (const base of suppliedExerciseEngine.exercises) {
      if (added.has(base.id)) continue;
      const views = suppliedExerciseEngine.viewsOf(base);
      const pick = (test) => views.find(test);
      let view = subs.length ? pick((v) => subs.some((k) => clubExerciseMatches(v, bmfSubcategories[k].axis, k))) : null;
      if (view) { buckets[0].push(view); continue; }
      view = pick((v) => axes.some((a) => clubExerciseMatches(v, a, '')));
      if (view) { buckets[1].push(view); continue; }
      view = pick((v) => near.some((a) => clubExerciseMatches(v, a, '')));
      if (view) buckets[2].push(view);
    }
    const out = [...buckets[0]];
    if (out.length < MIN) out.push(...buckets[1]);
    if (out.length < MIN) out.push(...buckets[2].slice(0, MIN - out.length));
    return out.filter((e) => !seen.has(e.id) && seen.add(e.id));
  }

  const original = suppliedCatalogueExercises;
  suppliedCatalogueExercises = function (filters = {}) {
    if (!drawerOpen()) return original.apply(this, arguments);
    const themes = seanceThemes();
    const custom = seanceMode && !filters.query && !filters.section && !filters.source && themes.axes.length;
    const list = custom ? seanceList(themes) : original.apply(this, arguments);
    const added = addedIds();
    return list.filter((e) => !added.has(e.id));
  };

  // Bandeau « Thème de la séance » : tous les sous-thèmes choisis.
  function paintThemeBar() {
    if (!drawerOpen() || !seanceMode) return;
    const { axes, subs } = seanceThemes();
    const strong = drawer.querySelector('.bible-theme-bar .bible-theme-text strong');
    if (!strong || !axes.length) return;
    const text = subs.length ? subs.map((k) => bmfSubcategories[k]?.label).filter(Boolean).join(' · ') : axes.map((a) => bmfCategories[a]?.label).join(' · ');
    const label = axes.map((a) => bmfCategories[a]?.label).join(' + ') + (subs.length ? ' · ' + text : '');
    if (strong.textContent !== label) strong.textContent = label;
  }

  // Le bandeau du bas.
  const bar = document.createElement('div');
  bar.className = 'bible-selection-bar';
  bar.setAttribute('role', 'status');
  const barText = document.createElement('span');
  barText.className = 'bible-selection-text';
  const barButton = document.createElement('button');
  barButton.type = 'button';
  barButton.className = 'bible-selection-done';
  barButton.onclick = () => closeButton?.click();
  bar.append(barText, barButton);
  drawer.append(bar);
  function paintBar(note = '') {
    const n = Math.max(0, (currentTraining?.blocks?.length || 0) - openedWith);
    barText.title = note;
    barText.textContent = n ? '✓ ' + n + (n > 1 ? ' exercices ajoutés' : ' exercice ajouté') + (note ? ' · ' + note : '') : 'Touchez « + Ajouter à ma séance » sur les exercices qui vous plaisent.';
    barButton.textContent = n ? 'Valider ma sélection →' : '← Retour à ma séance';
    bar.classList.toggle('has-items', n > 0);
  }

  // Après un ajout : le message bleu est remplacé par le bandeau, et la fiche quitte la liste.
  let adding = false, before = 0;
  const isAdd = (target) => target.closest?.('button') && /Ajouter à ma séance/.test(target.closest('button').textContent);
  drawer.addEventListener('click', (event) => {
    if (!isAdd(event.target)) return;
    adding = true; before = currentTraining.blocks.length;
  }, true);
  drawer.addEventListener('click', (event) => {
    if (!isAdd(event.target)) return;
    adding = false;
    if (currentTraining.blocks.length > before) {
      // La carte peut avoir été redessinée entre-temps : on retire toutes celles qui portent ce titre.
      const card = event.target.closest('.bible-card, .bible-mine-card, [data-exercise]');
      const title = card?.querySelector('h3')?.textContent.trim();
      card?.classList.add('bible-card-added');
      if (title) for (const other of drawer.querySelectorAll('.bible-card, .bible-mine-card')) if (other.querySelector('h3')?.textContent.trim() === title) other.classList.add('bible-card-added');
      paintBar(pendingNote); pendingNote = '';
    }
  });
  let pendingNote = '';
  if (typeof notify === 'function') {
    const realNotify = notify;
    notify = function (message) {
      if (adding && drawerOpen() && /ajouté/.test(String(message))) {
        const warn = String(message).split('À ajuster :')[1];
        pendingNote = warn ? 'à ajuster : ' + warn.trim() : '';
        return;
      }
      return realNotify.apply(this, arguments);
    };
  }

  // Les exercices perso déjà dans la séance (affichés par training-passe1.js) restent cachés.
  function hideAddedMine() {
    if (!drawerOpen()) return;
    const titles = new Set((currentTraining?.blocks || []).filter((b) => !b.custom?.importedExerciseId).map((b) => String(b.custom?.title || '').trim()).filter(Boolean));
    for (const card of drawer.querySelectorAll('.bible-mine-card')) {
      const title = card.querySelector('h3')?.textContent.trim();
      card.classList.toggle('bible-card-added', !!title && titles.has(title));
    }
  }

  // Ouverture / fermeture du tiroir.
  let wasOpen = false;
  function watch() {
    const open = drawerOpen();
    if (open && !wasOpen) {
      seanceMode = true;
      openedWith = currentTraining?.blocks?.length || 0;
      paintBar();
      // La Bible règle son thème juste après l'ouverture : on recalcule la liste derrière elle.
      setTimeout(() => { if (drawerOpen() && typeof renderBibleCatalogue === 'function') renderBibleCatalogue(); }, 300);
    }
    root.classList.toggle('bible-selecting', open);
    wasOpen = open;
  }
  new MutationObserver(watch).observe(layout, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(watch).observe(root, { attributes: true, attributeFilter: ['hidden', 'class'] });
  watch();

  // Si l'éduc change lui-même de thème ou cherche un mot, la Bible reprend son filtre habituel.
  drawer.addEventListener('click', (event) => {
    if (event.isTrusted && event.target.closest?.('.bible-tile, .bible-sub, .exercise-reference-intentions button, #bible-reset')) seanceMode = false;
  }, true);
  document.getElementById('training-search')?.addEventListener('input', (event) => { if (event.isTrusted) seanceMode = false; });

  const catalogue = document.getElementById('training-catalogue');
  if (catalogue) new MutationObserver(() => requestAnimationFrame(() => { paintThemeBar(); hideAddedMine(); })).observe(catalogue.parentElement || catalogue, { childList: true, subtree: true });
  if (typeof renderBibleCatalogue === 'function') {
    const render = renderBibleCatalogue;
    renderBibleCatalogue = function () {
      const out = render.apply(this, arguments);
      requestAnimationFrame(paintThemeBar);
      setTimeout(paintThemeBar, 120);
      return out;
    };
  }
}, 0));
