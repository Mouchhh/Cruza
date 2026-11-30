// Season catch-up: every played match since the start of the season, with its bilan to create or edit.
// Derived from the agenda overview; changes neither events nor saved bilans.
function reportSeasonMatches(today = agendaCalendarToday()) {
  const start = playerStatsSeason(today) + "-07",
    rows = [];
  for (let month = start; month <= today.slice(0, 7); month = agendaCalendarMonth(month, 1))
    rows.push(
      ...agendaOverviewSnapshot(month).rows.filter(
        (row) => row.event.kind === "match" && row.due,
      ),
    );
  return rows.sort(
    (a, b) =>
      b.event.date.localeCompare(a.event.date) ||
      (b.event.time || "").localeCompare(a.event.time || ""),
  );
}
document.addEventListener("DOMContentLoaded", () => {
  const heading = $("after-match")?.querySelector(".reports-heading");
  if (!heading) return;
  const box = el("details", "report-season");
  box.id = "report-season";
  const summary = el("summary", "", "Matchs de la saison"),
    list = el("div", "report-season-list");
  box.append(summary, list);
  heading.after(box);
  const status = (report) =>
    !report
      ? "Pas de bilan"
      : documentCompletionIsCompleted("report", report)
        ? "Bilan validé"
        : "Bilan commencé";
  function open(row) {
    box.open = false;
    if (!row.report) return agendaEventReport(row.event, row.event.date);
    if (currentReport.id !== row.report.id && !workspaceReplaceDraft("report", row.report)) return;
    workspaceNavigation.run("view-reports", () => {
      reportTab = "general";
      renderReportTabs();
      renderReportContent();
    });
  }
  function render() {
    let rows;
    try {
      rows = reportSeasonMatches();
    } catch {
      rows = [];
    }
    const missing = rows.filter((row) => !row.report).length;
    summary.textContent =
      "Matchs de la saison · " +
      rows.length +
      " joué" +
      (rows.length > 1 ? "s" : "") +
      (missing ? " · " + missing + " sans bilan" : "");
    if (!box.open) return;
    list.replaceChildren();
    if (!rows.length)
      list.append(
        el(
          "p",
          "hint",
          "Aucun match passé dans l’agenda de cette équipe. Pour un match absent de l’agenda, utilisez « Nouveau bilan » et renseignez sa date.",
        ),
      );
    for (const row of rows) {
      const item = el("article", "report-season-row" + (row.report ? "" : " is-missing")),
        text = el("div");
      text.append(
        el("small", "", agendaCalendarDateLabel(row.event.date)),
        el("strong", "", row.event.title || "Match"),
        el("span", "report-season-state", status(row.report)),
      );
      const button = el("button", row.report ? "export" : "primary", row.report ? "Modifier le bilan" : "Faire le bilan");
      button.type = "button";
      button.onclick = () => open(row);
      item.append(text, button);
      list.append(item);
    }
  }
  box.addEventListener("toggle", render);
  const before = renderSaves;
  renderSaves = function (...args) {
    const result = before.apply(this, args);
    if (document.body.classList.contains("reports-mode")) render();
    return result;
  };
  document.addEventListener("report-saved", render);
  render();
});
