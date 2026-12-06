// Eleven primary sections; authored text stays visible, with continuation slides when needed.
(() => {
  const NAVY = "0B192C",
    BLUE = "0055A5",
    RED = "E31B23",
    WHITE = "FFFFFF",
    MUTED = "526780";
  const deckOrder = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const phaseStyle = {
    defensive: { color: "E31B23", kicker: "SANS LE BALLON" },
    offDef: { color: "B45309", kicker: "À LA PERTE DU BALLON" },
    offensive: { color: "0055A5", kicker: "AVEC LE BALLON" },
    defOff: { color: "247342", kicker: "À LA RÉCUPÉRATION DU BALLON" },
  };
  const phases = {
    defensive: { slide: 6, title: "Animation Défensive", field: "defensive" },
    offDef: {
      slide: 7,
      title: "Transition OFF / DEF",
      field: "transitionOffDef",
    },
    offensive: { slide: 8, title: "Animation Offensive", field: "offensive" },
    defOff: {
      slide: 9,
      title: "Transition DEF / OFF",
      field: "transitionDefOff",
    },
    // CPA : animations et exercices affichés sur la slide 10, sous le texte de chaque colonne (2 au plus).
    setPiecesFor: { slide: 10, title: "CPA Offensif", field: "setPiecesFor", cpa: true },
    setPiecesAgainst: { slide: 10, title: "CPA Défensif", field: "setPiecesAgainst", cpa: true },
  };
  const fields = {
    round: "Journée de championnat",
    venue: "Lieu du match",
    contextObjective: "Objectifs du contexte",
    contextDynamics: "Dynamique du groupe",
    lastMatch: "Dernier match",
    trainingWeek: "Semaine d’entraînement",
    opponentStrengths: "Forces adverses",
    opponentWeaknesses: "Faiblesses adverses",
    opponentAnimation: "Animation adverse",
    transitionOffDef: "Transition OFF / DEF · À la perte",
    transitionDefOff: "Transition DEF / OFF · À la récupération",
    setPiecesFor: "CPA offensifs",
    setPiecesAgainst: "CPA défensifs",
    closingMessage: "Mot d’ordre final",
  };
  const beforeValid = validMatchPreparation;
  validMatchPreparation = function (plan) {
    return (
      beforeValid(plan) &&
      (!plan ||
        Object.keys(fields).every(
          (k) =>
            plan[k] === undefined ||
            (typeof plan[k] === "string" && plan[k].length <= 4000),
        ))
    );
  };
  let fontPromise;
  function presentationFonts(){
    return fontPromise ||= Promise.all([
      new FontFace('Montserrat','url(assets/fonts/montserrat/Montserrat-Italic.ttf)',{style:'italic',weight:'100 900'}),
      new FontFace('Calistoga','url(assets/fonts/calistoga/Calistoga-Regular.ttf)'),
    ].map(async font=>document.fonts.add(await font.load()))).catch(error=>{fontPromise=null;throw error;});
  }
  let logoPromise;
  function logo() {
    return (
      logoPromise ||
      (logoPromise = (async () => {
        const image = new Image();
        image.src = "assets/causerie-logo.jpeg";
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 400;
        const c = canvas.getContext("2d");
        c.beginPath();
        c.arc(200, 200, 199, 0, Math.PI * 2);
        c.clip();
        c.drawImage(image, 0, 0, 400, 400);
        return canvas.toDataURL("image/png");
      })().catch(() => {
        logoPromise = null;
        throw Error(
          "Le logo du club ne peut pas être chargé. Réessayez après avoir vérifié la connexion.",
        );
      }))
    );
  }
  async function build(pptx, snapshot, style, { pitchImage, onProgress }) {
    await presentationFonts();
    const board = snapshot.board,
      p = board.matchPreparation || {},
      S = pptx.ShapeType;
    const [photos, crest] = await Promise.all([
      window.causerieExportPhotos
        ? causerieExportPhotos.resolve(snapshot.photos)
        : {},
      logo(),
    ]);
    pptx.theme = {
      headFontFace: "Montserrat",
      bodyFontFace: "Calistoga",
      lang: "fr-FR",
    };
    const angularPhotos = {};
    for (const n of [3, 4, 5, 10]) if (photos[n]) {
      const image = new Image(); image.src = photos[n].portrait; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = 520; canvas.height = 1100;
      const c = canvas.getContext("2d");
      c.beginPath();c.moveTo(125,0);c.lineTo(520,0);c.lineTo(395,1100);c.lineTo(0,1100);c.closePath();c.clip();
      const scale = Math.max(520 / image.naturalWidth, 1100 / image.naturalHeight);
      c.drawImage(image, (520-image.naturalWidth*scale)/2, (1100-image.naturalHeight*scale)/2, image.naturalWidth*scale, image.naturalHeight*scale);
      angularPhotos[n] = canvas.toDataURL("image/png");
    }
    const slides = [],
      hosts = [],
      exerciseHosts = [],
      primarySlides = new Map(), continuationSlides = new Map(), contentNumbers = new WeakMap(), darkSlides = new WeakSet(), overflowJobs = [];
    let authoredFieldId=0;
    // Parties que le coach a décidé de ne pas afficher dans la causerie (clés séparées par des virgules).
    const hiddenKeys = new Set(String(p.hiddenSlides || "").split(",").map(t => t.trim()).filter(Boolean));
    let groupSlide = null;
    const text = (slide, value, x, y, w, h, size = 20, extra = {}) => {
      if (!String(value || "").trim()) return;
      slide.addText(String(value), {
        x,
        y,
        w,
        h,
        fontFace: darkSlides.has(slide) ? "Montserrat" : "Calistoga",
        bold: darkSlides.has(slide),
        italic: darkSlides.has(slide),
        fontSize: size,
        color: NAVY,
        margin: 0,
        valign: "top",
        fit: "shrink",
        paraSpaceAfterPt: 8,
        ...extra,
        ...((extra.fontFace || (darkSlides.has(slide) ? "Montserrat" : "Calistoga")) === "Calistoga" ? {bold:false,italic:false} : {}),
      });
    };
    const rect = (slide, x, y, w, h, color) =>
      slide.addShape(S.rect, {
        x,
        y,
        w,
        h,
        line: { transparency: 100 },
        fill: { color },
      });
    const heading = (slide, value, x, y, w, h, size = 30, extra = {}) =>
      text(slide, value, x, y, w, h, size, {
        fontFace: "Montserrat",
        italic: true,
        bold: true,
        ...extra,
      });
    const line = (slide, x, y, w, color = "DCE5EF") =>
      rect(slide, x, y, w, 0.012, color);
    function base(
      title,
      n,
      { dark = false, accent = BLUE, kicker = "LE MATCH", photo = false, bare = false, continuation = false } = {},
    ) {
      const slide = pptx.addSlide();
      slides.push(slide);
      contentNumbers.set(slide, n);
      if (dark) darkSlides.add(slide);
      if (continuation) {
        if (!continuationSlides.has(n)) continuationSlides.set(n, []);
        continuationSlides.get(n).push(slide);
      } else primarySlides.set(n, slide);
      slide.background = { color: dark ? BLUE : WHITE };
      if (bare) return slide;
      // Shared club signature: royal blue covers, light editorial headers,
      // with a clean lower edge and no repeated footer.
      if (dark) {
        rect(slide, 0, 0, 0.14, 7.5, WHITE);
      } else {
        rect(slide, 0, 0, 13.333333, 0.045, BLUE);
        for (let i = 0; i < 3; i++) slide.addShape(S.chevron, {
          x: 0.65 + i * 0.29, y: 0.43, w: 0.24, h: 0.25,
          fill: { color: accent }, line: { transparency: 100 },
          objectName: "club-reference-chevron-" + n + "-" + i,
        });
      }
      if (dark && photos[n]) {
        slide.addImage({
          data: photos[n].portrait,
          x: 8.9,
          y: 0,
          w: 4.433333,
          h: 7.5,
          objectName: "club-photo-" + n,
        });
        rect(slide, 8.76, 0, 0.06, 7.5, WHITE);
        rect(slide, 8.82, 0, 0.08, 7.5, RED);
      }
      if (photo && angularPhotos[n]) {
        slide.addShape(S.rtTriangle, {
          x: 0, y: 3.8, w: 2.85, h: 3.7,
          fill: { color: BLUE }, line: { transparency: 100 },
          objectName: "club-reference-angle-" + n,
        });
        slide.addImage({ data: angularPhotos[n], x: 0.15, y: 1.72, w: 2.7, h: 5.55,
          objectName: "personal-photo-" + n });
      }
      if (dark) rect(slide, 0.65, 0.46, 0.08, 0.27, accent);
      text(slide, kicker, dark ? 0.86 : 1.66, 0.48, 9, 0.23, 10, {
        fontFace: "Montserrat", bold: true, italic: true, charSpacing: 1.6, color: dark ? "D7E3F1" : accent,
      });
      if (!dark)
        heading(slide, title, 0.65, 0.92, 10.8, 0.55, 30, { color: accent });
      const progressWidth = 12.03, progressY = dark ? 1.35 : 1.54, progressColor = dark ? WHITE : accent;
      line(slide, 0.65, progressY + 0.02, progressWidth, dark ? "547BAD" : "DCE5EF");
      // Progress follows the presented order (deckOrder), not the content number.
      slide.addShape(S.rect,{x:0.65,y:progressY,w:progressWidth*(deckOrder.indexOf(n)+1)/11,h:0.055,line:{transparency:100},fill:{color:progressColor},objectName:'club-slide-progress-'+n});
      slide.addShape(S.ellipse, {
        x: 11.91,
        y: 0.32,
        w: 0.9,
        h: 0.9,
        line: { transparency: 100 },
        fill: { color: WHITE },
      });
      slide.addImage({
        data: crest,
        x: 11.95,
        y: 0.36,
        w: 0.82,
        h: 0.82,
        objectName: "club-logo-slide-" + n,
      });
      return slide;
    }
    function notes(slide, values) {
      slide.addNotes(
        Array.isArray(values)
          ? values.filter(Boolean).join("\n\n")
          : values || "",
      );
    }
    // Canva does not reliably reproduce PowerPoint auto-shrink or presenter notes.
    // Fit visible text at a readable size and paginate the exact remainder, losslessly.
    function flowText(page, value, x, y, w, h, {size=21,minSize=16,label="Texte du coach",...extra}={}) {
      value=String(value || "");if(!value.trim())return;
      const fieldId="causerie-authored-"+(++authoredFieldId);
      let fontSize=size,pages=[];
      const paginate=size=>causerieExport.textPages(value,{fontSize:size,fontFace:extra.fontFace||"Calistoga",width:Math.max(.4,w-.12),maxRows:Math.max(1,Math.floor((h*72-5)/(size*1.25)))});
      for(;fontSize>=minSize;fontSize--){pages=paginate(fontSize);if(pages.length<=1)break;}
      if(fontSize<minSize){fontSize=minSize;pages=paginate(fontSize);}
      text(page,pages[0],x,y,w,h,fontSize,{paraSpaceAfterPt:0,...extra,objectName:fieldId});
      if(pages.length>1)overflowJobs.push({n:contentNumbers.get(page),label,id:fieldId,value:pages.slice(1).join("")});
    }
    // Texte du coach mis en valeur : une idée par ligne (ou par phrase si tout est écrit d'un bloc),
    // chacune dans un encadré avec une barre de couleur. Si ça ne tient pas lisiblement,
    // on retombe sur le texte brut paginé (flowText), qui ne perd aucun caractère.
    const tint = (hex, k) => { const n = parseInt(hex, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(c => Math.round(c + (255 - c) * k).toString(16).padStart(2, "0")).join("").toUpperCase(); };
    // Une idée = { text, subs } : les lignes qui commencent par « - » (ou sont décalées) sont ses détails.
    function ideaItems(value) {
      const ideas = [];
      for (const raw of String(value || "").replace(/\r/g, "").split("\n")) {
        if (!raw.trim()) continue;
        const isSub = /^\s*[-–•]\s+|^\s{2,}\S/.test(raw) && ideas.length;
        const text = raw.replace(/^\s*(?:[-–—•·▪►>*]+|\d+[.)])\s+/, "").trim();
        if (!text) continue;
        if (isSub) ideas[ideas.length - 1].subs.push(text); else ideas.push({ text, subs: [] });
      }
      if (ideas.length !== 1 || ideas[0].subs.length) return ideas;
      const single = ideas[0].text;
      const sentences = single.split(/(?<=[.!?;])\s+(?=[A-ZÀ-ÖØ-Ý0-9«"])/).map(l => l.trim()).filter(Boolean);
      if (sentences.length > 1) return sentences.map(text => ({ text, subs: [] }));
      // Une seule longue phrase avec plusieurs idées séparées par des virgules : une idée par ligne.
      const parts = single.split(/\s*[,;]\s+/).map(l => l.trim()).filter(Boolean);
      return single.length > 90 && parts.length >= 3 ? parts.map(l => ({ text: l[0].toUpperCase() + l.slice(1), subs: [] })) : ideas;
    }
    function richText(slide, value, x, y, w, h, { accent = BLUE, label = "Texte du coach", size = 22, minSize = 15, numbered = false, merge = true, list = false, style = "cards" } = {}) {
      value = String(value || "");
      if (!value.trim()) return;
      let items = ideaItems(value), n = items.length;
      const gap = 0.18, ctx = document.createElement("canvas").getContext("2d");
      // Ombre simulée par un second rectangle gris décalé : pas d'effet d'ombre OOXML (risque de fichier « à réparer »).
      const card = (cx, cy, cw, ch) => {
        slide.addShape(S.rect, { x: cx + 0.03, y: cy + 0.05, w: cw, h: ch, fill: { color: "E3EAF3" }, line: { transparency: 100 } });
        slide.addShape(S.rect, { x: cx, y: cy, w: cw, h: ch, fill: { color: WHITE }, line: { color: "DCE5EF", width: 1 } });
      };
      // Marqueur de la charte du club : trois chevrons (comme dans l'en-tête).
      const chevrons = (cx, cy, count = 3, k = 1) => { for (let c = 0; c < count; c++) slide.addShape(S.chevron, { x: cx + c * 0.2 * k, y: cy, w: 0.17 * k, h: 0.2 * k, fill: { color: accent }, line: { transparency: 100 } }); };
      const chip = (cx, cy, d, num) => {
        slide.addShape(S.ellipse, { x: cx, y: cy, w: d, h: d, fill: { color: accent }, line: { transparency: 100 } });
        slide.addText(String(num), { x: cx, y: cy, w: d, h: d, fontFace: "Montserrat", bold: true, italic: true, fontSize: Math.round(d * 30), color: WHITE, align: "center", valign: "middle", margin: 0, fit: "none" });
      };
      // « Corner : schéma… » → le début est en gras et en couleur, sur sa propre ligne.
      // Un paragraphe = un seul bloc de texte : pptxgenjs écrit un en-tête de paragraphe par morceau
      // et PowerPoint signale alors un fichier à réparer.
      const LEAD = /^([^:]{2,28}):\s+(.+)$/s;
      const subSize = fs => Math.max(14, Math.round(fs * 0.68));
      const runsFor = (item, fs) => {
        const m = LEAD.exec(item.text), more = item.subs.length > 0, out = [];
        if (m) out.push({ text: m[1], options: { color: accent, breakLine: true } }, { text: m[2], options: { color: NAVY, breakLine: more } });
        else out.push({ text: item.text, options: { color: accent, breakLine: more } });
        // Les détails : texte plus petit, normal, sur leurs propres lignes sous l'idée.
        item.subs.forEach((t, k) => out.push({ text: "– " + t, options: { color: NAVY, bold: false, italic: false, fontSize: subSize(fs), breakLine: k < item.subs.length - 1 } }));
        return out;
      };
      const wrap = (item, fs, room) => {
        ctx.font = "italic bold " + fs + "pt Montserrat";
        let lines = 1, row = "";
        for (const word of item.split(/\s+/)) {
          if (ctx.measureText(word).width > room * 72 * 0.9) lines += 100;
          const next = row ? row + " " + word : word;
          if (row && ctx.measureText(next).width > room * 72 * 0.86) { lines++; row = word; } else row = next;
        }
        return lines;
      };
      const heightOf = (item, fs, room) => {
        const m = LEAD.exec(item.text), main = m ? 1 + wrap(m[2], fs, room) : wrap(item.text, fs, room), sf = subSize(fs);
        const subs = item.subs.reduce((a, t) => a + wrap("– " + t, sf, room), 0);
        return (main * fs + subs * sf) * 1.25 / 72 + (item.subs.length ? 0.08 : 0);
      };
      // Style « liste » (sans encadré par idée) : texte large, chevron de la phase, filets fins.
      // Une seule idée courte (ex. le nom de l'adversaire) : grande bannière centrée, jamais un petit coin vide.
      if (style === "bullets") {
        const room = w - 0.62, lineH = f => f * 1.25 / 72;
        const hero = n === 1 && items[0].text.length <= 70 && !items[0].subs.length;
        let f = hero ? 46 : n <= 2 ? 32 : n <= 4 ? 30 : Math.min(size, 26);
        const hs2 = fz => items.map(t => heightOf(t, fz, room) + 0.34);
        // Bannière : la taille suit la longueur du titre, pour que tout le texte reste dans le cadre clair.
        if (hero) while (f > minSize && heightOf(items[0], f, room) + 0.34 > Math.min(h, 3.0)) f--;
        let hh = hs2(f);
        while (f > minSize && hh.reduce((a, b) => a + b, 0) + 0.1 * (n - 1) > h) { f--; hh = hs2(f); }
        if (hh.reduce((a, b) => a + b, 0) + 0.1 * (n - 1) <= h && n <= 8) {
          const cap = hero ? Math.min(h, 3.0) : n === 1 ? Math.min(h, 2.2) : n === 2 ? 1.8 : 1.2;
          const slot = Math.min(cap, (h - 0.1 * (n - 1)) / n);
          // Le cadre de la bannière prend la hauteur réelle du texte (jamais moins que la place prévue).
          const heroH = hero ? Math.min(h, Math.max(slot, hh[0])) : 0;
          let cy = y + (hero ? (h - heroH) / 2 : n * slot + 0.1 * (n - 1) < h && n === 1 ? (h - slot) / 2 : 0);
          if (hero) {
            slide.addShape(S.rect, { x, y: cy, w, h: heroH, fill: { color: tint(accent, 0.9) }, line: { transparency: 100 } });
            slide.addShape(S.rect, { x, y: cy, w: 0.12, h: heroH, fill: { color: accent }, line: { transparency: 100 } });
          }
          items.forEach((item, k) => {
            const ch = hero ? heroH : Math.max(hh[k], slot), top = cy;
            if (!hero) {
              chevrons(x, top + ch / 2 - 0.14, 1, 1.4);
              if (k < n - 1) slide.addShape(S.rect, { x, y: top + ch + 0.05, w, h: 0.012, fill: { color: "DCE5EF" }, line: { transparency: 100 } });
            }
            slide.addText(runsFor(item, f), { x: x + (hero ? 0.4 : 0.5), y: top, w: w - (hero ? 0.5 : 0.5), h: ch, fontFace: "Montserrat", bold: true, italic: true, fontSize: f, valign: "middle", margin: 0, fit: "none", paraSpaceAfterPt: 0 });
            cy += ch + 0.1;
          });
          return;
        }
      }
      const longest = Math.max(...items.map(t => t.text.length)), avg = items.reduce((a, t) => a + t.text.length, 0) / n, hasSubs = items.some(t => t.subs.length);
      // 1) Idées courtes : des tuiles côte à côte (grille), grandes et lisibles.
      const grid = { 1: [1, 1], 2: [2, 1], 3: [3, 1], 4: [2, 2], 5: [3, 2], 6: [3, 2] }[n];
      if (!list && !hasSubs && grid && w >= 6 && avg <= 60 && longest <= 90) {
        const [cols, rows] = grid, tw = (w - gap * (cols - 1)) / cols, th = Math.min((h - gap * (rows - 1)) / rows, rows === 1 ? 3.6 : 2.5);
        const innerW = tw - 0.6, innerH = th - 0.95;
        let fs = n === 1 ? 44 : n <= 3 ? 34 : 28;
        const need = f => Math.max(...items.map(t => heightOf(t, f, innerW)));
        while (fs > minSize + 4 && need(fs) > innerH) fs--;
        if (need(fs) <= innerH) {
          const top = y + (rows === 1 ? Math.max(0, (h - th) / 2) : 0);
          items.forEach((item, k) => {
            const cx = x + (k % cols) * (tw + gap), cy = top + Math.floor(k / cols) * (th + gap);
            card(cx, cy, tw, th);
            slide.addShape(S.rect, { x: cx, y: cy, w: tw, h: 0.1, fill: { color: accent }, line: { transparency: 100 } });
            if (numbered) chip(cx + 0.3, cy + 0.26, 0.5, k + 1); else chevrons(cx + 0.3, cy + 0.34);
            slide.addText(runsFor(item, fs), { x: cx + 0.3, y: cy + 0.9, w: innerW, h: th - 1.05, fontFace: "Montserrat", bold: true, italic: true, fontSize: fs, valign: "middle", margin: 0, fit: "none", paraSpaceAfterPt: 0 });
          });
          return;
        }
      }
      // 2) Sinon : lignes empilées (une carte par idée), avec le même marqueur à gauche.
      const wide = w >= 6, left = numbered && n > 1 ? 1.15 : wide ? 1.1 : 0.38, innerW = w - left - 0.28;
      const heights = fs => items.map(item => heightOf(item, fs, innerW) + 0.34);
      const fit = () => {
        let f = n <= 2 ? Math.max(size, 34) : n <= 4 ? Math.max(size, 28) : size, hh = heights(f);
        while (f > minSize && hh.reduce((a, b) => a + b, 0) + gap * (n - 1) > h) { f--; hh = heights(f); }
        return [f, hh, hh.reduce((a, b) => a + b, 0) + gap * (n - 1)];
      };
      let [fs, hs, total] = fit();
      // Trop d'idées pour la place : un seul encadré avec tout le texte.
      if (merge && n > 1 && (n > 7 || total > h)) { items = [{ text: items.map(i => [i.text, ...i.subs].join(" ")).join(" "), subs: [] }]; n = 1; [fs, hs, total] = fit(); }
      if (n > 7 || total > h) {
        // Vraiment trop long : un grand encadré avec le texte brut paginé (aucun caractère perdu).
        card(x, y, w, h);
        slide.addShape(S.rect, { x, y, w: 0.1, h, fill: { color: accent }, line: { transparency: 100 } });
        return flowText(slide, value, x + 0.35, y + 0.14, w - 0.6, h - 0.28, { size: Math.min(size, 20), minSize, label, color: accent, fontFace: "Montserrat", bold: true, italic: true });
      }
      const each = Math.min(n === 1 ? Math.min(h, 2.6) : n === 2 ? 2.0 : n === 3 ? 1.6 : 1.35, (h - gap * (n - 1)) / n);
      let cy = y;
      items.forEach((item, k) => {
        const ch = Math.max(hs[k], each);
        card(x, cy, w, ch);
        slide.addShape(S.rect, { x, y: cy, w: 0.1, h: ch, fill: { color: accent }, line: { transparency: 100 } });
        if (numbered && n > 1) chip(x + 0.28, cy + (ch - Math.min(0.66, ch - 0.2)) / 2, Math.min(0.66, ch - 0.2), k + 1);
        else if (wide) chevrons(x + 0.32, cy + ch / 2 - 0.1);
        slide.addText(runsFor(item, fs), { x: x + left, y: cy, w: innerW, h: ch, fontFace: "Montserrat", bold: true, italic: true, fontSize: fs, valign: "middle", margin: 0, fit: "none", paraSpaceAfterPt: 0 });
        cy += ch + gap;
      });
    }
    function block(slide, label, value, x, y, w, h, { accent = BLUE } = {}) {
      // Bandeau coloré avec le titre de la rubrique, puis le texte en liste (sans encadré par idée).
      rect(slide, x, y, w, 0.44, accent);
      text(slide, label.toUpperCase(), x + 0.2, y, w - 0.3, 0.44, 12, {
        fontFace: "Montserrat", bold: true, italic: true, charSpacing: 1.1, color: WHITE, valign: "middle", fit: "none",
      });
      richText(slide,value,x,y+.62,w,h-.62,{size:22,label,accent,style:"bullets"});
    }
    function bodyFrame(n, photo = !!photos[n]) {
      return photo ? { x: 3.35, w: 9.33 } : { x: 0.65, w: 12.03 };
    }
    let slide = base("Infos match", 1, {
      dark: true,
      accent: RED,
      kicker: clubDisplayNameUpper() + " · AVANT-MATCH",
    });
    text(
      slide,
      String(p.title || "NOTRE RENDEZ-VOUS").toUpperCase(),
      0.8,
      1.7,
      7.3,
      0.38,
      13,
      { bold: true, charSpacing: 1.8, color: WHITE },
    );
    heading(
      slide,
      p.match || board.title || board.team,
      0.8,
      2.35,
      photos[1] ? 7.3 : 11.5,
      1.7,
      38,
      { color: WHITE },
    );
    const dateLabel = p.date
      ? new Intl.DateTimeFormat("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(p.date + "T12:00:00Z"))
      : "";
    line(slide, 0.8, 4.55, 1.1, RED);
    text(
      slide,
      [p.round, dateLabel].filter(Boolean).join(" · "),
      0.8,
      4.9,
      7.3,
      0.65,
      18,
      { color: "D7E3F1", bold: true },
    );
    flowText(slide, p.venue, 0.8, 5.7, 7.3, 0.5, {size:16,label:"Lieu du match",
      color: "D7E3F1", bold: true,
    });
    notes(slide, [
      ...causerieExport.collect(board).map((f) => f.label + " : " + f.value),
      ...Object.entries(fields)
        .filter(([key]) => p[key])
        .map(([key, label]) => label + " : " + p[key]),
    ]);
    slide = base("La composition d’équipe", 2, { kicker: "NOTRE ÉQUIPE" });
    const pitch = await pitchImage(
      { ...board, benchVisible: false, lanes: false },
      true,
      { nameScale: 1.18, nameWeight: "bold", portraits: true },
    );
    slide.addImage({
      data: pitch.data,
      x: 0.65,
      y: 1.75,
      w: 9.05,
      h: 5.09,
      objectName: "match-composition",
    });
    const sidebarY = photos[2] ? 3.15 : 1.9;
    if (photos[2]) slide.addImage({data:photos[2].landscape,x:10.05,y:1.75,w:2.62,h:1.24});
    const system = board.formation ? "1-" + board.formation : "";
    text(slide,"SYSTÈME DE JEU",10.05,sidebarY,2.62,.25,10,{fontFace:"Montserrat",bold:true,color:MUTED,charSpacing:1});
    heading(slide,system,10.05,sidebarY+.32,2.62,.57,32,{color:BLUE});
    line(slide,10.05,sidebarY+1.02,2.62,BLUE);
    text(slide,"IMPACTEURS / FINISSEURS",10.05,sidebarY+1.18,2.62,.24,10,{fontFace:"Montserrat",bold:true,color:BLUE});
    const bench = board.players.filter(player=>player.role==="sub");
    const benchY = sidebarY + 1.56;
    if (bench.length <= Math.floor((6.95-benchY)/.4)) {
      bench.forEach((player,i)=>{
        const y=benchY+i*.4;
        rect(slide,10.05,y,.34,.27,"E7F0FA");
        text(slide,player.number,10.05,y+.025,.34,.22,10,{fontFace:"Montserrat",bold:true,color:BLUE,align:"center"});
        text(slide,player.displayName||player.name,10.53,y,2.14,.29,15,{color:NAVY});
        if(i<bench.length-1)line(slide,10.05,y+.33,2.62);
      });
    } else {
      flowText(slide,bench.map(player=>[player.number,player.displayName||player.name].filter(Boolean).join(" · ")).join("\n"),
        10.05,benchY,2.62,Math.max(.5,6.95-benchY),{size:17,minSize:13,label:"Impacteurs / finisseurs",color:NAVY});
    }
    notes(
      slide,
      board.players.map(
        (player) =>
          (player.role === "sub" ? "Impacteur / Finisseur" : "Titulaire") +
          " · " +
          player.number +
          " · " +
          player.name,
      ),
    );
    // Context and opponent are authored prose, not names or two-bullet excerpts.
    // Keep every supplied point in the exported slide, not only in presenter notes.
    function informationPage(title, n, kicker, sections) {
      const filled = sections.filter(section => String(section.value || "").trim());
      const count = filled.reduce((sum, section) => sum + String(section.value).length, 0);
      const withPhoto = !!photos[n] && count <= 650;
      const page = base(title, n, { kicker, photo: withPhoto });
      const frame = bodyFrame(n, withPhoto), width = frame.w;
      const primary = filled.find(section => section.primary);
      const secondary = filled.filter(section => section !== primary);
      const panel = (section, x, y, w, h) => block(page, section.label, section.value, x, y, w, h, { accent: section.accent || BLUE });
      const shortPrimary = primary && !/\n/.test(String(primary.value).trim()) && String(primary.value).trim().length <= 70;
      if (shortPrimary && secondary.length) {
        // Peu de texte principal (ex. le nom de l'adversaire) : grande bannière, puis les autres rubriques en colonnes.
        panel(primary, frame.x, 1.85, width, 1.75);
        const gap = 0.3, cw = (width - gap * (secondary.length - 1)) / secondary.length;
        secondary.forEach((section, index) => panel(section, frame.x + index * (cw + gap), 3.85, cw, 3.0));
      } else if (primary && secondary.length) {
        const primaryWidth = width * 0.6 - 0.2;
        panel(primary, frame.x, 1.85, primaryWidth, 4.95);
        const slot = (4.95 - (secondary.length - 1) * 0.22) / secondary.length;
        secondary.forEach((section, index) => panel(section, frame.x + 0.4 + primaryWidth, 1.85 + index * (slot + 0.22), width - primaryWidth - 0.4, slot));
      } else {
        const columns = Math.max(1, filled.length), gap = 0.35, w = (width - gap * (columns - 1)) / columns;
        filled.forEach((section, index) => panel(section, frame.x + index * (w + gap), 1.85, w, 4.95));
      }
      notes(page, sections.map(section => section.value));
      return page;
    }
    const contextLines = String(p.context || "").split(/\n/).map(line=>line.trim()).filter(Boolean);
    if (contextLines.length && contextLines.length<=5 && contextLines.every(line=>line.length<=90)) {
      slide = base("Contexte",3,{kicker:"CONTEXTE POUR CE MATCH",photo:true});
      const frame = bodyFrame(3);
      const secondary = [["Dynamique du groupe",p.contextDynamics],["Objectifs du contexte",p.contextObjective]].filter(([,value])=>String(value||"").trim());
      richText(slide,contextLines.join("\n"),frame.x,1.95,frame.w,secondary.length?3.3:4.95,{accent:BLUE,merge:false,size:26,label:"Contexte"});
      const extraWidth=(frame.w-.3*(secondary.length-1))/Math.max(1,secondary.length);
      secondary.forEach(([label,value],i)=>block(slide,label,value,frame.x+i*(extraWidth+.3),5.4,extraWidth,1.9));
      notes(slide,[p.context,p.contextDynamics,p.contextObjective]);
    } else {
      slide = informationPage("Contexte",3,"CONTEXTE POUR CE MATCH",[
        {label:"Contexte du match",value:p.context,primary:true},
        {label:"Dynamique du groupe",value:p.contextDynamics},
        {label:"Objectifs du contexte",value:p.contextObjective},
      ]);
    }
    // Dernier match + semaine d'entraînement : une seule slide à deux colonnes (suite du Contexte),
    // la dynamique du groupe restant sur la slide Contexte.
    {
      const parts = [["Dernier match", p.lastMatch, BLUE], ["Semaine d’entraînement", p.trainingWeek, "247342"]].filter(([, value]) => String(value || "").trim());
      if (parts.length && !hiddenKeys.has("group")) {
        const sheet = base("Dernier match & semaine d’entraînement", 3, { continuation: true, kicker: "OÙ EN EST LE GROUPE" });
        groupSlide = sheet;
        const gap = 0.35, cw = (12.03 - gap * (parts.length - 1)) / parts.length;
        parts.forEach(([label, value, accent], index) => block(sheet, label, value, 0.65 + index * (cw + gap), 1.85, cw, 4.95, { accent }));
        notes(sheet, parts.map(([label, value]) => label + " : " + value));
      }
    }
    slide = informationPage("Informations adversaire", 4, "LES INFORMATIONS DU COACH", [
      { label: "Informations", value: p.opponent, primary: true, accent: "B92635" },
      { label: "Forces", value: p.opponentStrengths },
      { label: "Points à exploiter", value: p.opponentWeaknesses },
      { label: "Organisation", value: p.opponentAnimation, accent: NAVY },
    ]);
    slide = base("Nos idées fortes", 5, { kicker: "NOS INGRÉDIENTS POUR CE MATCH", photo: true });
    const goalsFrame = bodyFrame(5), goals = (p.objectives || []).filter(value => String(value).trim());
    richText(slide,goals.join("\n"),goalsFrame.x,1.95,goalsFrame.w,4.95,{accent:BLUE,numbered:true,merge:false,list:true,size:28,label:"Nos idées fortes"});
    notes(slide, goals);
    for (const [key, phase] of Object.entries(phases)) {
      if (hiddenKeys.has(key) || phase.cpa) continue;
      const assigned = board.causerieSlideAnimations,
        sequences = assigned
          ? assigned[key] || []
          : key === "defensive"
            ? snapshot.demonstrations?.sequences || []
            : [],
        media = key === "defensive" ? snapshot.demonstrations?.media || [] : [];
      const choices = [
        ...sequences.map((entry) => ({ entry })),
        ...media.map((media) => ({ media })),
        ...(board.causerieSlideExercises?.[key] || []).map((exercise) => ({
          exercise,
        })),
      ];
      if (choices.length > 4)
        throw Error(
          phase.title +
            " : sélectionnez au maximum 4 situations pour garder les schémas lisibles dans les 11 rubriques.",
        );
      const instructions=choices.filter(c=>c.exercise).map(c=>{
        const custom=c.exercise.custom||{};
        return [["title","Exercice"],["goal","Objectif"],["organisation","Organisation"],["instructions","Consignes"],["material","Matériel"],["success","Réussite"]]
          .filter(([key])=>typeof custom[key]==="string"&&custom[key].trim())
          .map(([key,label])=>label+" : "+custom[key]).join("\n");
      }).filter(Boolean);
      const body = [p[phase.field] || "",...instructions].filter(Boolean).join("\n\n");
      const hasText=!!body.trim(),drawings=choices.filter(c=>!c.exercise||c.exercise.custom?.board);
      const {color,kicker}=phaseStyle[key];
      slide = base(phase.title, phase.slide, {accent:color,kicker});
      if(hasText){
        const x=drawings.length?7.26:.65, w=drawings.length?5.42:12.03;
        text(slide,"NOS PRINCIPES",x,1.86,w,.24,11,{fontFace:"Montserrat",bold:true,italic:true,color});
        line(slide,x,2.18,w,color);
        richText(slide,body,x,2.36,w,4.62,{size:30,minSize:16,label:phase.title,accent:color,style:"bullets"});
      }
      // Une animation par diapo, en grand, avec son nom au-dessus : la première sur la diapo de la phase,
      // les suivantes chacune sur sa diapo « suite ». Pas de terrain inventé quand aucun schéma n'est enregistré.
      const labelOf = choice => String(choice.exercise?.custom?.title || choice.entry?.title || choice.media?.name || "").trim();
      const place = (page, choice, stage) => {
        const ratio = choice.exercise ? 1.6 : 840 / 680, label = labelOf(choice), capH = label ? 0.45 : 0;
        const w = Math.min(stage.w, (stage.h - capH) * ratio), h = w / ratio;
        const top = stage.y + (stage.h - capH - h) / 2;
        const box = { x: stage.x + (stage.w - w) / 2, y: top + capH, w, h };
        if (label) text(page, label, box.x, top, box.w, 0.36, 16, { fontFace: "Montserrat", bold: true, italic: true, color, align: "center", valign: "middle", objectName: "phase-drawing-title-" + phase.slide });
        (choice.exercise ? exerciseHosts : hosts).push({ ...choice, slide: page, box, palette: { navy: NAVY, red: RED, blue: BLUE, accent: color } });
      };
      const fullStage = { x: .65, y: 1.8, w: 12.03, h: 5.45 };
      drawings.forEach((choice, i) => {
        if (!i) return place(slide, choice, hasText ? { x: .65, y: 1.8, w: 6.25, h: 5.2 } : fullStage);
        const page = base(phase.title, phase.slide, { accent: color, kicker, continuation: true });
        place(page, choice, fullStage);
        notes(page, [labelOf(choice)]);
      });
      notes(slide, [
        "Nos idées de jeu", body,
        ...sequences.map((e) => e.title),
        ...choices
          .filter((c) => c.exercise && !c.exercise.custom.board)
          .map((c) =>
            Object.values(c.exercise.custom)
              .filter((v) => typeof v === "string")
              .join("\n"),
          ),
      ]);
    }
    slide = base("CPA · Coups de pied arrêtés", 10, {
      kicker: "ÊTRE PRÊTS DANS LES DEUX SURFACES",
      photo: true,
    });
    const cpaFrame = bodyFrame(10), sw = cpaFrame.w,
      cpaShown = [["Offensifs", p.setPiecesFor, clubGamePhaseColors.ball, "setPiecesFor"], ["Défensifs", p.setPiecesAgainst, clubGamePhaseColors.off, "setPiecesAgainst"]].filter(c => !hiddenKeys.has(c[3])),
      sc = (sw - 0.6 * (cpaShown.length - 1)) / Math.max(1, cpaShown.length);
    cpaShown.forEach(([label, value, accent, key], index) => {
      const x = cpaFrame.x + index * (sc + 0.6),
        choices = [
          ...(board.causerieSlideAnimations?.[key] || []).map((entry) => ({ entry })),
          ...(board.causerieSlideExercises?.[key] || []).map((exercise) => ({ exercise })),
        ];
      if (choices.length > 2) throw Error(phases[key].title + " : sélectionnez au maximum 2 situations pour garder les schémas lisibles.");
      const drawings = choices.filter((c) => !c.exercise || c.exercise.custom?.board);
      if (!drawings.length) return block(slide, label, value, x, 2, sc, 3.9, { accent });
      // Texte en haut de la colonne, schémas en dessous.
      const hasText = !!String(value || "").trim();
      block(slide, label, value, x, 2, sc, hasText ? 1.75 : 0.44, { accent });
      const top = hasText ? 3.85 : 2.55, height = 6.05 - top, gap = 0.12,
        tileW = (sc - gap * (drawings.length - 1)) / drawings.length;
      drawings.forEach((choice, i) => {
        const ratio = choice.exercise ? 1.6 : 840 / 680,
          w = Math.min(tileW, height * ratio), h = w / ratio,
          box = { x: x + i * (tileW + gap) + (tileW - w) / 2, y: top + (height - h) / 2, w, h };
        (choice.exercise ? exerciseHosts : hosts).push({ ...choice, slide, box, palette: { navy: NAVY, red: RED, blue: BLUE, accent } });
      });
    });
    flowText(slide, p.specific, cpaFrame.x, 6.25, sw, 0.55, {size:16,label:"Spécificités / mise en place",
      color: MUTED,
    });
    notes(slide, [p.setPiecesFor, p.setPiecesAgainst, p.specific]);
    slide = base("Fin de causerie", 11, {
      dark: true,
      accent: RED,
      kicker: "LE MOT D’ORDRE",
    });
    text(slide, "ENSEMBLE", 0.8, 1.8, 7.3, 0.4, 13, {
      bold: true,
      color: WHITE,
      charSpacing: 2.3,
    });
    flowText(
      slide,
      p.closingMessage,
      0.8,
      2.6,
      photos[11] ? 7.3 : 11.7,
      2.8,
      {size:38,minSize:22,label:"Mot d’ordre final",fontFace:"Montserrat",bold:true,italic:true,color:WHITE},
    );
    line(slide, 0.8, 6.15, 1.1, RED);
    flowText(slide,board.notes,.8,5.3,photos[11]?7.3:11.7,.65,{size:16,label:"Consignes tactiques",color:WHITE});
    notes(slide, [p.closingMessage, board.notes]);
    const hiddenPhases = Object.keys(phases).filter(key => hiddenKeys.has(key) && !phases[key].cpa).length;
    if (primarySlides.size !== 11 - hiddenPhases) throw Error("Les 11 rubriques de la causerie doivent être présentes.");
    for(const job of overflowJobs){
      const chunks=causerieExport.textPages(job.value,{fontSize:20,width:11.9,maxRows:13});
      chunks.forEach((chunk,index)=>{
        const extra=base(job.label+" · suite"+(chunks.length>1?" "+(index+1):""),job.n,{continuation:true,kicker:"LE TEXTE COMPLET DU COACH"});
        text(extra,chunk,.65,1.85,12.03,4.95,20,{paraSpaceAfterPt:0,objectName:job.id});notes(extra,chunk);
      });
    }
    if (exerciseHosts.length)
      await causerieClubSituations.append(pptx, exerciseHosts, { variant: board.causerieAnimationVariant || "video", onProgress });
    const deck = await causerieAnimations.append(
      pptx,
      {
        sequences: hosts.filter((h) => h.entry).map((h) => h.entry),
        media: hosts.filter((h) => h.media).map((h) => h.media),
      },
      { hosts, variant: board.causerieAnimationVariant || "video", onProgress },
    );
    // Coach's order: intro / opponent / context, objectives, the four animations,
    // line-up next to set pieces (keeps the group's attention), closing. Slides are built by content
    // number (photos, animations and notes stay attached) and only presented in this order.
    // Parties décochées par le coach : leurs slides (et leurs « suite ») ne sont pas dans le fichier.
    const dropped = new Set();
    for (const [key, n] of [["context", 3], ["opponent", 4], ["objectives", 5], ["closing", 11]])
      if (hiddenKeys.has(key)) for (const page of [primarySlides.get(n), ...(continuationSlides.get(n) || [])]) if (page && page !== groupSlide) dropped.add(page);
    if (hiddenKeys.has("setPiecesFor") && hiddenKeys.has("setPiecesAgainst")) for (const page of [primarySlides.get(10), ...(continuationSlides.get(10) || [])]) if (page) dropped.add(page);
    const ordered=deckOrder.flatMap(n=>[primarySlides.get(n),...(continuationSlides.get(n)||[])]).filter(page=>page&&!dropped.has(page));
    if(ordered.every(page=>pptx._slides.includes(page))){
      const rest=pptx._slides.filter(page=>!ordered.includes(page)&&!dropped.has(page));
      pptx._slides.splice(0,pptx._slides.length,...ordered,...rest);
      pptx._slides.forEach((page,i)=>{page._rId=i+2;});
    }
    return deck;
  }
  window.causerieEleven = {
    order: deckOrder,
    build,
    fields,
    phases,
    templateVersion: "complete-text-339",
    theme: {
      navy: NAVY,
      blue: BLUE,
      red: RED,
      white: WHITE,
      heading: "Montserrat",
      body: "Calistoga",
    },
  };
})();
