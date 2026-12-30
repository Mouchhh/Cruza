// « Finir plus tard » (demande d'Hugo, retour du coach Julien : « une séance que je voudrais compléter demain ») :
// - le bouton est dans le pied de la préparation, à chaque étape, sans champ obligatoire ;
// - la séance est gardée telle quelle, marquée « En cours », avec l'étape où l'on était ;
// - elle apparaît en haut de « Mes séances » avec « Reprendre » (on revient à la même étape) ;
// - plusieurs séances en cours possibles, aucune écrasée ; l'enregistrement final se fait sur le même identifiant
//   (pas de doublon) et la retire des séances en cours.
// Rangement : sur cet appareil, dans l'espace de l'éducateur (clé « vestiaire-training-paused »), hors bibliothèque
// partagée : une séance à moitié faite n'apparaît ni dans l'agenda ni chez les autres éducateurs.
document.addEventListener('DOMContentLoaded', () => {
  if (typeof currentTraining === 'undefined' || !window.trainingWizard) return;
  const KEY = 'vestiaire-training-paused', MAX = 30;

  function read() {
    try { const v = JSON.parse(coachStorageGet(KEY) || '[]'); return Array.isArray(v) ? v.filter((e) => e && trainingValid(e.session) && Number.isInteger(e.step)) : []; } catch { return []; }
  }
  function write(list) { coachStorageSet(KEY, JSON.stringify(list.slice(0, MAX))); }
  const meaningful = (s) => !!(s && (s.blocks?.length || String(s.title || '').trim() || String(s.notes || '').trim()));
  const sameAsSaved = (s) => { const saved = trainingLibrary.find((x) => x.id === s.id); return !!saved && JSON.stringify({ ...saved, updatedAt: '' }) === JSON.stringify({ ...s, updatedAt: '' }); };

  // Les champs valides de l'écran passent dans la séance ; un champ en cours de saisie invalide n'empêche rien.
  function collect() {
    const say = window.notify; window.notify = () => false;
    const report = HTMLInputElement.prototype.reportValidity, reportSelect = HTMLSelectElement.prototype.reportValidity;
    HTMLInputElement.prototype.reportValidity = HTMLSelectElement.prototype.reportValidity = function () { return this.checkValidity(); };
    try { applyTrainingForm(); } catch {} finally { window.notify = say; HTMLInputElement.prototype.reportValidity = report; HTMLSelectElement.prototype.reportValidity = reportSelect; }
    return structuredClone(currentTraining);
  }
  function keep(session, step) {
    const list = read().filter((e) => e.session.id !== session.id);
    list.unshift({ session: { ...session, updatedAt: new Date().toISOString() }, step: Math.max(0, Math.min(3, step | 0)), pausedAt: new Date().toISOString() });
    if (list.length > MAX) { notify(MAX + ' séances en cours au maximum : terminez-en une avant d’en mettre une autre de côté.'); return false; }
    try { write(list); return true; } catch { notify('Stockage plein : la séance n’a pas pu être mise de côté.'); return false; }
  }
  // Étape où l'on en était sur ce brouillon : celle de l'assistant (même sur la page Mes séances), sinon celle déjà notée.
  const lastStep = (draft) => { const known = read().find((e) => e.session.id === draft.id); const now = trainingWizard.step(); return Number.isInteger(now) ? now : known?.step || 0; };
  function freshDraft() {
    const next = newTraining(); next.title = ''; next.creationMode = 'manual';
    try { coachStorageSet('vestiaire-training-draft', JSON.stringify(next)); } catch {}
    currentTraining = next; syncTrainingForm(); renderTrainingBlocks(); renderTrainingCatalogue(); renderTrainingLibrary();
  }

  // Bouton dans le pied de la préparation.
  const later = el('button', 'export training-later', 'Finir plus tard'); later.type = 'button';
  later.title = 'Garder la séance telle quelle et la reprendre depuis Mes séances';
  later.onclick = () => {
    const session = collect(), step = trainingWizard.step();
    if (!keep(session, step)) return;
    freshDraft();
    trainingWizard.openLibrary();
    notify('Séance gardée « En cours ». Reprenez-la en haut de Mes séances.');
  };
  const footer = document.querySelector('#training-space .training-step-footer');
  footer?.querySelector('#training-next')?.before(later);

  // « En cours », en haut de Mes séances.
  const box = el('section', 'training-paused'); box.setAttribute('aria-label', 'Séances en cours');
  function stepName(i) { return ['On vérifie', 'On travaille quoi ?', 'Comment on la construit ?', 'Ta séance'][i] || 'Étape ' + (i + 1); }
  function paint() {
    const list = read(); box.replaceChildren(); box.hidden = !list.length;
    if (!list.length) return;
    const head = el('h3', 'training-paused-title', 'En cours'); head.append(el('span', '', String(list.length)));
    box.append(head);
    for (const entry of list) {
      const s = entry.session, card = el('article', 'training-paused-card'), text = el('div', 'training-paused-text');
      const name = String(s.title || '').trim() || 'Séance sans titre';
      const when = s.libraryOnly ? 'Non planifiée' : (typeof trainingDateClair === 'function' ? trainingDateClair(s.date, s.time) : s.date + ' · ' + s.time);
      text.append(el('strong', '', name), el('p', '', when + ' · ' + s.blocks.length + ' exercice' + (s.blocks.length > 1 ? 's' : '') + ' · arrêtée à « ' + stepName(entry.step) + ' »'));
      const badge = el('span', 'training-paused-badge', 'En cours');
      const resume = el('button', 'primary', 'Reprendre'); resume.type = 'button';
      resume.setAttribute('aria-label', 'Reprendre la séance ' + name);
      resume.onclick = () => open(entry);
      const drop = el('button', 'export training-paused-drop', 'Retirer'); drop.type = 'button';
      drop.setAttribute('aria-label', 'Retirer la séance en cours ' + name);
      drop.onclick = () => {
        if (drop.dataset.armed !== '1') { drop.dataset.armed = '1'; drop.textContent = 'Confirmer le retrait'; setTimeout(() => { if (drop.isConnected) { drop.dataset.armed = ''; drop.textContent = 'Retirer'; } }, 4000); return; }
        write(read().filter((e) => e.session.id !== s.id)); paint();
        notify('Séance en cours retirée.');
      };
      card.append(badge, text, resume, drop); box.append(card);
    }
  }
  function open(entry) {
    // Le brouillon ouvert n'est jamais perdu : s'il a du contenu non enregistré, il passe lui aussi « En cours ».
    const draft = collect();
    if (draft.id !== entry.session.id && meaningful(draft) && !sameAsSaved(draft)) keep(draft, lastStep(draft));
    const next = structuredClone(entry.session);
    try { coachStorageSet('vestiaire-training-draft', JSON.stringify(next)); } catch { return notify('Stockage plein : la séance n’a pas pu être rouverte.'); }
    currentTraining = next; syncTrainingForm(); renderTrainingBlocks(); renderTrainingCatalogue(); renderTrainingLibrary();
    trainingWizard.go(entry.step);
    notify('Séance reprise à « ' + stepName(entry.step) + ' ».');
  }
  function place() {
    const page = $('training-library-page'); if (!page) return;
    const anchor = $('training-shelf') || page.querySelector('.training-step-heading');
    if (anchor && box.previousElementSibling !== anchor) anchor.after(box);
    paint();
  }
  const render = renderTrainingLibrary;
  renderTrainingLibrary = function () { const out = render.apply(this, arguments); place(); return out; };

  // Enregistrement final : même identifiant dans la bibliothèque (pas de doublon), plus « En cours ».
  document.addEventListener('training-library-updated', () => {
    const saved = trainingLibrary[0]?.id;
    if (saved && read().some((e) => e.session.id === saved)) { write(read().filter((e) => e.session.id !== saved)); paint(); }
  });

  // « Ouvrir » sur une séance enregistrée : on la complète sans perdre le brouillon en cours (plus de question à valider).
  const load = loadTraining;
  loadTraining = function (session) {
    const draft = collect();
    if (draft.id !== session.id && meaningful(draft) && !sameAsSaved(draft)) keep(draft, lastStep(draft));
    const ask = window.confirm; window.confirm = () => true;
    try { return load.apply(this, arguments); } finally { window.confirm = ask; }
  };
  // Le bouton des cartes dit ce qu'il fait : on rouvre la séance pour la compléter.
  const cards = $('training-saved-cards');
  const relabel = () => { for (const b of cards.querySelectorAll('.training-saved-card button:not(.training-session-delete)')) if (b.textContent.trim() === 'Ouvrir') b.textContent = 'Ouvrir et compléter'; };
  if (cards) { new MutationObserver(relabel).observe(cards, { childList: true, subtree: true }); relabel(); }

  place();
});
