// Ballon aimanté dans « Créer mon exercice » (repris des animations, demande d'Hugo) :
// - un ballon posé contre un joueur le suit quand on fait glisser ce joueur (conduite), sur l'image en cours ;
// - on le détache en faisant glisser le ballon lui-même (passe) ;
// - la lecture enchaîne les images : le ballon part avec le joueur.
// Le format du schéma ne change pas : seules les positions de l'image en cours bougent.
(() => {
  const PLAYERS = new Set(['blue', 'red', 'keeper']);
  const TOUCH = 9; // contact joueur-ballon, dans l'unité du test de clic de l'éditeur (largeur × 1,6)
  let carry = null;

  function point(canvas, event) {
    const r = canvas.getBoundingClientRect(), u = (event.clientX - r.left) / r.width * 100, v = (event.clientY - r.top) / r.height * 100;
    const view = exerciseDraft.view || 'full';
    if (canvas.dataset.portrait !== 'true' && view !== 'full') return { x: (view === 'half' ? 50 : 73) + u * (view === 'half' ? .5 : .27), y: v };
    return canvas.dataset.portrait === 'true' ? { x: 100 - v, y: u } : { x: u, y: v };
  }
  const gap = (a, b) => Math.hypot((a.x - b.x) * 1.6, a.y - b.y);

  document.addEventListener('pointerdown', (event) => {
    carry = null;
    const canvas = event.target;
    if (event.button !== 0 || canvas?.id !== 'exercise-board-canvas' || typeof exerciseDraft === 'undefined' || !exerciseDraft) return;
    // Un outil de pose ou de tracé est en main : ce n'est pas un déplacement.
    const tool = document.querySelector('#custom-training-form .creator-tool[aria-pressed="true"]');
    if (tool && tool.dataset.tool !== 'select') return;
    const objects = exerciseDraft.frames?.[exerciseFrame]?.objects || [], p = point(canvas, event);
    // Le ballon dans les pieds recouvre le bord du joueur : c'est le plus proche du doigt qu'on prend.
    const near = objects.filter((o) => gap(o, p) < 7 * (o.scale || 1)).sort((a, b) => gap(a, p) - gap(b, p));
    const hit = near[0];
    if (!hit || !PLAYERS.has(hit.type)) return;
    let ball = null, best = TOUCH * (hit.scale || 1);
    for (const o of objects) if (o.type === 'ball') { const d = gap(o, hit); if (d < best) { best = d; ball = o; } }
    // L'éditeur prend l'élément du dessus : le joueur passe devant le temps du geste, puis reprend sa place.
    const index = objects.indexOf(hit), top = [...objects].reverse().find((o) => gap(o, p) < 7 * (o.scale || 1));
    if (top !== hit) { objects.splice(index, 1); objects.push(hit); }
    carry = { player: hit.id, ball: ball?.id, dx: ball ? ball.x - hit.x : 0, dy: ball ? ball.y - hit.y : 0, frame: exerciseFrame, index: top !== hit ? index : -1 };
  }, true);
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => {
    if (!carry) return;
    follow();
    const objects = exerciseDraft?.frames?.[carry.frame]?.objects, at = objects?.findIndex((o) => o.id === carry.player);
    if (carry.index >= 0 && at >= 0) { const [player] = objects.splice(at, 1); objects.splice(Math.min(carry.index, objects.length), 0, player); }
    carry = null;
  }, true);

  function follow() {
    if (!carry?.ball || typeof exerciseDraft === 'undefined' || !exerciseDraft || exerciseFrame !== carry.frame) return;
    const objects = exerciseDraft.frames[carry.frame]?.objects || [];
    const player = objects.find((o) => o.id === carry.player), ball = objects.find((o) => o.id === carry.ball);
    if (!player || !ball) return;
    ball.x = Math.max(0, Math.min(100, player.x + carry.dx)); ball.y = Math.max(0, Math.min(100, player.y + carry.dy));
  }

  // Chaque déplacement redessine le schéma : on remet le ballon dans les pieds juste avant.
  function wrap() {
    if (typeof exerciseEditorRefresh !== 'function' || exerciseEditorRefresh.cruzaBallCarry) return;
    const refresh = exerciseEditorRefresh;
    exerciseEditorRefresh = function () { follow(); return refresh.apply(this, arguments); };
    exerciseEditorRefresh.cruzaBallCarry = true;
  }
  wrap();
  // L'éditeur se réenveloppe à l'ouverture de « Créer mon exercice » : on repasse par-dessus.
  document.addEventListener('pointerdown', wrap, true);
})();
