// Ballon aimanté (retour du coach Julien, idée d'Hugo), dans « Ma séquence » de l'onglet Animations :
// - un ballon posé contre un joueur s'y colle : tracer le déplacement de ce joueur emmène le ballon (conduite) ;
// - on le détache en le tirant lui-même (passe), comme avant ; le rond « passe suivante » enchaîne toujours ;
// - une passe lâchée sur un joueur arrive dans ses pieds (côté passeur) : joueur et ballon restent attrapables ;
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
  // Où arrive le ballon quand le porteur arrive en (x, y) : même écart qu'au départ, ou devant lui s'il était dessous.
  function ballEnd(at, x, y) {
    let ox = at.ball.x - at.token.x, oy = at.ball.y - at.token.y;
    if (Math.hypot(ox * K, oy) < AHEAD * .6) {
      const dx = (x - at.token.x) * K, dy = y - at.token.y, n = Math.hypot(dx, dy);
      if (n > .5) { ox = (dx / n) * AHEAD / K; oy = (dy / n) * AHEAD; }
    }
    return { x: clampX(x + ox), y: clampY(y + oy) };
  }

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
  customSetAction = function (id, x, y) {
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

  // Ballon collé (repère jaune) quand on trace les déplacements ; il reprend sa place après un tracé.
  function paintBall() {
    const button = ballButton(); if (!button || !simpleState) return;
    if (!live) { button.style.left = simpleState.ball.x + '%'; button.style.top = simpleState.ball.y + '%'; }
    const stuck = custom() && !playing() && typeof customTool !== 'undefined' && customTool === 'arrow' && !!carrierAt(simpleState.step);
    const free = !simpleState.customSteps?.[simpleState.step]?.some((a) => a.id === 'ball' && !a.carry);
    button.classList.toggle('is-carried', !!live || (stuck && free));
    button.title = stuck && free ? 'Ballon collé au joueur : déplacez le joueur pour une conduite, tirez le ballon pour une passe' : '';
  }
  const render = renderSimpleArrows;
  renderSimpleArrows = function () { render.apply(this, arguments); if (!playing()) paintBall(); };
  // Passer de « placement » à « flèches » change le repère sans redessiner les trajets.
  if (typeof renderCustomTools === 'function') {
    const tools = renderCustomTools;
    renderCustomTools = function () { tools.apply(this, arguments); if (!playing()) paintBall(); };
  }
  window.cruzaBallCarrier = () => (custom() ? carrierAt(simpleState.step)?.token.id || null : null);
  renderSimpleArrows();
})();
