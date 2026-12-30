// Coach dans les animations (« Ma séquence »), comme dans « Créer mon exercice » (demande d'Hugo) :
// un bouton « Coach » dans « Affichage » le pose au bord du terrain ; il se déplace comme un joueur.
// Format : un pion bleu ordinaire (side 'own', label 'C') avec role: 'coach'. Une ancienne version le montre
// comme un joueur bleu « C » : rien ne casse. Il n'est pas compté dans les joueurs bleus.
(() => {
  if (typeof renderSimple !== 'function' || typeof simpleState === 'undefined') return;
  const ID = 'coach';
  const isCoach = (t) => t?.role === 'coach';
  const custom = () => simpleState?.scenario === 'custom';

  const button = el('button', 'export sq-coach-toggle', '');
  button.type = 'button';
  function paintButton() {
    const has = simpleState.tokens.some(isCoach);
    button.textContent = has ? 'Retirer le coach' : '+ Coach au bord du terrain';
    button.setAttribute('aria-pressed', String(has));
    button.hidden = !custom();
  }
  button.onclick = () => {
    if (!custom()) return;
    if (typeof customTool !== 'undefined' && customTool !== 'move' && !simpleState.tokens.some(isCoach)) {
      notify('Le coach se place à l’étape « Placement ».'); return;
    }
    const base = simpleState.customBase;
    if (simpleState.tokens.some(isCoach)) {
      simpleState.tokens = simpleState.tokens.filter((t) => !isCoach(t));
      if (base) base.tokens = base.tokens.filter((t) => !isCoach(t));
      simpleState.customSteps = (simpleState.customSteps || []).map((step) => step.filter((a) => a.id !== ID));
    } else {
      if (simpleState.tokens.length >= 40) return notify('40 pions maximum.');
      const coach = { id: ID, label: 'C', side: 'own', role: 'coach', x: 50, y: 96 };
      simpleState.tokens.push(coach);
      if (base) base.tokens.push(structuredClone(coach));
    }
    renderSimple(); saveSimple(); paintButton();
  };

  function paintTokens() {
    for (const b of simpleTokens.querySelectorAll('.simple-token')) {
      const coach = b.dataset.id === ID && simpleState.tokens.some((t) => t.id === ID && isCoach(t));
      b.classList.toggle('coach', coach);
      if (coach) b.setAttribute('aria-label', 'Coach');
    }
    const count = $('simple-team-count');
    if (count && simpleState.tokens.some(isCoach)) count.textContent = count.textContent.replace(/^(\d+) bleus/, (_, n) => (Number(n) - 1) + ' bleus + coach');
  }
  const render = renderSimple;
  renderSimple = function () { const out = render.apply(this, arguments); paintTokens(); paintButton(); return out; };

  // Le bouton va dans « Affichage du terrain », sous l'interrupteur des adversaires.
  function place() {
    const tray = document.querySelector('.sq-tray-display'), opponents = $('simple-opponents');
    if (!tray || button.isConnected) return !!button.isConnected;
    (opponents?.parentElement === tray ? opponents : tray.lastElementChild)?.after(button);
    paintButton(); return true;
  }
  if (!place()) new MutationObserver((_, watch) => { if (place()) watch.disconnect(); }).observe(document.body, { childList: true, subtree: true });
  paintTokens();
})();
