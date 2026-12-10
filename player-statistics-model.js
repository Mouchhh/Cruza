// Derived statistics only: the saved reports/attendance remain the source of truth.
const playerStatsFields = {
  goals: "Buts",
  assists: "Passes décisives",
  yellowCards: "Cartons jaunes",
  redCards: "Cartons rouges",
};
function playerStatsNumber(value, max = 99) {
  return (
    value === "" ||
    (typeof value === "string" &&
      /^\d{1,3}$/.test(value) &&
      Number(value) <= max)
  );
}
function playerStatsRowValid(row) {
  return (
    (row.eventStats === undefined ||
      (!!row.eventStats &&
        typeof row.eventStats === "object" &&
        !Array.isArray(row.eventStats) &&
        Object.entries(row.eventStats).every(
          ([k, v]) =>
            Object.hasOwn(playerStatsFields, k) &&
            Number.isInteger(v) &&
            v >= 0 &&
            v <= 99,
        ))) &&
    (row.manualStatsBeforeEvents === undefined ||
      (!!row.manualStatsBeforeEvents &&
        typeof row.manualStatsBeforeEvents === "object" &&
        !Array.isArray(row.manualStatsBeforeEvents) &&
        Object.entries(row.manualStatsBeforeEvents).every(
          ([k, v]) =>
            Object.hasOwn(playerStatsFields, k) && playerStatsNumber(v),
        ))) &&
    Object.keys(playerStatsFields).every(
      (k) => row[k] === undefined || playerStatsNumber(row[k]),
    ) &&
    (row.squadPlayerId === undefined ||
      (typeof row.squadPlayerId === "string" &&
        row.squadPlayerId.length <= 100)) &&
    (row.attendanceMode === undefined ||
      ["auto", "manual"].includes(row.attendanceMode)) &&
    (row.attendanceRate === undefined ||
      playerStatsNumber(row.attendanceRate, 100))
  );
}
function playerStatsNow() {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("fr-CA", {
      timeZone: "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date())
      .filter((p) => p.type !== "literal")
      .map((p) => [p.type, p.value]),
  );
  return {
    day: p.year + "-" + p.month + "-" + p.day,
    time: p.hour + ":" + p.minute,
  };
}
function playerStatsSeason(date = playerStatsNow().day) {
  if (!trainingDateValid(date)) return null;
  const year = Number(date.slice(0, 4));
  return Number(date.slice(5, 7)) >= 7 ? year : year - 1;
}
function playerStatsSeasonLabel(year) {
  return year + " / " + (year + 1);
}
function playerStatsInSeason(date, year) {
  return (
    trainingDateValid(date) &&
    date >= year + "-07-01" &&
    date <= year + 1 + "-06-30"
  );
}
function playerStatsOwns(document) {
  return document.teamContext
    ? document.teamContext.id === activeCoachTeam.id
    : coachTeamOwns(document);
}
function playerStatsName(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("fr");
}
function playerStatsResolve(row, roster = squadPlayers()) {
  if (Object.hasOwn(row, "squadPlayerId"))
    return roster.find((p) => p.id === row.squadPlayerId) || null;
  const exact = roster.find((p) => p.id === row.id);
  if (exact) return exact;
  const name = playerStatsName(row.name);
  if (!name) return null;
  const matches = roster.filter((p) => playerStatsName(p.name) === name);
  // An ambiguous name never links a report to a player. Shirt numbers change from
  // match to match, so they no longer identify a squad profile.
  return matches.length === 1 ? matches[0] : null;
}
// The match number of a squad player in one given report, read only from that
// report's composition snapshot (never from the profile, which has no number).
function reportMatchNumber(report, player) {
  const roster = report?.preparation?.roster || [];
  const linked = roster.find((r) => r.squadPlayerId === player?.id);
  if (linked) return String(linked.number);
  const name = playerStatsName(player?.name);
  const legacy = roster.filter(
    (r) => !r.squadPlayerId && name && playerStatsName(r.name) === name,
  );
  return legacy.length === 1 ? String(legacy[0].number) : "";
}
function playerStatsStamp(row) {
  return Number.isFinite(Date.parse(row.updatedAt))
    ? Date.parse(row.updatedAt)
    : 0;
}
function playerStatsUnique(rows) {
  const unique = new Map();
  for (const row of rows) {
    const old = unique.get(row.id);
    if (!old || playerStatsStamp(row) > playerStatsStamp(old))
      unique.set(row.id, row);
  }
  return [...unique.values()];
}
// Copies and explicit replacements retain their encounter lineage. Changing the
// date/time/opponent makes a distinct encounter without deleting any report.
function playerStatsEventKey(report) {
  const source =
    typeof report.agendaSourceKey === "string" && report.agendaSourceKey
      ? report.agendaSourceKey
      : report.statsEventId || report.id;
  return JSON.stringify([
    source,
    report.eventType || "match",
    report.info.date,
    report.info.time,
    playerStatsName(report.info.opponent),
  ]);
}
function playerStatsUniqueEvents(reports) {
  const events = new Map();
  for (const report of playerStatsUnique(reports)) {
    const key = playerStatsEventKey(report),
      old = events.get(key);
    if (!old || playerStatsStamp(report) > playerStatsStamp(old))
      events.set(key, report);
  }
  return [...events.values()];
}
function playerStatsEmpty(player) {
  return {
    player,
    totals: { minutes: 0, goals: 0, assists: 0, yellowCards: 0, redCards: 0 },
    known: {
      minutes: false,
      goals: false,
      assists: false,
      yellowCards: false,
      redCards: false,
    },
    reports: [],
    matches: 0,
    sessions: 0,
    attendance: {
      entries: [],
      present: 0,
      absent: 0,
      uncertain: 0,
      autoRate: null,
      rate: null,
      source: "auto",
      override: null,
    },
  };
}
// Two devices can save distinct documents for the same scheduled occurrence.
function playerStatsMergeAttendance(sessions) {
  const versions = sessions.filter(({ attendance, date, time }) =>
    attendance?.date === date && attendance.time === time && Number.isFinite(Date.parse(attendance.validatedAt))
  ).sort((a, b) => Date.parse(a.attendance.validatedAt) - Date.parse(b.attendance.validatedAt) || a.id.localeCompare(b.id));
  const latest = versions.at(-1)?.attendance;
  if (versions.length < 2) return latest;
  const players = new Map();
  for (const { attendance } of versions) {
    for (const row of attendance.rows) {
      const key = row.squadPlayerId || row.id;
      const timestamp = Date.parse(row.pointedAt);
      // Older records contain unmarked roster rows. Those must not erase a saved response.
      const touched = Number.isFinite(timestamp);
      const priority = touched ? timestamp : row.included && row.status !== "uncertain" ? Date.parse(attendance.validatedAt) : -Infinity;
      const previous = players.get(key);
      if (!previous || priority >= previous.priority) {
        const merged = Number.isFinite(priority) ? { ...row, pointedAt: new Date(priority).toISOString() } : row;
        players.set(key, { row: merged, priority });
      }
    }
  }
  return { ...latest, rows: [...players.values()].map(({ row }) => row) };
}
function playerStatsSeasonSnapshot(
  year,
  {
    roster = squadPlayers(),
    reports = reportLibrary,
    trainings = trainingLibrary,
    now = playerStatsNow(),
    includeUpcomingAttendance = false,
  } = {},
) {
  const rosterIds = new Set(roster.map((p) => p.id));
  const identityWeight = (row) =>
    row.squadPlayerId ? 2 : rosterIds.has(row.id) ? 1 : 0;
  const identityFirst = (rows) =>
    [...rows].sort((a, b) => identityWeight(b) - identityWeight(a));
  const result = new Map(
    roster.map((player) => [player.id, playerStatsEmpty(player)]),
  );
  const saved = playerStatsUniqueEvents(
    reports.filter(
      (r) =>
        reportValid(r) &&
        playerStatsOwns(r) &&
        playerStatsInSeason(r.info.date, year) &&
        r.info.date <= now.day,
    ),
  ).sort(
    (a, b) =>
      a.info.date.localeCompare(b.info.date) ||
      playerStatsStamp(a) - playerStatsStamp(b),
  );
  for (const stored of saved) {
    const report = reportEventsApply(structuredClone(stored), roster);
    const seen = new Set();
    for (const row of identityFirst(report.players)) {
      const player = playerStatsResolve(row, roster);
      if (!player || seen.has(player.id)) continue;
      seen.add(player.id);
      const stats = result.get(player.id),
        kind = report.eventType === "training" ? "training" : "match";
      stats[kind === "training" ? "sessions" : "matches"]++;
      for (const key of ["minutes", ...Object.keys(playerStatsFields)])
        if (
          row[key] !== undefined &&
          row[key] !== "" &&
          playerStatsNumber(row[key], key === "minutes" ? 180 : 99)
        ) {
          stats.totals[key] += Number(row[key]);
          stats.known[key] = true;
        }
      stats.reports.push({
        id: report.id,
        date: report.info.date,
        title: report.title || report.info.opponent || "Bilan",
        kind,
        minutes: row.minutes,
        role: row.role,
        // Score de l'équipe : sert aux statistiques des gardiens.
        goalsAgainst: kind === "match" ? (report.info.goalsAgainst ?? "") : "",
        ...Object.fromEntries(
          Object.keys(playerStatsFields).map((k) => [k, row[k] ?? ""]),
        ),
      });
      stats.attendance.override =
        row.attendanceMode === "manual"
          ? {
              rate:
                row.attendanceRate !== undefined && row.attendanceRate !== ""
                  ? Number(row.attendanceRate)
                  : null,
              date: report.info.date,
            }
          : null;
    }
  }
  for (const stats of result.values())
    stats.discipline = playerDisciplineStatus(stats.reports);
  // One validated roll call per actual date/time; copies never inflate attendance.
  const occurrences = new Map();
  for (const session of playerStatsUnique(
    trainings.filter((s) => trainingValid(s) && !s.libraryOnly && playerStatsOwns(s)),
  )) {
    const a = session.attendance;
    if (
      !a ||
      !a.validatedAt ||
      !Number.isFinite(Date.parse(a.validatedAt)) ||
      a.date !== session.date ||
      a.time !== session.time ||
      !playerStatsInSeason(session.date, year) ||
      (!includeUpcomingAttendance && session.date + "T" + session.time > now.day + "T" + now.time)
    )
      continue;
    const key = session.date + "T" + session.time;
    if (!occurrences.has(key)) occurrences.set(key, []);
    occurrences.get(key).push(session);
  }
  for (const versions of occurrences.values()) {
    const session = versions[0];
    const seen = new Set();
    for (const row of identityFirst(playerStatsMergeAttendance(versions).rows)) {
      if (!row.included) continue;
      const player = playerStatsResolve(row, roster);
      if (!player || seen.has(player.id)) continue;
      seen.add(player.id);
      const attendance = result.get(player.id).attendance;
      attendance.entries.push({
        date: session.date,
        time: session.time,
        title: session.title || "Entraînement",
        status: row.status,
      });
      attendance[
        row.status === "present"
          ? "present"
          : ["absent","injured","other"].includes(row.status)
            ? "absent"
            : "uncertain"
      ]++;
    }
  }
  for (const stats of result.values()) {
    const a = stats.attendance,
      known = a.present + a.absent;
    a.autoRate = known ? Math.round((a.present / known) * 100) : null;
    a.rate = a.override ? a.override.rate : a.autoRate;
    a.source = a.override ? "manual" : "auto";
  }
  const dates = new Set([...occurrences.keys()]);
  for (const s of trainings)
    if (
      trainingValid(s) &&
      !s.libraryOnly &&
      playerStatsOwns(s) &&
      playerStatsInSeason(s.date, year) &&
      s.date + "T" + s.time <= now.day + "T" + now.time
    )
      dates.add(s.date + "T" + s.time);
  // Recurrent slots supply context, never automatically turn an unknown into absence.
  if (
    typeof agendaRecurringOccurrences === "function" &&
    now.day >= year + "-07-01"
  )
    for (const event of agendaRecurringOccurrences(undefined, {
      from: year + "-07-01",
      to: now.day < year + 1 + "-06-30" ? now.day : year + 1 + "-06-30",
    }))
      if (
        event.kind === "training" &&
        event.date + "T" + event.time <= now.day + "T" + now.time
      )
        dates.add(event.date + "T" + event.time);
  return {
    year,
    players: result,
    scheduled: dates.size,
    attendanceSessions: occurrences.size,
  };
}
function playerStatsAvailableSeasons() {
  const years = new Set([playerStatsSeason()]);
  for (const r of reportLibrary)
    if (playerStatsOwns(r)) {
      const year = playerStatsSeason(r.info?.date);
      if (year !== null) years.add(year);
    }
  for (const s of trainingLibrary)
    if (playerStatsOwns(s) && !s.libraryOnly) {
      const year = playerStatsSeason(s.date);
      if (year !== null) years.add(year);
    }
  return [...years].filter((y) => Number.isInteger(y)).sort((a, b) => b - a);
}
function playerStatsDisplay(stats, key) {
  return stats.known[key] ? String(stats.totals[key]) : "—";
}
function playerStatsValidationMessage(report) {
  if (!Array.isArray(report?.players)) return "";
  const used = new Set();
  for (const row of report.players) {
    if (!row) continue;
    if (row.squadPlayerId && used.has(row.squadPlayerId))
      return "Une fiche d’effectif est associée à plusieurs lignes : gardez une seule ligne par joueur dans ce bilan.";
    if (row.squadPlayerId) used.add(row.squadPlayerId);
    for (const [key, label] of Object.entries(playerStatsFields))
      if (row[key] !== undefined && !playerStatsNumber(row[key]))
        return (
          label +
          " : saisissez un nombre entier de 0 à 99 pour " +
          (row.name || "ce joueur") +
          "."
        );
    if (
      row.attendanceRate !== undefined &&
      !playerStatsNumber(row.attendanceRate, 100)
    )
      return (
        "Présence : saisissez un pourcentage entier de 0 à 100 pour " +
        (row.name || "ce joueur") +
        "."
      );
  }
  return "";
}

// A ten-match series begins on the first yellow, including that match; training is excluded.
function playerDisciplineStatus(reports) {
  let series = null;
  for (const row of reports) {
    if (row.kind !== "match") continue;
    const yellow = Number(row.yellowCards || 0);
    if ((row.role === "Non entré" || row.minutes === "0") && !yellow) continue;
    if (series?.matches === 10) series = null;
    if (!series && !yellow) continue;
    if (!series)
      series = { start: row.date, matches: 0, yellow: 0, alert: false };
    series.matches++;
    series.yellow += yellow;
    series.alert = series.yellow >= 3;
  }
  return series || { start: "", matches: 0, yellow: 0, alert: false };
}

// Gardiens : buts et passes n'ont pas de sens, on affiche ce qu'il encaisse.
function playerIsKeeper(player) {
  return squadPlayerPositions(player)[0] === "Gardien"; // poste principal
}
// shortcut: compte les buts encaissés par l'équipe sur tout le match, même si le gardien est sorti avant ; à affiner si les bilans notent la minute des buts encaissés.
function playerKeeperStats(stats) {
  const played = stats.reports.filter(
    (r) =>
      r.kind === "match" &&
      (Number(r.minutes) > 0 || (r.minutes === "" && r.role === "Titulaire")) &&
      /^\d{1,2}$/.test(r.goalsAgainst || ""),
  );
  const conceded = played.reduce((sum, r) => sum + Number(r.goalsAgainst), 0);
  return {
    matches: played.length,
    conceded,
    cleanSheets: played.filter((r) => Number(r.goalsAgainst) === 0).length,
    average: played.length
      ? (conceded / played.length).toFixed(1).replace(".", ",")
      : "—",
  };
}
