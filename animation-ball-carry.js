// Ballon aimanté (retour du coach Julien, idée d'Hugo), dans « Ma séquence » de l'onglet Animations :
// - un ballon posé contre un joueur s'y colle : tracer le déplacement de ce joueur emmène le ballon (conduite) ;
// - on le détache en le tirant lui-même (passe) ; une passe lâchée sur un joueur arrive dans ses pieds ;
// - après une passe, le ballon s'affiche dans les pieds du receveur (après une conduite, au bout de la course) :
//   tirer ce joueur (sa course, avec le ballon) ou tirer le ballon (passe suivante) se range tout seul dans le
//   mouvement d'après. Pas de rond en plus ;
// - un simple toucher sur un pion ne trace rien (avant, il laissait une petite flèche) ;
// - au placement, un ballon lâché contre un joueur se range dans ses pieds ;
// - pendant une conduite, le porteur est redessiné en transparence à son arrivée, ballon aux pieds ;
// - la conduite se dessine en trait ondulé (animation-trails.js).
// Le format des animations ne change pas : la conduite est la passe du ballon de l'étape, avec en plus
// carry: <id du porteur>. Une ancienne version la lit comme une passe qui part en même temps que le joueur.
(() => {
  if (typeof customSetAction !== 'function' || typeof customRestoreSnapshot !== 'function' || typeof renderSimpleArrows !== 'function' || typeof simpleTokens === 'undefined') return;
  const RADIUS = 6.2, AHEAD = 4.2, K = .81; // distances en % de la hauteur du terrain (largeur ≈ 0,81 × hauteur)
  const dist = (a, b) => Math.hypot((a.x - b.x) * K, a.y - b.y);
  const clampX = (v) => Math.max(3, Math.min(97, v)), clampY = (v) => Math.max(2, Math.min(98, v));
  const custom = () => simpleState?.scenario === 'custom' && Array.isArray(simpleState.customSteps) && !!simpleState.customBase;
  const playing = () => typeof animationRun !== 'undefined' && animationRun?.playing === true;

  // Porteur au début de l'étape : le joueur affiché le plus proche du ballon, s'il le touche.
  function carrierAt(step) {
    const snap = customRestoreSnapshot(structuredClone(simpleState), step);
    let best = null, d = RADIUS;
    for (const t of snap.tokens) {
      if (snap.showOpponents === false && t.side === 'away') continue;
      const k = dist(t, snap.ball); if (k < d) { d = k; best = t; }
    }
    return best ? { token: best, ball: snap.ball } : null;
  }
  // Le ballon peut-il suivre ce joueur à cette étape ? (pas si une passe est déjà tracée depuis le ballon)
  function carrierFor(id) {
    if (!custom() || id === 'ball') return null;
    const ball = simpleState.customSteps[simpleState.step]?.find((a) => a.id === 'ball');
    if (ball && ball.carry !== id) return null;
    const at = carrierAt(simpleState.step);
    return at && at.token.id === id ? at : null;
  }
  // Où arrive le ballon quand le porteur arrive en (x, y) : devant lui, dans le sens de sa course (conduite).
  function ballEnd(at, x, y) {
    let ox = at.ball.x - at.token.x, oy = at.ball.y - at.token.y;
    const dx = (x - at.token.x) * K, dy = y - at.token.y, n = Math.hypot(dx, dy);
    if (n > 1.5) { ox = (dx / n) * AHEAD / K; oy = (dy / n) * AHEAD; }
    return { x: clampX(x + ox), y: clampY(y + oy) };
  }
  // Trajet du ballon dans l'étape (passe ou conduite) et joueur qui l'a au bout (au contact à la fin de l'étape).
  const ballMoveOf = (step) => simpleState.customSteps?.[step]?.find((a) => a.id === 'ball') || null;
  const receiverOf = (step) => (ballMoveOf(step) ? carrierAt(step + 1)?.token.id || null : null);

  // Passe lâchée sur un joueur (là où il sera à la fin de l'étape) : le ballon s'arrête dans ses pieds.
  function receive() {
    const step = simpleState.step, actions = simpleState.customSteps[step], pass = actions.find((a) => a.id === 'ball');
    if (!pass || pass.carry) return;
    const start = customRestoreSnapshot(structuredClone(simpleState), step).ball;
    // Ballon reposé là où il était : pas de passe ; s'il est contre un joueur qui bouge, il le suit de nouveau.
    if (dist(pass, start) < 2.5) {
      actions.splice(actions.indexOf(pass), 1);
      const at = carrierAt(step), move = at && actions.find((a) => a.id === at.token.id);
      if (move) actions.push({ id: 'ball', ...ballEnd(at, move.x, move.y), type: 'pass', carry: move.id });
      return;
    }
    const after = customRestoreSnapshot(structuredClone(simpleState), step + 1);
    let best = null, d = RADIUS * .8;
    for (const t of after.tokens) {
      if (after.showOpponents === false && t.side === 'away') continue;
      const k = dist(t, pass); if (k < d) { d = k; best = t; }
    }
    if (!best) return;
    const dx = (start.x - best.x) * K, dy = start.y - best.y, n = Math.hypot(dx, dy);
    if (n < AHEAD * 1.5) return; // passe très courte : on laisse le ballon où il a été lâché
    pass.x = clampX(best.x + (dx / n) * AHEAD / K); pass.y = clampY(best.y + (dy / n) * AHEAD);
  }

  const setAction = customSetAction;
  let tapping = false; // simple toucher : rien n'est tracé
  customSetAction = function (id, x, y) {
    if (tapping) return;
    const at = carrierFor(id);
    setAction.call(this, id, x, y);
    if (id === 'ball' && custom()) receive();
    if (!at) return; // tracer depuis le ballon remplace sa conduite par une passe : il se détache
    const actions = simpleState.customSteps[simpleState.step], move = actions.find((a) => a.id === id);
    if (!move) return;
    const carry = { id: 'ball', ...ballEnd(at, move.x, move.y), type: 'pass', carry: id };
    const index = actions.findIndex((a) => a.id === 'ball');
    if (index < 0) actions.push(carry); else actions[index] = carry;
  };

  // Changer de mouvement au début d'un geste ne compte pas comme une action à annuler : « Annuler » défait le geste entier.
  // Le texte au-dessus du terrain change de hauteur d'un mouvement à l'autre : pendant le geste, on la fige pour
  // que le terrain ne saute pas sous le doigt (au téléphone, il remontait de 20 px et la passe tombait à côté).
  let held = null, down = false;
  window.addEventListener('pointerdown', () => { down = true; }, true);
  const hold = () => { const hint = document.querySelector('.animation-steps-hint'); if (down && hint && !held) { held = hint; hint.style.minHeight = hint.getBoundingClientRect().height + 'px'; } };
  const release = () => { if (held) { held.style.minHeight = ''; held = null; } };
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { down = false; setTimeout(release, 0); });
  const quietly = (fn) => { hold(); const was = typeof terrainHistoryApplying !== 'undefined' && terrainHistoryApplying; try { if (typeof terrainHistoryApplying !== 'undefined') terrainHistoryApplying = true; fn(); } finally { if (typeof terrainHistoryApplying !== 'undefined') terrainHistoryApplying = was; } };
  // Après une passe : tirer le receveur ou le ballon continue l'action au mouvement suivant (créé au besoin).
  let press = null;
  window.addEventListener('pointerdown', (event) => {
    press = null;
    // Tirer le double transparent : on passe au mouvement suivant et on tire le vrai joueur, arrivé là.
    const copy = event.button === 0 && custom() && !playing() && event.target.closest?.('#simple-pitch .cruza-carry-ghost');
    if (copy) {
      event.preventDefault(); event.stopImmediatePropagation();
      const step = simpleState.step, next = simpleState.customSteps[step + 1], id = copy.dataset.for;
      const created = !next || next.some((a) => a.id === id);
      if (created) {
        if (simpleState.customSteps.length >= 12) { notify('12 mouvements maximum par animation.'); return; }
        simpleState.customSteps.splice(step + 1, 0, []);
      }
      quietly(() => customSelectStep(step + 1));
      const real = simpleTokens.querySelector('.simple-token[data-id="' + CSS.escape(id) + '"]');
      real?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, composed: true, pointerId: event.pointerId, pointerType: event.pointerType, isPrimary: event.isPrimary, button: 0, buttons: 1, clientX: event.clientX, clientY: event.clientY }));
      // Simple toucher sur le double : on revient où l'on était, sans mouvement vide.
      if (press) press.follow = { from: step, step: step + 1, created };
      return;
    }
    if (event.button !== 0 || !custom() || playing() || typeof customTool === 'undefined' || customTool !== 'arrow') return;
    const button = event.target.closest?.('#simple-pitch .simple-token'); if (!button) return;
    press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, follow: null };
    const step = simpleState.step, id = button.dataset.id, actions = simpleState.customSteps[step];
    if (!ballMoveOf(step) || !(id === 'ball' || (id === receiverOf(step) && !actions.some((a) => a.id === id)))) return;
    const next = simpleState.customSteps[step + 1];
    // Revenu sur un mouvement déjà suivi d'une passe : tirer le ballon corrige la passe de ce mouvement.
    if (id === 'ball' && next?.some((a) => a.id === 'ball')) return;
    const reuse = !!next && !next.some((a) => a.id === id);
    if (!reuse) {
      if (simpleState.customSteps.length >= 12) { event.preventDefault(); event.stopImmediatePropagation(); press = null; notify('12 mouvements maximum par animation.'); return; }
      simpleState.customSteps.splice(step + 1, 0, []);
    }
    press.follow = { from: step, step: step + 1, created: !reuse };
    quietly(() => customSelectStep(step + 1));
  }, true);
  for (const type of ['pointerup', 'pointercancel'])
    window.addEventListener(type, (event) => {
      if (!press || press.pointer !== event.pointerId) return;
      const { follow, x, y } = press; press = null;
      tapping = type === 'pointercancel' || Math.hypot(event.clientX - x, event.clientY - y) < 8;
      // (le tableau pose l'action pendant ce même événement ; on regarde juste après)
      setTimeout(() => {
        const tap = tapping; tapping = false;
        if (!follow || !tap) return;
        if (follow.created && !simpleState.customSteps[follow.step]?.length) simpleState.customSteps.splice(follow.step, 1);
        quietly(() => customSelectStep(follow.from));
      }, 0);
    }, true);

  // Pendant le tracé, le ballon suit déjà le doigt : on voit qu'il est collé.
  let live = null;
  const ballButton = () => simpleTokens.querySelector('.simple-token[data-id="ball"]');
  window.addEventListener('pointermove', (event) => {
    const drag = typeof customArrowDrag !== 'undefined' ? customArrowDrag : null;
    if (!drag || drag.pointer !== event.pointerId || drag.id === 'ball') { live = null; return; }
    if (!live || live.pointer !== event.pointerId) live = { pointer: event.pointerId, at: carrierFor(drag.id) };
    const button = ballButton(); if (!live.at || !button) return;
    const [x, y] = simplePoint(event), end = ballEnd(live.at, clampX(x), clampY(y));
    button.style.left = end.x + '%'; button.style.top = end.y + '%'; button.classList.add('is-carried');
  }, true);
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (event) => { if (live?.pointer === event.pointerId) { live = null; setTimeout(paintBall, 0); } }, true);

  // Placement : un ballon lâché contre un joueur se range dans ses pieds (là où il le garde pour la suite).
  let placing = false;
  window.addEventListener('pointerdown', (event) => {
    placing = custom() && !playing() && typeof customTool !== 'undefined' && customTool === 'move' && event.button === 0 && event.target.closest?.('#simple-pitch .simple-token')?.dataset.id === 'ball';
  }, true);
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, () => { if (placing) { placing = false; setTimeout(snapBall, 0); } }, true);
  function snapBall() {
    if (!custom() || customTool !== 'move') return;
    const b = simpleState.ball; let best = null, d = RADIUS;
    for (const t of simpleState.tokens) { if (simpleState.showOpponents === false && t.side === 'away') continue; const k = dist(t, b); if (k < d) { d = k; best = t; } }
    if (!best) return;
    let dx = (b.x - best.x) * K, dy = b.y - best.y, n = Math.hypot(dx, dy);
    if (n < .5) { dx = 0; dy = 1; n = 1; }
    b.x = clampX(best.x + (dx / n) * AHEAD / K); b.y = clampY(best.y + (dy / n) * AHEAD);
    simpleState.customBase.ball = { ...simpleState.customBase.ball, x: b.x, y: b.y };
    renderSimple(); saveSimple();
  }

  // Le joueur qui a le ballon à la fin du mouvement (conduite, ou course vers une passe) est redessiné en
  // transparence à son arrivée, ballon aux pieds. Le tirer continue l'action au mouvement suivant.
  let ghost = null;
  function paintGhost(editing) {
    const step = simpleState.step, holder = editing ? receiverOf(step) : null;
    const run = holder ? simpleState.customSteps[step].find((a) => a.id === holder && a.type !== 'pass') : null;
    const source = run && simpleTokens.querySelector('.simple-token[data-id="' + CSS.escape(run.id) + '"]');
    if (!source || live) { ghost?.remove(); return; }
    ghost ??= el('span', '');
    ghost.dataset.for = run.id;
    ghost.title = 'Arrivée avec le ballon : glissez pour continuer (mouvement suivant)';
    ghost.className = source.className.replace(/\bselected\b/g, '') + ' cruza-carry-ghost';
    ghost.textContent = source.textContent; ghost.style.left = run.x + '%'; ghost.style.top = run.y + '%';
    if (ghost.parentElement !== simpleTokens || ghost.nextElementSibling !== ballButton()) simpleTokens.insertBefore(ghost, ballButton());
  }

  // Ballon collé (repère jaune). En traçant, après une passe ou une conduite, il s'affiche au bout du trajet.
  function paintBall() {
    const button = ballButton(); if (!button || !simpleState) return;
    const editing = custom() && !playing() && typeof customTool !== 'undefined' && customTool === 'arrow';
    const placingView = custom() && !playing() && typeof customTool !== 'undefined' && customTool === 'move';
    paintGhost(editing);
    const moved = editing ? ballMoveOf(simpleState.step) : null, spot = moved || simpleState.ball;
    if (!live) { button.style.left = spot.x + '%'; button.style.top = spot.y + '%'; }
    const stuck = (editing && (moved ? !!receiverOf(simpleState.step) : !!carrierAt(simpleState.step))) || (placingView && !!carrierAt(simpleState.step));
    button.classList.toggle('is-carried', !!live || stuck);
    button.title = stuck ? 'Ballon collé au joueur : déplacez le joueur pour une conduite, tirez le ballon pour une passe' : '';
  }
  const render = renderSimpleArrows;
  renderSimpleArrows = function () { render.apply(this, arguments); if (!playing()) paintBall(); else ghost?.remove(); };
  // Passer de « placement » à « flèches » change le repère sans redessiner les trajets.
  if (typeof renderCustomTools === 'function') {
    const tools = renderCustomTools;
    renderCustomTools = function () { tools.apply(this, arguments); if (!playing()) paintBall(); };
  }
  window.cruzaBallCarrier = () => (custom() ? carrierAt(simpleState.step)?.token.id || null : null);
  renderSimpleArrows();
})();
