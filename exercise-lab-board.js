// Schémas des exercices perso au style des fiches de la Bible : fond clair quadrillé,
// pions numérotés bleus / rouges, flèches de passe, course, conduite et frappe.
// Les données enregistrées ne changent pas : seul le dessin change (exercices déjà créés compris).
(() => {
  if (typeof drawExerciseBoard !== 'function' || typeof validExerciseBoard !== 'function') return;
  const NAVY = '#0d1b36', BLUE_LINE = '#1f6bff', BLUE_TEXT = '#1f4fb0';
  const TEAM = { blue: '#1f5fe0', red: '#e5383b', keeper: '#f2b705' };
  // Couleurs posées par défaut par les anciens éditeurs : on les remplace par celles de la Bible.
  const DEFAULTS = { blue: ['#2855a2', '#2373d7', '#214fa0'], red: ['#e41f28', '#e44242'], keeper: ['#edc641'] };
  const ARROWS = {
    // Code d'Hugo : passe et frappe en rouge, course en noir pointillé, conduite en noir plein.
    pass: { color: '#e5383b', dash: [], width: 4.5 },
    run: { color: '#111111', dash: [14, 10], width: 4 },
    dribble: { color: '#111111', dash: [], width: 4.5 },
    shot: { color: '#e5383b', dash: [], width: 4.5 },
    // Ligne qui sépare deux zones de jeu : bleu pointillé comme les zones de la Bible, sans pointe.
    limit: { color: BLUE_LINE, dash: [18, 12], width: 4, noHead: true },
  };
  const EXTRA = ['dribble', 'shot', 'limit'];

  // Conduite et frappe sont de nouvelles flèches : elles passent le contrôle existant comme des passes.
  const tacticalValid = validExerciseBoard;
  const areaValid = (a) => a === undefined || (a && [a.length, a.width].every((v) => Number.isFinite(v) && v >= 5 && v <= 120)
    && (a.shape === undefined || ['rounded', 'round'].includes(a.shape)));
  // Zones en forme : rond, losange ou forme libre (coins en proportion du cadre de la zone).
  const zoneShapeValid = (d) => !d || d.type !== 'zone' || ((d.shape === undefined || ['round', 'diamond', 'poly'].includes(d.shape))
    && (d.points === undefined || (d.shape === 'poly' && Array.isArray(d.points) && d.points.length >= 3 && d.points.length <= 40
      && d.points.every((q) => q && [q.u, q.v].every((v) => Number.isFinite(v) && v >= 0 && v <= 1))))
    && (d.shape !== 'poly' || Array.isArray(d.points)));
  // Couleur choisie par le coach pour une flèche, une ligne, une zone ou un texte.
  const HEX = /^#[0-9a-f]{6}$/i;
  const colorValid = (d) => !d || d.color === undefined || (typeof d.color === 'string' && HEX.test(d.color));
  // Zoom du schéma : tous les éléments (joueurs, matériel, flèches) plus petits ou plus gros d'un coup.
  const zoomValid = (z) => z === undefined || (typeof z === 'number' && Number.isFinite(z) && z >= .4 && z <= 1.6);
  const zoomOf = (b) => (typeof b?.zoom === 'number' && zoomValid(b.zoom) ? b.zoom : 1);
  // Taille des joueurs seuls (Petit / Normal / Grand), en plus du zoom. Sans valeur : taille habituelle.
  const PLAYER_TYPES = ['blue', 'red', 'keeper'];
  const playerSizeValid = (s) => s === undefined || (typeof s === 'number' && Number.isFinite(s) && s >= .6 && s <= 1.6);
  const playerSizeOf = (b) => (typeof b?.playerSize === 'number' && playerSizeValid(b.playerSize) ? b.playerSize : 1);
  window.cruzaPlayerSize = playerSizeOf;
  window.cruzaTokenSize = (b, o) => zoomOf(b) * (PLAYER_TYPES.includes(o?.type) ? playerSizeOf(b) : 1);
  validExerciseBoard = (b) => areaValid(b?.area) && zoomValid(b?.zoom) && playerSizeValid(b?.playerSize) && (!Array.isArray(b?.drawings) || b.drawings.every(colorValid)) && ['half', 'blank'].every((k) => b?.[k] === undefined || typeof b[k] === 'boolean')
    && (!Array.isArray(b?.drawings) || b.drawings.every(zoneShapeValid)) && tacticalValid(b && Array.isArray(b.drawings)
    ? { ...b, drawings: b.drawings.map((d) => (d && EXTRA.includes(d.type) ? { ...d, type: 'pass' } : d)) }
    : b);
  // Cadre du terrain : toute la feuille, ou aux proportions de la taille choisie (longueur à l'horizontale).
  function fieldRect(board) {
    // Demi-terrain : 52,5 m (de la ligne médiane au but) sur 68 m.
    const a = board.half ? { length: 52.5, width: 68 } : board.area; if (!a || !areaValid(a)) return null;
    const ratio = a.length / a.width, fw = 1140, fh = 690;
    const rw = ratio > fw / fh ? fw : fh * ratio, rh = ratio > fw / fh ? fw / ratio : fh;
    return { x: 600 - rw / 2, y: 375 - rh / 2, w: rw, h: rh, length: a.length, width: a.width, half: !!board.half, shape: board.half ? 'rect' : a.shape || 'rect' };
  }
  // Lignes d'un demi-terrain : ligne médiane à gauche, but à droite (mesures réelles en mètres).
  function drawHalfPitch(c, fx, fy, fw, fh) {
    const k = fw / 52.5, X = (m) => fx + m * k, Y = (m) => fy + m * fh / 68;
    c.save(); c.strokeStyle = 'rgba(13,27,54,.6)'; c.fillStyle = 'rgba(13,27,54,.6)'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(X(0), Y(34), 9.15 * k, -Math.PI / 2, Math.PI / 2); c.stroke();
    c.beginPath(); c.arc(X(0), Y(34), 3.5, 0, Math.PI * 2); c.fill();
    c.strokeRect(X(36), Y(13.84), X(52.5) - X(36), Y(54.16) - Y(13.84));
    c.strokeRect(X(47), Y(24.84), X(52.5) - X(47), Y(43.16) - Y(24.84));
    c.beginPath(); c.arc(X(41.5), Y(34), 3.5, 0, Math.PI * 2); c.fill();
    const t = Math.acos(5.5 / 9.15); c.beginPath(); c.arc(X(41.5), Y(34), 9.15 * k, Math.PI - t, Math.PI + t); c.stroke();
    c.strokeStyle = NAVY; c.lineWidth = 4; c.strokeRect(X(52.5), Y(30.34), 2 * k, Y(37.66) - Y(30.34));
    c.restore();
  }
  // Cadre en pourcentages (repère des éléments), pour caler les limites d'un bord à l'autre.
  window.cruzaLabFieldBox = (board) => {
    const r = fieldRect(board) || { x: 30, y: 30, w: 1140, h: 690 };
    return { x: r.x / 12, y: r.y / 7.5, xx: (r.x + r.w) / 12, yy: (r.y + r.h) / 7.5 };
  };

  // Maillot clair (jaune, blanc, vert clair, turquoise) : numéro et contour bleu nuit pour rester lisible.
  const lightShirt = (hex) => { const n = parseInt(String(hex).slice(1), 16); if (!Number.isFinite(n)) return false; const r = n >> 16, g = (n >> 8) & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 165; };
  const tokenColor = (o) => {
    const c = String(o.color || '').toLowerCase();
    return (DEFAULTS[o.type] || []).includes(c) || !/^#[0-9a-f]{6}$/.test(c) ? TEAM[o.type] : c;
  };
  // Écrit à l'endroit même quand le terrain est tourné (téléphone).
  function upright(c, portrait, x, y, draw) {
    c.save(); c.translate(x, y); if (portrait) c.rotate(Math.PI / 2); draw(); c.restore();
  }
  function arrowHead(c, x, y, xx, yy, color, size) {
    const a = Math.atan2(yy - y, xx - x);
    c.setLineDash([]); c.fillStyle = color; c.beginPath();
    c.moveTo(xx, yy); c.lineTo(xx - size * Math.cos(a - .42), yy - size * Math.sin(a - .42));
    c.lineTo(xx - size * Math.cos(a + .42), yy - size * Math.sin(a + .42)); c.closePath(); c.fill();
  }
  function drawArrow(c, d, kind, k = 1) {
    const base = ARROWS[kind] || ARROWS.pass;
    const s = { ...base, width: base.width * Math.max(.6, k), dash: base.dash.map((v) => v * Math.max(.6, k)), ...(HEX.test(d.color || '') ? { color: d.color } : {}) }, x = d.x * 12, y = d.y * 7.5, xx = d.xx * 12, yy = d.yy * 7.5;
    const len = Math.hypot(xx - x, yy - y); if (len < 2) return;
    if (s.noHead) {
      c.save(); c.strokeStyle = s.color; c.lineWidth = s.width; c.lineCap = 'round'; c.setLineDash(s.dash);
      c.beginPath(); c.moveTo(x, y); c.lineTo(xx, yy); c.stroke(); c.restore(); return;
    }
    const head = 24 * Math.max(.6, k), ex = xx - (xx - x) / len * head * .6, ey = yy - (yy - y) / len * head * .6;
    c.save(); c.strokeStyle = s.color; c.lineWidth = s.width; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash(s.dash);
    c.beginPath(); c.moveTo(x, y);
    if (kind === 'dribble') {
      // Conduite de balle : trait ondulé, comme dans les animations (passe = droite, course = pointillés).
      const run = Math.hypot(ex - x, ey - y), ux = (ex - x) / run, uy = (ey - y) / run, wave = 42 * Math.max(.6, k), amp = 8 * Math.max(.6, k);
      for (let t = 4; t < run; t += 4) { const w = Math.sin((t / wave) * Math.PI * 2) * amp * Math.min(1, t / 12, (run - t) / 12); c.lineTo(x + ux * t - uy * w, y + uy * t + ux * w); }
    }
    c.lineTo(ex, ey); c.stroke();
    arrowHead(c, x, y, xx, yy, s.color, head); c.restore();
  }
  // Couleur choisie dans la palette du créateur ; sinon la couleur habituelle de l'objet.
  const PALETTE = ['#e5383b', '#ff8a1f', '#ffd23f', '#22a35a', '#1f5fe0', '#7b3fe4', '#111111', '#ffffff'];
  const picked = (o, fallback) => (PALETTE.includes(String(o.color || '').toLowerCase()) ? o.color.toLowerCase() : fallback);
  const rgba = (hex, a) => 'rgba(' + [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(',') + ',' + a + ')';
  // Un élément du schéma, dessiné comme dans la Bible. Partagé avec les icônes de la barre d'outils.
  function drawLabToken(c, o, portrait = false) {
    const scale = o.scale || 1;
    if (['blue', 'red', 'keeper'].includes(o.type)) {
      const color = tokenColor(o), dark = o.type === 'keeper' || lightShirt(color), r = 25 * scale;
      // Coach : carré arrondi (on le distingue d'un joueur d'un coup d'œil), même couleur au choix.
      if (o.role === 'coach') {
        c.save(); c.fillStyle = color; c.globalAlpha = .16; c.beginPath(); c.roundRect(-r - 11 * scale, -r - 11 * scale, (r + 11 * scale) * 2, (r + 11 * scale) * 2, 14 * scale); c.fill();
        c.globalAlpha = 1; c.beginPath(); c.roundRect(-r, -r, r * 2, r * 2, 9 * scale); c.fill();
        c.lineWidth = dark ? 3 : 4; c.strokeStyle = dark ? NAVY : '#ffffff'; c.stroke(); c.restore();
        return;
      }
      c.save(); c.fillStyle = color; c.globalAlpha = .16; c.beginPath(); c.arc(0, 0, r + 12 * scale, 0, Math.PI * 2); c.fill();
      c.globalAlpha = 1; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fill();
      c.lineWidth = dark ? 3 : 4; c.strokeStyle = dark ? NAVY : '#ffffff'; c.stroke(); c.restore();
      return;
    }
    c.save(); c.rotate(((o.rotation || 0) * Math.PI) / 180); c.scale(scale, scale);
    if (o.type === 'ball') {
      c.fillStyle = '#fff'; c.strokeStyle = '#14213d'; c.lineWidth = 3.5;
      c.beginPath(); c.arc(0, 0, 13, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#14213d'; c.beginPath(); c.arc(0, 0, 5, 0, Math.PI * 2); c.fill();
    } else if (o.type === 'cone') {
      c.fillStyle = picked(o, '#ff8a1f'); c.strokeStyle = o.color === '#ffffff' ? '#7a8aa3' : '#fff'; c.lineWidth = 3; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(0, -24); c.lineTo(19, 16); c.lineTo(-19, 16); c.closePath(); c.fill(); c.stroke();
    } else if (o.type === 'disc') {
      c.fillStyle = picked(o, '#ffd23f'); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 2.5;
      c.beginPath(); c.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    } else if (o.type === 'goal' || o.type === 'mini') {
      const w = o.type === 'goal' ? 112 : 62, d = o.type === 'goal' ? 30 : 20;
      c.fillStyle = 'rgba(255,255,255,.92)'; c.strokeStyle = NAVY; c.lineWidth = 4;
      c.fillRect(-w / 2, -d / 2, w, d); c.strokeRect(-w / 2, -d / 2, w, d);
      c.strokeStyle = 'rgba(13,27,54,.3)'; c.lineWidth = 1.5;
      for (let i = 1; i < 6; i++) { const x = -w / 2 + (i * w) / 6; c.beginPath(); c.moveTo(x, -d / 2); c.lineTo(x, d / 2); c.stroke(); }
    } else if (typeof exerciseEquipmentArt === 'function') {
      c.scale(.8, .8); exerciseEquipmentArt(c, o);
    }
    c.restore();
  }
  window.cruzaDrawLabToken = drawLabToken;

  function labNumber(c, o, portrait) {
    const player = ['blue', 'red', 'keeper'].includes(o.type), label = o.type === 'keeper' && /^[0-9]+$/.test(o.label || '') ? 'G' : String(o.label || '');
    if (!label) return;
    const short = player && label.length <= 2, x = o.x * 12, y = o.y * 7.5, scale = o.scale || 1;
    upright(c, portrait, x, y, () => {
      if (short) {
        const dark = o.type === 'keeper' || lightShirt(tokenColor(o));
        c.font = '700 ' + Math.round(25 * scale) + 'px system-ui, Arial, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = dark ? NAVY : '#fff'; c.fillText(label, 0, 1.5);
        return;
      }
      c.font = '600 19px system-ui, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = c.measureText(label).width + 18, top = (player ? 30 : 30) * scale + 6;
      c.fillStyle = 'rgba(13,27,54,.88)'; c.beginPath(); c.roundRect(-w / 2, top, w, 28, 7); c.fill();
      c.fillStyle = '#fff'; c.fillText(label, 0, top + 14);
    });
  }

  window.cruzaLabPendingZone = null; // forme de la zone en cours de tracé (rond, losange)
  // Contour d'une zone en forme, en points du dessin ; null pour un rectangle (tracé d'origine).
  function zoneOutline(d) {
    const x = Math.min(d.x, d.xx) * 12, y = Math.min(d.y, d.yy) * 7.5, w = Math.abs(d.xx - d.x) * 12, h = Math.abs(d.yy - d.y) * 7.5;
    if (d.shape === 'round') return Array.from({ length: 72 }, (_, i) => { const a = i / 72 * Math.PI * 2; return [x + w / 2 + Math.cos(a) * w / 2, y + h / 2 + Math.sin(a) * h / 2]; });
    if (d.shape === 'diamond') return [[x + w / 2, y], [x + w, y + h / 2], [x + w / 2, y + h], [x, y + h / 2]];
    if (d.shape === 'poly' && Array.isArray(d.points)) return d.points.map((q) => [x + q.u * w, y + q.v * h]);
    return null;
  }
  // N coupelles réparties régulièrement sur le contour.
  function conesOnOutline(points, n) {
    const sides = points.map((p, i) => { const q = points[(i + 1) % points.length]; return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])]; });
    const total = sides.reduce((sum, [, , len]) => sum + len, 0), result = [];
    for (let k = 0; k < n; k++) {
      let at = total * k / n;
      for (const [p, q, len] of sides) { if (at <= len) { const t = len ? at / len : 0; result.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); break; } at -= len; }
    }
    return result;
  }
  let pendingKind = null; // flèche en cours de tracé dans l'éditeur (conduite, frappe)
  window.cruzaLabPendingArrow = (kind) => { pendingKind = kind; };
  window.cruzaLabZoneSelection = null;

  drawExerciseBoard = function (canvas, board, objects = board.frames[0].objects, previous = null) {
    const c = canvas.getContext('2d'), w = 1200, h = 750;
    const portrait = canvas.dataset.portrait === 'true', cw = portrait ? 1500 : 2400, ch = portrait ? 2400 : 1500;
    if (canvas.width !== cw) canvas.width = cw; if (canvas.height !== ch) canvas.height = ch;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch);
    if (portrait) c.setTransform(0, -2, 2, 0, 0, 2400); else c.setTransform(2, 0, 0, 2, 0, 0);
    const S = zoomOf(board), P = playerSizeOf(board);
    const sized = (o) => { const k = S * (PLAYER_TYPES.includes(o.type) ? P : 1); return k === 1 ? o : { ...o, scale: (o.scale || 1) * k }; };
    // Fond : papier blanc, halo bleu léger et quadrillage fin (trait fort toutes les 5 cases).
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    const glow = c.createRadialGradient(600, 375, 0, 600, 375, 720); glow.addColorStop(0, 'rgba(223,234,255,.9)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
    const cell = 28.5;
    for (let i = 0, x = 30; x <= w; i++, x += cell) { c.strokeStyle = i % 5 ? 'rgba(31,107,255,.16)' : 'rgba(31,107,255,.42)'; c.lineWidth = i % 5 ? 1 : 1.6; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let i = 0, y = 30; y <= h; i++, y += cell) { c.strokeStyle = i % 5 ? 'rgba(31,107,255,.16)' : 'rgba(31,107,255,.42)'; c.lineWidth = i % 5 ? 1 : 1.6; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    for (let x = 30 - cell; x > 0; x -= cell) { c.strokeStyle = 'rgba(31,107,255,.16)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 30 - cell; y > 0; y -= cell) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    const tint = board.surface === 'indoor' ? 'rgba(173,136,89,.12)' : board.surface === 'synthetic' ? 'rgba(40,170,100,.13)' : 'rgba(40,170,100,.06)';
    const area = fieldRect(board), fx = area ? area.x : 30, fy = area ? area.y : 30, fw = area ? area.w : 1140, fh = area ? area.h : 690;
    const shape = area ? area.shape : 'rect';
    // Feuille vierge : seulement le quadrillage, les zones tracées font le terrain.
    if (!board.blank) {
      c.beginPath();
      if (shape === 'round') c.ellipse(fx + fw / 2, fy + fh / 2, fw / 2, fh / 2, 0, 0, Math.PI * 2);
      else if (shape === 'rounded' && c.roundRect) c.roundRect(fx, fy, fw, fh, Math.min(fw, fh) * .22);
      else c.rect(fx, fy, fw, fh);
      c.fillStyle = tint; c.fill(); c.strokeStyle = NAVY; c.lineWidth = 4; c.stroke();
    }
    // Lignes et découpages suivent le cadre quand le terrain a une taille choisie.
    c.save(); if (area) { c.translate(fx, fy); c.scale(fw / 1140, fh / 690); c.translate(-30, -30); }
    if (board.lines) {
      c.save(); c.strokeStyle = 'rgba(13,27,54,.55)'; c.fillStyle = 'rgba(13,27,54,.55)'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(600, 30); c.lineTo(600, 720); c.stroke(); c.beginPath(); c.arc(600, 375, 90, 0, Math.PI * 2); c.stroke();
      for (const right of [false, true]) {
        const x = right ? 1170 : 30, dir = right ? -1 : 1;
        c.strokeRect(right ? 1005 : 30, 177, 165, 396); c.strokeRect(right ? 1115 : 30, 285, 55, 180);
        c.beginPath(); c.arc(x + dir * 112, 375, 3, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(x + dir * 112, 375, 90, right ? Math.PI - .94 : -.94, right ? Math.PI + .94 : .94); c.stroke();
      }
      c.beginPath(); c.arc(600, 375, 3, 0, Math.PI * 2); c.fill(); c.restore();
    }
    c.save(); c.strokeStyle = BLUE_LINE; c.lineWidth = 2; c.setLineDash([10, 8]);
    const cuts = board.zoning === 'halfspaces' ? [20, 40, 60, 80] : board.zoning === 'corridors' ? [33.33, 66.67] : [];
    for (const y of cuts) { c.beginPath(); c.moveTo(30, y * 7.5); c.lineTo(1170, y * 7.5); c.stroke(); }
    if (board.zoning === 'thirds') for (const x of [410, 790]) { c.beginPath(); c.moveTo(x, 30); c.lineTo(x, 720); c.stroke(); }
    c.restore(); c.restore();
    if (area?.half) drawHalfPitch(c, fx, fy, fw, fh);
    // Taille du terrain écrite sur le cadre, comme sur les fiches de la Bible (jamais coupée au bord).
    if (area && !area.half) {
      const meters = (v) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v) + ' m';
      c.font = '700 22px ui-monospace, Menlo, monospace';
      for (const [text, x, y] of [[meters(area.length), fx + fw / 2, portrait ? Math.max(fy, 44) : fy], [meters(area.width), portrait ? fx : Math.max(fx, 48), fy + fh / 2]]) {
        const len = c.measureText(text).width + 16;
        upright(c, portrait, x, y, () => {
          c.fillStyle = '#ffffff'; c.fillRect(-len / 2, -14, len, 28);
          c.fillStyle = NAVY; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 1);
        });
      }
    }
    // Zones posées comme matériel (anciens schémas).
    for (const o of objects.filter((o) => o.type === 'zone')) { c.save(); c.translate(o.x * 12, o.y * 7.5); c.rotate(o.rotation * Math.PI / 180); c.scale(o.scale, o.scale); exerciseEquipmentArt(c, o); c.restore(); }
    // Zones tracées : bleu pointillé comme la Bible, coupelles jaunes sur le bord.
    const drawings = board.drawings || [];
    const live = typeof exerciseDraft !== 'undefined' ? exerciseDraft : null;
    const extraIndex = pendingKind && live && board !== live && drawings.length === (live.drawings || []).length + 1 ? drawings.length - 1 : -1;
    let zoneNumber = 0;
    const pendingZoneIndex = window.cruzaLabPendingZone && live && board !== live && drawings.length === (live.drawings || []).length + 1 && drawings.at(-1)?.type === 'zone' ? drawings.length - 1 : -1;
    for (const [index, raw] of drawings.entries()) {
      if (raw.type !== 'zone') continue;
      const d = index === pendingZoneIndex && !raw.shape ? { ...raw, shape: window.cruzaLabPendingZone } : raw;
      zoneNumber++;
      const x = d.x * 12, y = d.y * 7.5, xx = d.xx * 12, yy = d.yy * 7.5, outline = zoneOutline(d);
      const zc = HEX.test(d.color || '') ? d.color : null;
      c.save(); c.fillStyle = zc ? rgba(zc, .1) : 'rgba(31,107,255,.08)'; c.strokeStyle = zc || BLUE_LINE; c.lineWidth = 3;
      if (outline) {
        c.beginPath(); outline.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath();
        c.fill(); c.setLineDash([12, 9]); c.stroke(); c.setLineDash([]);
        for (const [px, py] of conesOnOutline(outline, d.cones || 0)) { c.save(); c.translate(px, py); drawLabToken(c, { type: 'disc', scale: S }); c.restore(); }
      } else {
        c.fillRect(x, y, xx - x, yy - y);
        c.setLineDash([12, 9]); c.strokeRect(x, y, xx - x, yy - y); c.setLineDash([]);
        const corners = [[x, y], [xx, y], [xx, yy], [x, yy]], perSide = (d.cones || 0) / 4;
        for (let i = 0; i < 4; i++) {
          const [a, b] = corners[i], [u, v] = corners[(i + 1) % 4];
          for (let j = 0; j < perSide; j++) { c.save(); c.translate(a + (u - a) * j / perSide, b + (v - b) * j / perSide); drawLabToken(c, { type: 'disc', scale: S }); c.restore(); }
        }
      }
      // Zone choisie : poignées bleues aux coins pour l'agrandir (par-dessus les coupelles).
      if (board === live && d === window.cruzaLabZoneSelection) {
        if (outline) { c.save(); c.strokeStyle = 'rgba(31,107,255,.45)'; c.lineWidth = 1.5; c.setLineDash([4, 6]); c.strokeRect(x, y, xx - x, yy - y); c.restore(); }
        c.fillStyle = BLUE_LINE; c.strokeStyle = '#fff'; c.lineWidth = 4;
        for (const [hx, hy] of [[x, y], [xx, y], [xx, yy], [x, yy]]) { c.beginPath(); c.arc(hx, hy, 15, 0, Math.PI * 2); c.fill(); c.stroke(); }
      }
      const dimensions = typeof exerciseZoneDimensions === 'function' ? exerciseZoneDimensions(d, true) : '';
      const inset = portrait ? 0 : board.view === 'half' ? 600 : board.view === 'area' ? 876 : 0;
      if (dimensions && Math.max(x, xx) >= inset) {
        const label = 'Zone ' + zoneNumber + ' · ' + dimensions;
        c.font = '600 22px ui-monospace, Menlo, monospace'; const len = c.measureText(label).width + 20;
        const mx = Math.max(inset + len / 2, Math.min(1200 - len / 2, (x + xx) / 2)), my = Math.max(24, Math.min(y, yy) - 2);
        upright(c, portrait, portrait ? (x + xx) / 2 : mx, my, () => {
          c.fillStyle = '#ffffff'; c.fillRect(-len / 2, -15, len, 30);
          c.fillStyle = BLUE_TEXT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, 1);
        });
      }
      c.restore();
    }
    // Trajets entre deux images (anciens exercices animés).
    if (previous) for (const o of objects) {
      const a = previous.find((p) => p.id === o.id); if (!a || Math.hypot(a.x - o.x, a.y - o.y) < 1) continue;
      drawArrow(c, { x: a.x, y: a.y, xx: o.x, yy: o.y }, 'run');
    }
    drawings.forEach((d, i) => {
      if (d.type === 'zone') return;
      if (d.type === 'text') {
        upright(c, portrait, d.x * 12, d.y * 7.5, () => {
          c.font = '600 ' + Math.round(24 * Math.max(.7, S)) + 'px system-ui, Arial, sans-serif'; c.textBaseline = 'middle'; c.lineJoin = 'round';
          c.strokeStyle = d.color === '#ffffff' ? NAVY : '#fff'; c.lineWidth = 6; c.strokeText(d.text, 0, 0); c.fillStyle = HEX.test(d.color || '') ? d.color : NAVY; c.fillText(d.text, 0, 0);
        });
        return;
      }
      drawArrow(c, d, i === extraIndex ? pendingKind : d.type, S);
    });
    for (const o of objects.filter((o) => o.type !== 'zone')) {
      c.save(); c.translate(o.x * 12, o.y * 7.5); drawLabToken(c, sized(o), portrait); c.restore();
      if (o.label && (board.showNumbers !== false || !['blue', 'red', 'keeper'].includes(o.type) || !/^[0-9]+$/.test(o.label))) labNumber(c, sized(o), portrait);
    }
    // Vues réduites (demi-terrain, surface) : même recadrage que l'ancien éditeur.
    if (board.view && board.view !== 'full' && !portrait) {
      const copy = document.createElement('canvas'); copy.width = canvas.width; copy.height = canvas.height; copy.getContext('2d').drawImage(canvas, 0, 0);
      c.setTransform(1, 0, 0, 1, 0, 0); const start = board.view === 'half' ? .5 : .73;
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.drawImage(copy, canvas.width * start, 0, canvas.width * (1 - start), canvas.height, 0, 0, canvas.width, canvas.height);
    }
  };
})();
