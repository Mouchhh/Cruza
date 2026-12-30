// Animations (séquences du coach) :
// - les trajets se voient en jaune vif liseré de bleu nuit, sans noir : joueurs en trait plein, ballon en pointillé ;
//   les mouvements précédents restent affichés en léger, pour suivre toute l'action ;
// - l'enchaînement des passes se fait en tirant le ballon lui-même (animation-ball-carry.js), sans rond ajouté ;
// - la conduite de balle (ballon aimanté, voir animation-ball-carry.js) se dessine en trait ondulé, sans pointillé du ballon.
(() => {
  if (typeof renderSimpleArrows !== 'function' || typeof simpleSvg === 'undefined' || typeof simpleLines === 'undefined') return;
  const NS = simpleSvg.namespaceURI;
  const BLUE = '#ffd23f', DEEP = '#0f2f6b'; // trajets en jaune vif (bien distinct de l'équipe bleue), liseré bleu nuit Cruza

  // Pointe de flèche bleue (l'ancienne, blanche, reste pour les autres tableaux).
  const defs = simpleSvg.querySelector('defs') || simpleSvg.insertBefore(document.createElementNS(NS, 'defs'), simpleSvg.firstChild);
  const marker = document.createElementNS(NS, 'marker');
  for (const [k, v] of Object.entries({ id: 'cruza-trail-head', markerWidth: 4, markerHeight: 4, refX: 3, refY: 2, orient: 'auto' })) marker.setAttribute(k, v);
  const tip = document.createElementNS(NS, 'path');
  for (const [k, v] of Object.entries({ d: 'M0 0L4 2L0 4', fill: 'none', stroke: BLUE, 'stroke-width': '.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) tip.setAttribute(k, v);
  marker.append(tip); defs.append(marker);

  // Trait ondulé de la conduite (mesuré dans les proportions du terrain, pour des vagues régulières).
  function wave(x1, y1, x2, y2) {
    const k = .81, ax = x1 * k, bx = x2 * k, len = Math.hypot(bx - ax, y2 - y1);
    if (len < 1.5) return 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2;
    const ux = (bx - ax) / len, uy = (y2 - y1) / len, end = Math.max(0, len - 1.6), pts = [];
    for (let d = 0; d <= end; d += .35) {
      const off = Math.sin((d / 2.4) * Math.PI * 2) * .75 * Math.min(1, d / 1.2, (end - d) / 1.2 + .001);
      pts.push([(ax + ux * d - uy * off) / k, y1 + uy * d + ux * off]);
    }
    pts.push([x2, y2]);
    return 'M' + pts.map(([x, y]) => x.toFixed(2) + ' ' + y.toFixed(2)).join('L');
  }
  function trail(x1, y1, x2, y2, pass, faded, carry = false) {
    const g = document.createElementNS(NS, 'g');
    g.setAttribute('class', 'cruza-trail' + (pass ? ' is-pass' : '') + (carry ? ' is-carry' : '') + (faded ? ' is-past' : ''));
    if (faded) g.setAttribute('opacity', '.55');
    for (const [stroke, width, opacity, head] of [[DEEP, '1.5', '.55', false], [BLUE, '.85', '1', true]]) {
      const line = document.createElementNS(NS, carry ? 'path' : 'line');
      const shape = carry ? { d: wave(x1, y1, x2, y2), fill: 'none', 'stroke-linejoin': 'round' } : { x1, y1, x2, y2 };
      for (const [k, v] of Object.entries({ ...shape, stroke, 'stroke-width': width, 'stroke-opacity': opacity, 'stroke-linecap': 'round' })) line.setAttribute(k, v);
      if (pass) line.setAttribute('stroke-dasharray', '1.6 1.1');
      if (head && !faded) line.setAttribute('marker-end', 'url(#cruza-trail-head)');
      g.append(line);
    }
    simpleLines.append(g);
  }
  const hiddenOpponents = (snapshot) => (snapshot.showOpponents === false ? new Set(snapshot.tokens.filter((t) => t.side === 'away').map((t) => t.id)) : new Set());
  const custom = () => simpleState?.scenario === 'custom' && Array.isArray(simpleState.customSteps) && simpleState.customBase;
  const playing = () => typeof animationRun !== 'undefined' && animationRun?.playing === true;
  // Conduite : la passe du ballon porte « carry » (son porteur) et le porteur bouge dans la même étape.
  const carrierOf = (actions) => { const b = actions.find((a) => a.id === 'ball' && a.carry); return b && actions.some((a) => a.id === b.carry) ? b.carry : null; };
  renderSimpleArrows = function () {
    simpleLines.replaceChildren();
    if (custom()) {
      // Mouvements déjà joués : leur trajet reste visible, en léger.
      for (let i = 0; i < simpleState.step; i++) {
        const snapshot = customRestoreSnapshot(structuredClone(simpleState), i), hide = hiddenOpponents(snapshot);
        const carrier = carrierOf(snapshot.customSteps[i]);
        for (const a of snapshot.customSteps[i]) {
          if (hide.has(a.id) || (a.id === 'ball' && carrier && !hide.has(carrier))) continue;
          const p = a.id === 'ball' ? snapshot.ball : snapshot.tokens.find((t) => t.id === a.id);
          if (p && Math.hypot(p.x - a.x, p.y - a.y) > .5) trail(p.x, p.y, a.x, a.y, a.type === 'pass', true, a.id === carrier);
        }
      }
    }
    const visible = simpleVisibleActions(simpleState), carrier = custom() ? carrierOf(visible) : null;
    visible.forEach(({ id, x, y, type }) => {
      if (id === 'ball' && carrier) return;
      const p = id === 'ball' ? simpleState.ball : simpleState.tokens.find((t) => t.id === id);
      if (p) trail(p.x, p.y, x, y, type === 'pass', false, id === carrier);
    });
  };

  renderSimpleArrows();
})();
