// Votre effectif : carte joueur compacte, sur une rangée (photo, nom, poste, groupes, Modifier).
// Rien n'est supprimé : stats, présences, « Bilan Mensuel (PDF) » et « Appréciations » sont dans la fiche
// du joueur, qui s'ouvre au clic sur la carte (bilan de saison).
(() => {
  if (typeof squadList === 'undefined') return;
  // La disponibilité ne s'affiche sur la carte que si elle signale quelque chose.
  const SIGNAL = /^(Indisponible|À confirmer)$|^(Absent|Blessé|Autre motif) à la dernière séance$/;
  function paint() {
    for (const card of squadList.querySelectorAll('.squad-card[data-player-id]')) {
      card.classList.add('squad-card-compact');
      const player = typeof squadPlayers === 'function' ? squadPlayers().find((p) => p.id === card.dataset.playerId) : null;
      const position = card.querySelector('.squad-player-info > small');
      if (position && player) position.hidden = !squadPlayerPositions(player).length;
      const status = card.querySelector('.squad-availability');
      if (status) status.classList.toggle('is-signal', SIGNAL.test(status.textContent.trim()));
      card.title = 'Ouvrir la fiche de ' + (player?.name || 'ce joueur');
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
