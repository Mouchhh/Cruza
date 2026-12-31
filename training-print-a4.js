// Impression d'une séance, A4 portrait (demande d'Hugo, 2026-12-30) :
// page 1 = résumé de la séance seul ; puis une page par exercice, schéma entier en haut, objectif, organisation et
// consignes dessous. Jamais de schéma coupé ni séparé de son texte : chaque page a une hauteur fixe, le texte trop
// long est réduit puis tronqué proprement (mesuré avant l'impression). Pages = exercices + 1.
// Marges de page à zéro (page nommée) : le navigateur n'a plus de place pour sa date et son adresse.
// trainingDocument() (documents partagés du club) n'est pas modifié : seule l'impression de la séance change.
(() => {
  if (typeof trainingPrintRoot === 'undefined' || typeof currentTraining === 'undefined') return;
  const clean = (v) => String(v ?? '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const node = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const minutes = (n) => n + ' min';
  const safe = (fn, fallback = '') => { try { return fn() ?? fallback; } catch { return fallback; } };

  function stagesOf(session) { return safe(() => trainingSessionStages(session), []); }
  function stageOf(block, session) { return stagesOf(session).find((s) => s.blocks.some((b) => b.id === block.id)); }
  function sessionFor(block, session) { return safe(() => trainingSessionForBlock(block, session), session); }

  // Schéma : une image entière (svg cloné ou canvas converti), jamais un écran interactif.
  let printCopies = 0;
  function diagramOf(block, exercise, session) {
    const custom = block.exerciseId === 'custom' ? block.custom : null;
    // Tous les schémas dessinés (exercices créés, animés, bibliothèque, proposés par l'assistant) suivent ce chemin.
    if (custom?.board && typeof drawExerciseBoard === 'function') {
      try { const c = document.createElement('canvas'); drawExerciseBoard(c, custom.board); if (c.width && c.height) { const img = new Image(); img.src = c.toDataURL('image/png'); img.width = c.width; img.height = c.height; c.width = c.height = 0; return img; } } catch {}
    }
    let host = null;
    try {
      if (custom) host = trainingCustomDetail(custom, sessionFor(block, session));
      else host = trainingExerciseDetail(exercise, sessionFor(block, session), { duration: block.duration, variant: block.bibleVariant, printing: true });
    } catch { host = null; }
    if (!host) return null;
    const canvas = host.querySelector?.('canvas');
    if (canvas && canvas.width && canvas.height) { try { const img = new Image(); img.src = canvas.toDataURL('image/png'); img.width = canvas.width; img.height = canvas.height; return img; } catch {} }
    const svg = host.querySelector?.('.training-diagram-print svg') || host.querySelector?.('svg.training-diagram-svg') || host.querySelector?.('svg');
    if (!svg) return null;
    const copy = svg.cloneNode(true); copy.removeAttribute('width'); copy.removeAttribute('height'); copy.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    // Les identifiants internes (dégradés des maillots, motifs) sont renommés, pas retirés : sinon les joueurs perdent leur couleur.
    const suffix = '-a4-' + (++printCopies), ids = new Map();
    for (const t of copy.querySelectorAll('[id]')) { const next = t.id + suffix; ids.set(t.id, next); t.id = next; }
    if (ids.size) for (const n of [copy, ...copy.querySelectorAll('*')]) for (const attr of [...n.attributes]) {
      let v = attr.value, changed = false;
      if (v.includes('url(#')) { v = v.replace(/url\(#([^)\s]+)\)/g, (m, id) => (ids.has(id) ? (changed = true, 'url(#' + ids.get(id) + ')') : m)); }
      if ((attr.name === 'href' || attr.name === 'xlink:href') && v.startsWith('#') && ids.has(v.slice(1))) { v = '#' + ids.get(v.slice(1)); changed = true; }
      if (attr.name === 'aria-labelledby' || attr.name === 'aria-describedby') { v = v.split(/\s+/).map((id) => ids.get(id) || id).join(' '); changed = true; }
      if (changed) n.setAttribute(attr.name, v);
    }
    // Numéros lisibles même en noir et blanc : blanc cerné de bleu nuit sur le maillot.
    for (const t of copy.querySelectorAll('[data-feature="shirt-number"]')) { t.setAttribute('fill', '#ffffff'); t.setAttribute('stroke', '#142d50'); t.setAttribute('stroke-width', '3.2'); t.setAttribute('paint-order', 'stroke'); t.setAttribute('stroke-linejoin', 'round'); }
    return copy;
  }

  // Textes d'un exercice, par ordre d'importance : objectif, organisation, consignes, puis le reste.
  function textsOf(block, exercise, session) {
    const out = [];
    const add = (label, text, optional = false) => { const t = clean(text); if (t) out.push({ label, text: t, optional }); };
    if (block.exerciseId === 'custom') {
      const c = block.custom, a = c.adaptation;
      add('Objectif', c.goal);
      add('Organisation', [c.organisation, a ? a.groups.map((g, i) => 'Groupe ' + (i + 1) + ' : ' + g.players + ' joueurs dont ' + g.keepers + ' G').join(' · ') + (a.rotations ? '\n' + a.rotations : '') : ''].filter(Boolean).join('\n'));
      add('Consignes', c.instructions);
      add('Critère de réussite', c.success, true);
      add('Matériel', c.material, true);
    } else {
      let d = null; try { d = trainingExerciseDetail(exercise, sessionFor(block, session), { duration: block.duration, variant: block.bibleVariant, printing: true }); } catch {}
      add('Objectif', d?.querySelector('.training-goal')?.textContent || exercise.goal);
      const parts = (li) => { const bits = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) { const t = clean(c.textContent); if (t) bits.push(t); } else if (c.nodeType === 1) walk(c); } }; walk(li); return bits.join(' · ').replace(/\s*·\s*·\s*/g, ' · '); };
      const org = d ? [...d.querySelectorAll('ul.training-organisation > li')].map(parts) : [];
      add('Organisation', org.join('\n'));
      const rows = d ? [...d.querySelectorAll('table.bible-timeline tbody tr')] : [];
      if (rows.length) {
        const cells = rows.map((r) => [...r.cells].map((x) => clean(x.textContent)));
        // Une phrase répétée à chaque séquence (rappel général) n'est écrite qu'une fois, à la fin.
        const sentences = (t) => (t || '').split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý«])/).map((x) => x.trim()).filter(Boolean);
        const common = cells.length > 1 ? sentences(cells[0][3]).filter((x) => !/^À observer/.test(x) && cells.every((c) => sentences(c[3]).includes(x))) : [];
        const lines = cells.map((c) => c[0] + (c[1] ? ' (' + c[1] + ')' : '') + ' : ' + sentences(c[3]).filter((x) => !common.includes(x)).join(' '));
        add('Consignes', lines.concat(common.length ? ['Pour toutes les séquences : ' + common.join(' ')] : []).join('\n'));
      }
      else if (exercise.rules?.length) add('Consignes', exercise.rules.map((r, i) => (i + 1) + '. ' + r).join('\n'));
      add('Critère de réussite', (d?.querySelector('.training-success')?.textContent || '').replace(/^Réussite( observable)?\s*:\s*/, ''), true);
    }
    add('Notes du coach', block.notes, true);
    return out;
  }

  function materialOf(session) {
    const parts = [];
    const base = safe(() => bibleMaterialText(trainingReview(session).material));
    if (base) parts.push(base);
    for (const b of session.blocks) if (b.exerciseId === 'custom' && clean(b.custom.material)) parts.push(clean(b.custom.material).replace(/\n+/g, ', ') + ' (' + clean(b.custom.title) + ')');
    return parts.join(' · ');
  }

  function page(cls) { const p = node('div', 'a4-page ' + cls); return p; }
  function footer(p, session, index, total) {
    const f = node('div', 'a4-foot');
    f.append(node('span', '', clean(session.title) || 'Séance'), node('span', '', index + ' / ' + total));
    p.append(f);
  }

  function summaryPage(session, total) {
    const p = page('a4-summary');
    const head = node('div', 'a4-head');
    head.append(node('p', 'a4-eyebrow', [session.team, session.category].filter(Boolean).join(' · ') || 'Séance'));
    head.append(node('h1', '', clean(session.title) || 'Séance du ' + new Date(session.date + 'T12:00:00').toLocaleDateString('fr-FR')));
    p.append(head);
    const facts = node('dl', 'a4-facts');
    const fact = (k, v) => { if (!clean(v)) return; const w = node('div'); w.append(node('dt', '', k), node('dd', '', v)); facts.append(w); };
    const total0 = stagesOf(session).at(-1)?.end || 0;
    fact('Date', session.libraryOnly ? 'Non planifiée' : new Date(session.date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · ' + session.time.replace(':', '\u00a0h\u00a0'));
    fact('Équipe', [session.team, session.category].filter(Boolean).join(' · '));
    fact('Éducateur', String(session.coach || safe(() => activeCoach.name) || '').replace(/\s*·\s*données existantes\s*$/i, ''));
    fact('Joueurs', session.players + ' joueurs' + (session.keepers ? ' dont ' + session.keepers + ' gardien' + (session.keepers > 1 ? 's' : '') : ''));
    fact('Durée', minutes(session.duration) + (total0 && total0 !== session.duration ? ' prévues · déroulé de ' + minutes(total0) : ''));
    const work = [safe(() => session.bmfCategory ? bmfCategoryLabel(session.bmfCategory) : ''), safe(() => session.bmfObjective ? bmfObjectiveLabel(session.bmfObjective) : '')].filter(Boolean).join(' · ') || (session.themes || []).join(', ');
    fact('On travaille', work);
    fact('Espace', safe(() => trainingSpaceLabels[session.space]));
    p.append(facts);
    const goal = clean(session.notes);
    const body = node('div', 'a4-summary-body');
    if (goal) { const s = node('section', 'a4-block'); s.append(node('h2', '', 'Objectifs'), node('p', 'a4-text', goal)); body.append(s); }
    const mat = materialOf(session);
    if (mat) { const s = node('section', 'a4-block'); s.append(node('h2', '', 'Matériel'), node('p', 'a4-text', mat)); body.append(s); }
    const plan = node('section', 'a4-block a4-plan'); plan.append(node('h2', '', 'Déroulé'));
    const list = node('ol', 'a4-plan-list');
    session.blocks.forEach((b, i) => {
      const ex = safe(() => trainingExerciseForBlock(b), { title: 'Exercice' }), st = stageOf(b, session);
      const li = node('li');
      li.append(node('span', 'a4-plan-time', st ? st.start + '′–' + st.end + '′' : ''), node('span', 'a4-plan-name', (i + 1) + '. ' + clean(ex.title)), node('span', 'a4-plan-min', minutes(b.duration) + (st?.parallel ? ' · en parallèle' : '')));
      list.append(li);
    });
    if (!session.blocks.length) list.append(node('li', 'a4-empty', 'Aucun exercice dans le déroulé.'));
    plan.append(list); body.append(plan);
    p.append(body);
    footer(p, session, 1, total);
    return p;
  }

  function exercisePage(session, block, index, total) {
    const ex = safe(() => trainingExerciseForBlock(block), { title: 'Exercice' }), st = stageOf(block, session);
    const p = page('a4-exercise');
    const head = node('div', 'a4-head a4-ex-head');
    head.append(node('p', 'a4-eyebrow', 'Exercice ' + (index + 1) + ' sur ' + session.blocks.length + (st ? ' · ' + st.start + '′–' + st.end + '′' : '') + ' · ' + minutes(block.duration) + (st?.parallel ? ' · en parallèle' : '')));
    head.append(node('h2', 'a4-ex-title', clean(ex.title)));
    const c = block.custom;
    // Dimensions des zones : toujours écrites ici, même quand elles ne sont pas affichées sur le schéma.
    const zones = c?.board && typeof exerciseZoneSizes === 'function' ? exerciseZoneSizes(c.board, true) : [];
    const sizes = [c?.width && c?.length ? 'Terrain ' + c.width + ' × ' + c.length + ' m' : '', ...zones].filter(Boolean);
    if (sizes.length) head.append(node('p', 'a4-ex-meta', zones.length ? sizes.join('   |   ') : c.width + ' × ' + c.length + ' m'));
    p.append(head);
    const fig = node('figure', 'a4-figure'), d = diagramOf(block, ex, session);
    if (d) fig.append(d); else fig.append(node('p', 'a4-nofig', 'Pas de schéma pour cet exercice.'));
    p.append(fig);
    const body = node('div', 'a4-ex-body');
    for (const t of textsOf(block, ex, session)) { const s = node('section', 'a4-block' + (t.optional ? ' a4-optional' : '')); s.append(node('h3', '', t.label), node('p', 'a4-text', t.text)); body.append(s); }
    p.append(body);
    footer(p, session, index + 2, total);
    return p;
  }

  // Le texte tient dans sa page : police réduite (10 → 8 pt), puis rubriques secondaires retirées, puis coupe nette.
  function fit(p) {
    const body = p.querySelector('.a4-ex-body, .a4-summary-body'); if (!body) return;
    const over = () => body.scrollHeight > body.clientHeight + 1;
    for (const size of [10, 9.5, 9, 8.5, 8]) { body.style.fontSize = size + 'pt'; if (!over()) return; }
    for (const s of [...body.querySelectorAll('.a4-optional')].reverse()) { if (!over()) return; s.remove(); }
    const paragraphs = [...body.querySelectorAll('.a4-text')];
    let guard = 0;
    while (over() && guard++ < 400) {
      const longest = paragraphs.filter((x) => x.isConnected && x.textContent.length > 40).sort((a, b) => b.textContent.length - a.textContent.length)[0];
      if (!longest) break;
      const t = longest.textContent.replace(/…$/, ''), cut = Math.max(40, Math.floor(t.length * 0.88));
      let next = t.slice(0, cut);
      // Coupe propre : fin de ligne ou de phrase si elle est proche, sinon fin de mot ; jamais un mot isolé de 1–2 lettres.
      const stop = Math.max(next.lastIndexOf('\n'), next.lastIndexOf('. '));
      if (stop > cut - 160 && stop > 40) next = next.slice(0, stop + 1);
      else { const space = next.lastIndexOf(' '); if (space > cut - 30) next = next.slice(0, space); }
      next = next.replace(/[\s,;:·–(-]+$/, '');
      while (/\s\S{1,2}$/.test(next)) next = next.replace(/\s\S{1,2}$/, '').replace(/[\s,;:·–(-]+$/, '');
      longest.textContent = next.replace(/\.$/, '.') + (/[.!?]$/.test(next) ? ' […]' : '…');
    }
    const list = body.querySelector('.a4-plan-list');
    while (list && over() && list.children.length > 1) { const last = list.lastElementChild; if (!list.querySelector('.a4-more')) { const more = node('li', 'a4-more', ''); list.append(more); } last.remove(); const n = currentTraining.blocks.length - list.querySelectorAll('li:not(.a4-more)').length; list.querySelector('.a4-more').textContent = '+ ' + n + ' exercice(s) : voir les pages suivantes'; }
  }

  function build(session) {
    const total = session.blocks.length + 1;
    const doc = node('div', 'a4-doc');
    doc.append(summaryPage(session, total));
    session.blocks.forEach((b, i) => doc.append(exercisePage(session, b, i, total)));
    // Mesure hors écran, avec les mêmes dimensions qu'à l'impression.
    const stage = node('div', 'a4-measure'); stage.append(doc); document.body.append(stage);
    try { for (const p of doc.children) fit(p); } finally { stage.remove(); }
    return doc;
  }

  // Safari (iPhone) dessine la page juste après « beforeprint » : une fiche refaite à ce moment-là a des images pas encore
  // chargées, donc des cadres vides. La fiche déjà prête est remise telle quelle tant que la séance n'a pas changé.
  let ready = null;
  const keyOf = () => JSON.stringify(currentTraining);
  function apply() {
    if (!document.body.classList.contains('training-printing')) return;
    try {
      const key = keyOf();
      if (ready?.key !== key) ready = { key, doc: build(currentTraining) };
      trainingPrintRoot.replaceChildren(ready.doc); trainingPrintRoot.classList.add('a4-print');
    } catch (error) { console.warn('Impression A4 indisponible, impression classique conservée.', error); }
  }
  window.addEventListener('beforeprint', apply);
  // Le bouton prépare puis imprime : on remplace le contenu entre les deux.
  const original = prepareTrainingPrint;
  prepareTrainingPrint = function () { const out = original.apply(this, arguments); apply(); return out; };
  // L'impression part seulement quand tous les schémas sont chargés (3 s au plus, pour ne jamais rester bloqué).
  let waiting = false;
  $('training-pdf').onclick = async () => {
    if (waiting) return;
    if (!applyTrainingForm()) return notify('Vérifiez les champs avant l’export.');
    waiting = true;
    try {
      ready = null; prepareTrainingPrint();
      const images = [...trainingPrintRoot.querySelectorAll('img')];
      await Promise.race([Promise.all(images.map((i) => i.decode().catch(() => {}))), new Promise((done) => setTimeout(done, 3000))]);
    } finally { waiting = false; }
    window.print();
  };
  window.trainingPrintA4 = { build };
})();
