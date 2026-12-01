// Rappel de saison : à partir du 30 septembre, une fois par saison et par éducateur,
// « Pensez à bien actualiser vos effectifs » (après la période des mutations et licences).
function squadReminderSeason(day) {
  const year = Number(day.slice(0, 4));
  return day.slice(5) >= "07-01" ? year : year - 1; // la saison commence le 1er juillet
}
// Dû si on a passé le 30 septembre de la saison en cours et que le rappel n'a pas déjà été vu cette saison.
// Premier rappel à la saison 2027/2028 (décision du club : pas de rappel en cours de saison 2026/2027).
function squadReminderDue(day, seenSeason) {
  const season = squadReminderSeason(day);
  return season >= 2027 && day >= season + "-09-30" && seenSeason !== String(season);
}
if (typeof document !== "undefined")
  window.addEventListener("load", () => {
    const key = "vestiaire-squad-reminder";
    function show() {
      // Pas pendant la connexion, ni par-dessus une autre fenêtre (accueil du club, etc.).
      if (document.documentElement.classList.contains("club-private-request") &&
          !document.documentElement.classList.contains("club-authenticated")) return;
      if (document.querySelector("dialog[open]")) return void setTimeout(show, 4000);
      const day = homeClubNow().day;
      let seen = "";
      try { seen = coachStorageGet(key) || ""; } catch { /* stockage indisponible : on montre le rappel */ }
      if (!squadReminderDue(day, seen)) return;
      const dialog = el("dialog", "squad-reminder");
      dialog.setAttribute("aria-labelledby", "squad-reminder-title");
      const title = el("h2", "", "Pensez à bien actualiser vos effectifs");
      title.id = "squad-reminder-title";
      const open = el("button", "primary", "Mettre à jour mon effectif"),
        later = el("button", "export", "Plus tard");
      open.type = later.type = "button";
      const remember = () => { try { coachStorageSet(key, String(squadReminderSeason(day))); } catch { /* il reviendra au prochain chargement */ } };
      open.onclick = () => { remember(); dialog.close(); openCoachSquad(); };
      later.onclick = () => { remember(); dialog.close(); };
      const actions = el("div", "report-actions");
      actions.append(open, later);
      // Les fenêtres du site sont des pages plein écran (workspace-sheets.js) : la carte est centrée dedans.
      const card = el("div", "squad-reminder-card");
      dialog.append(card);
      card.append(
        el("p", "eyebrow", "NOUVELLE SAISON"),
        title,
        el("p", "", "Arrivées, départs, numéros, postes, photos : un effectif à jour, ce sont des compositions, des présences et des statistiques justes toute la saison."),
        actions,
      );
      dialog.addEventListener("close", () => dialog.remove(), { once: true });
      document.body.append(dialog);
      dialog.showModal();
      open.focus();
    }
    setTimeout(show, 2500);
  });
