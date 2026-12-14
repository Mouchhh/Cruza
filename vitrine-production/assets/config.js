// Renseigner les liens publics une fois validés.
window.CRUZA_CONFIG = {
  TALLY_URL: "https://tally.so/r/DqNMvR",
  BOOKING_URL: "https://calendar.app.google/JovcdJmo94c6vuJ88",
  APP_STORE_URL: "",
  GOOGLE_PLAY_URL: "",

  // Tarifs en euros (grille validée par Hugo le 2026-12-08).
  PRIX_EDUCATEUR_MOIS: "8",         // version éducateur, au mois, après les 15 jours d'essai
  PRIX_EDUCATEUR_SAISON: "79",      // version éducateur, à la saison (12 mois)

  // Version club : prix par éducateur et par mois, par tranche (chaque éducateur paie le prix de sa tranche).
  CLUB_TRANCHES: [
    { jusqua: 3, prix: 5 },         // du 1er au 3e
    { jusqua: 8, prix: 4 },         // du 4e au 8e
    { jusqua: null, prix: 3 }       // à partir du 9e
  ],
  CLUB_MINIMUM: 3,                  // minimum d'éducateurs facturés
  MOIS_PAYES_PAR_SAISON: 10         // la saison se paie 10 mois pour 12
};
