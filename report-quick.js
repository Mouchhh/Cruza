// Players of the match: the composition kept with the report plus players already in it.
// Without a composition linked to the squad, the whole squad stays available.
function reportConvokedPlayers(report = currentReport) {
  const roster = squadPlayers(),
    ids = new Set(
      (report.preparation?.roster || [])
        .map((p) => playerStatsResolve(p, roster)?.id)
        .filter(Boolean),
    );
  if (!ids.size && !report.preparation?.imported) return roster;
  for (const row of report.players)
    ids.add(playerStatsResolve(row, roster)?.id);
  return roster.filter((player) => ids.has(player.id));
}
// Minimal match entry. Historical analysis remains available in its dedicated tabs.
let reportQuickDetailed = false; // Retained for saved navigation state compatibility.
function renderReportQuickMinutes(root) {
  const panel = reportSection("Temps de jeu");
  panel.id = "report-players-panel";
  panel.classList.add("report-quick-minutes");
  const roster = reportConvokedPlayers();
  const entries = roster.map((player) => ({
    player,
    row: currentReport.players.find(
      (row) => playerStatsResolve(row)?.id === player.id,
    ),
  }));
  entries.push(
    ...currentReport.players
      .filter((row) => !playerStatsResolve(row))
      .map((row) => ({ player: null, row })),
  );
  for (const entry of entries) {
    const name = entry.player?.name || entry.row?.name || "Joueur sans nom";
    const line = el("div", "report-minute-line");
    const number = entry.row?.number;
    line.append(el("span", "", (number ? "N° " + number + " · " : "") + name));
    const field = reportField(
      "Minutes · " + name,
      entry.row?.minutes || "",
      (value) => {
        // The card fields of this line may have created the row since rendering.
        entry.row ||= currentReport.players.find(
          (row) => playerStatsResolve(row)?.id === entry.player.id,
        );
        if (!entry.row) {
          if (currentReport.players.length >= 40) return;
          entry.row = {
            id: crypto.randomUUID(),
            squadPlayerId: entry.player.id,
            name: entry.player.name,
            number: reportMatchNumber(currentReport, entry.player),
            role: "Titulaire",
            minutes: "",
            score: "",
            note: "",
            objective: "",
          };
          currentReport.players.push(entry.row);
        }
        entry.row.minutes = value;
        // Une minute saisie n'est plus recalculée ; case vidée = retour au calcul automatique.
        entry.row.minutesManual = value !== "";
      },
      { type: "number", max: 180 },
    );
    const input = field.querySelector("input");
    input.setAttribute("aria-label", "Minutes jouées · " + name);
    input.disabled = !entry.row && currentReport.players.length >= 40;
    field.querySelector("span").textContent = "min";
    line.append(field);
    panel.append(line);
  }
  if (!entries.length)
    panel.append(el("p", "hint", "Aucun joueur dans l’effectif."));
  const others = squadPlayers().filter((p) => !roster.includes(p));
  if (others.length && currentReport.players.length < 40) {
    const label = el("label", "report-field report-add-player"),
      select = el("select");
    select.setAttribute("aria-label", "Ajouter un joueur non prévu");
    select.append(new Option("+ Ajouter un joueur non prévu", ""));
    for (const player of others)
      select.append(new Option(player.name, player.id));
    select.onchange = () => {
      const player = others.find((p) => p.id === select.value);
      if (!player) return;
      currentReport.players.push({
        id: crypto.randomUUID(),
        squadPlayerId: player.id,
        name: player.name,
        number: reportMatchNumber(currentReport, player),
        role: "Impacteur / Finisseur",
        minutes: "",
        score: "",
        note: "",
        objective: "",
      });
      reportAutosave();
      renderReportContent();
    };
    label.append(select);
    panel.append(label);
  }
  root.append(panel);
}
function renderReportQuick() {
  if (reportTab !== "general") return;
  const root = $("report-content"),
    panel = el("section", "report-match-page");
  panel.id = "report-quick-panel";
  const layout = el("div", "report-match-columns");
  const result = reportSection("Score");
  const board = el("div", "report-scoreboard");
  const location = reportMatchLocation(currentReport);
  currentReport.info.venue = location.venue;
  const isAway = location.venue === "Extérieur";
  const awayName = el(
    "strong",
    "",
    currentReport.info.opponent || "Adversaire",
  );
  const ownName = el("strong", "", currentReport.info.team || "Notre équipe");
  const sides = isAway
    ? [
        ["goalsAgainst", awayName],
        ["goalsFor", ownName],
      ]
    : [
        ["goalsFor", ownName],
        ["goalsAgainst", awayName],
      ];
  for (const [key, name] of sides) {
    const side = el("div", "report-score-side");
    side.append(
      name,
      reportField(
        reportInfo[key],
        currentReport.info[key],
        (v) => (currentReport.info[key] = v),
        { type: "number" },
      ),
    );
    if (board.children.length)
      board.append(el("span", "report-score-separator", "—"));
    board.append(side);
  }
  const score = el("p", "report-quick-result", reportResult());
  score.id = "report-quick-result";
  score.setAttribute("role", "status");
  const halftime = el("fieldset", "report-halftime-score");
  halftime.append(el("legend", "", "Mi-temps"));
  for (const [index, key] of (isAway
    ? ["halfAgainst", "halfFor"]
    : ["halfFor", "halfAgainst"]
  ).entries()) {
    if (index === 1)
      halftime.append(el("span", "report-halftime-separator", "–"));
    halftime.append(
      reportField(
        reportInfo[key],
        currentReport.info[key],
        (v) => (currentReport.info[key] = v),
        { type: "number" },
      ),
    );
  }
  result.append(
    el("p", "report-venue-badge", location.venue),
    board,
    halftime,
    score,
  );
  const context = reportSection("Match"),
    grid = el("div", "report-grid");
  grid.append(
    reportField("Adversaire", currentReport.info.opponent, (v) => {
      currentReport.info.opponent = v;
      awayName.textContent = v || "Adversaire";
    }),
    reportField(
      "Date",
      currentReport.info.date,
      (v) => (currentReport.info.date = v),
      { type: "date" },
    ),
  );
  const venue = reportField(
    "Lieu du match",
    location.venue,
    (value) => {
      currentReport.matchVenueOverride = value;
      currentReport.info.venue = value;
      renderReportContent();
    },
    { choices: ["Domicile", "Extérieur", "Terrain neutre"] },
  );
  venue.querySelector("select").setAttribute("aria-label", "Lieu du match");
  grid.append(venue);
  context.append(grid);
  layout.append(result, context);
  panel.append(layout);
  root.replaceChildren(panel);
  renderReportQuickMinutes(panel);
  const actions = el("div", "report-actions");
  const validate = el("button", "primary", "Valider le bilan");
  validate.id = "report-quick-validate";
  validate.type = "button";
  validate.onclick = () => documentCompletionFinish("report");
  actions.append(validate);
  panel.append(actions);
}
document.addEventListener("DOMContentLoaded", () => {
  const before = renderReportContent;
  renderReportContent = function () {
    before();
    renderReportQuick();
  };
  if (reportTab === "general") renderReportContent();
});
