const config = window.CRUZA_CONFIG || {};
document.querySelectorAll("[data-store]").forEach(badge => {
  const url = config[badge.dataset.store];
  if (!url) return;
  const link = document.createElement("a");
  link.href = url;
  link.className = badge.className;
  link.append(...badge.childNodes);
  link.querySelector("small").textContent = "Télécharger sur";
  badge.replaceWith(link);
});
const widget = document.querySelector(".book-widget details");
if (widget) {
  const book = widget.querySelector("[data-book]");
  if (config.BOOKING_URL) {
    book.href = config.BOOKING_URL;
    book.textContent = "Choisir un créneau ↗";
  }
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && widget.open) {
      widget.open = false;
      widget.querySelector("summary").focus();
    }
  });
  document.addEventListener("click", event => {
    if (!widget.contains(event.target)) widget.open = false;
  });
}
// Tarifs (config.js) et liens de prise de rendez-vous
document.querySelectorAll("[data-book]").forEach(link => {
  if (config.BOOKING_URL) { link.href = config.BOOKING_URL; link.target = "_blank"; link.rel = "noopener"; }
});
const num = v => parseFloat(String(v ?? "").replace(",", "."));
const fmt = v => { const r = Math.round(v * 100) / 100; return r.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2 }); };
const saison = () => !!document.querySelector('[data-bill][value="an"]:checked');
const tranches = config.CLUB_TRANCHES || [];
const minimum = Number(config.CLUB_MINIMUM) || 1;
const moisPayes = Number(config.MOIS_PAYES_PAR_SAISON) || 12;
// Prix club par mois : chaque éducateur paie le prix de sa tranche.
function prixClubMois(n) {
  let total = 0, debut = 0;
  for (const t of tranches) {
    const fin = t.jusqua == null ? Infinity : t.jusqua;
    total += Math.max(0, Math.min(n, fin) - debut) * t.prix;
    debut = fin;
    if (n <= fin) break;
  }
  return total;
}
const prixManquant = !num(config.PRIX_EDUCATEUR_MOIS) || !tranches.length;
function updateEduc() {
  const mois = num(config.PRIX_EDUCATEUR_MOIS), an = num(config.PRIX_EDUCATEUR_SAISON);
  const s = saison() && an;
  document.querySelectorAll("[data-prix-educ]").forEach(el => {
    const p = s ? an : mois;
    if (p) { el.textContent = fmt(p); el.classList.remove("is-empty"); }
  });
  document.querySelectorAll("[data-educ-label]").forEach(el => {
    el.innerHTML = s ? "€ / saison<br>soit " + fmt(an / 12) + " € / mois" : "€ / mois<br>après l’essai";
  });
}
updateEduc();
// Simulateur club
const range = document.getElementById("nb-educs");
if (range && tranches.length) {
  const out = document.getElementById("nb-educs-out");
  const unit = document.querySelector("[data-slider-unit]");
  const total = document.querySelector("[data-slider-total]");
  const totalLabel = document.querySelector("[data-total-label]");
  const save = document.querySelector("[data-save]");
  const tierEl = document.querySelector("[data-slider-tier]");
  function update() {
    const n = Math.max(minimum, Number(range.value));
    const s = saison();
    out.textContent = n;
    out.nextElementSibling.textContent = n > 1 ? "éducateurs" : "éducateur";
    range.style.setProperty("--fill", ((n - Number(range.min)) / (Number(range.max) - Number(range.min)) * 100) + "%");
    range.setAttribute("aria-valuetext", n + " éducateurs");
    const mois = prixClubMois(n);
    const montant = s ? mois * moisPayes : mois;
    total.textContent = fmt(montant) + " €";
    totalLabel.textContent = s ? "/ saison" : "/ mois";
    save.hidden = !s;
    save.querySelector("span").textContent = moisPayes + " mois payés pour 12, soit 2 mois offerts";
    unit.textContent = fmt(montant / (s ? 12 : 1) / n) + " €";
    const i = tranches.findIndex(t => t.jusqua == null || n <= t.jusqua);
    tierEl.textContent = "Ton " + n + "e éducateur coûte " + tranches[i].prix + " € / mois.";
  }
  range.addEventListener("input", update);
  document.querySelectorAll("[data-step]").forEach(b => b.addEventListener("click", () => {
    range.value = Number(range.value) + Number(b.dataset.step); update();
  }));
  window.updateSlider = update;
  update();
}
// Les deux sélecteurs (club et éducateur) restent synchronisés.
document.querySelectorAll("[data-bill]").forEach(r => r.addEventListener("change", () => {
  document.querySelectorAll('[data-bill][value="' + r.value + '"]').forEach(o => { o.checked = true; });
  updateEduc(); window.updateSlider && window.updateSlider();
}));
document.querySelectorAll("[data-prix-note]").forEach(el => { el.hidden = !prixManquant; });
