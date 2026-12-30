// Votre effectif : carte joueur compacte et basse (photo, nom, groupes, minutes, buts, cartons, Modifier).
// Rien n'est supprimé : poste, présences, passes, « Bilan Mensuel (PDF) » et « Appréciations » sont dans la fiche
// du joueur, qui s'ouvre au clic sur la carte (bilan de saison).
(() => {
  if (typeof squadList === 'undefined') return;
  const value = (card, stat) => card.querySelector('.player-stat-badges [data-stat="' + stat + '"] strong')?.textContent.trim() || '—';
  function stat(cls, number, label, title) {
    const item = el('span', 'squad-card-stat ' + cls);
    item.title = title + ' : ' + number;
    item.setAttribute('aria-label', title + ' : ' + number);
    if (cls === 'is-yellow' || cls === 'is-red') item.append(el('i', 'squad-card-flag'));
    item.append(el('strong', '', number));
    if (label) item.append(el('span', '', label));
    return item;
  }
  function paint() {
    for (const card of squadList.querySelectorAll('.squad-card[data-player-id]')) {
      card.classList.add('squad-card-compact');
      const player = typeof squadPlayers === 'function' ? squadPlayers().find((p) => p.id === card.dataset.playerId) : null;
      card.title = 'Ouvrir la fiche de ' + (player?.name || 'ce joueur');
      if (!card.querySelector('.player-stat-badges')) continue;
      // Un gardien : ses buts encaissés à la place des buts marqués.
      const keeper = !!card.querySelector('.player-stat-badges [data-stat="conceded"]');
      const numbers = [value(card, 'minutes'), keeper ? value(card, 'conceded') : value(card, 'goals'), value(card, 'yellowCards'), value(card, 'redCards')];
      const sig = keeper + '|' + numbers.join('|');
      let strip = card.querySelector(':scope > .squad-card-stats');
      if (strip?.dataset.sig === sig) continue;
      const next = el('div', 'squad-card-stats');
      next.dataset.sig = sig;
      next.append(
        stat('is-minutes', numbers[0], 'min', 'Minutes jouées'),
        stat('is-goals', numbers[1], keeper ? 'encaissés' : 'buts', keeper ? 'Buts encaissés' : 'Buts'),
        stat('is-yellow', numbers[2], '', 'Cartons jaunes'),
        stat('is-red', numbers[3], '', 'Cartons rouges'),
      );
      const actions = card.querySelector(':scope > .squad-row-actions');
      if (strip) strip.replaceWith(next); else if (actions) actions.before(next); else card.append(next);
    }
  }
  let frame = 0;
  new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); })
    .observe(squadList, { childList: true, subtree: true });

  // Fiche du joueur : « Bilan Mensuel (PDF) » et « Appréciations » (le mois se choisit au clic).
  if (typeof playerStatsPaintDetail === 'function') {
    const paintDetail = playerStatsPaintDetail;
    playerStatsPaintDetail = function (...args) {
      const result = paintDetail.apply(this, args);
      const current = typeof playerStatsDetail !== 'undefined' ? playerStatsDetail : null;
      const dialog = current?.dialog;
      const player = current && squadPlayers().find((p) => p.id === current.id);
      if (!dialog || !player || !window.cruzaPlayerMonthly || dialog.querySelector('.player-detail-monthly')) return result;
      const box = el('div', 'player-detail-monthly'), pdf = el('button', 'player-monthly-pdf', 'Bilan Mensuel (PDF)'), review = el('button', 'export', 'Appréciations');
      pdf.type = review.type = 'button';
      pdf.onclick = () => { dialog.close(); window.cruzaPlayerMonthly.print(player.id, player.name); };
      review.onclick = () => { dialog.close(); window.cruzaPlayerMonthly.review(player.id, player.name); };
      box.append(pdf, review);
      dialog.querySelector('.player-stat-profile-head')?.after(box);
      return result;
    };
  }
  paint();
})();
