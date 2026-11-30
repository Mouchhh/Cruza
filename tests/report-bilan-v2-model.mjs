// Temps de jeu calculé et faits à compléter du bilan en 3 étapes, sans navigateur (joueurs inventés).
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const players = [
  { id: "a", name: "Joueur A" },
  { id: "b", name: "Joueur B" },
  { id: "c", name: "Joueur C" },
];
const ctx = {
  console, window: {}, queueMicrotask, crypto: { randomUUID: () => Math.random().toString(36).slice(2) },
  reportSport: { project: "", defence: "", attack: "", physical: "" },
  reportHuman: { cohesion: "", attitude: "", emotions: "" },
  reportEventsApply: (r) => r,
  reportValid: () => true,
  documentCompletionFinish: () => true,
  renderReportPlayers: () => {},
  renderReportQuickMinutes: () => {},
  renderReportQuick: () => {},
  renderReportTabs: () => {},
  reportTab: "general",
  squadPlayers: () => players,
  reportConvokedPlayers: () => players,
  playerStatsResolve: (row) => players.find((p) => p.id === row.squadPlayerId) || null,
  reportMatchNumber: () => "",
};
const report = (events, extra = {}) => ({
  eventType: "match",
  info: { duration: "", goalsFor: "1", goalsAgainst: "0" },
  preparation: { roster: [{ squadPlayerId: "a", role: "starter" }, { squadPlayerId: "b", role: "starter" }, { squadPlayerId: "c", role: "sub" }] },
  players: [],
  ratings: {},
  events,
  ...extra,
});
ctx.currentReport = report([]);
vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../report-bilan-v2.js", import.meta.url), "utf8"), ctx);
const { autoMinutes, checks } = ctx.window.reportBilanV2;
const apply = (r) => ctx.reportEventsApply(r, players);

// Nouveau bilan : durée 90 par défaut, titulaires 90, remplaçant 0.
let r = apply(report([]));
assert.equal(r.minutesAuto, true);
assert.equal(r.info.duration, "90");
assert.deepEqual(Object.fromEntries(autoMinutes(r)), { a: 90, b: 90, c: 0 });

// Changement à la 60e, puis retour du titulaire à la 75e (changements tournants).
r = apply(report([
  { type: "Changement", minute: "60", playerId: "a", secondPlayerId: "c" },
  { type: "Changement", minute: "75", playerId: "c", secondPlayerId: "a" },
]));
assert.deepEqual(Object.fromEntries(autoMinutes(r)), { a: 75, b: 90, c: 15 });
assert.equal(r.players.find((p) => p.squadPlayerId === "c").minutes, "15");

// Carton rouge à la 40e : le joueur s'arrête là.
r = apply(report([{ type: "Carton", card: "red", minute: "40", playerId: "b" }]));
assert.equal(autoMinutes(r).get("b"), 40);

// Minute corrigée à la main : jamais recalculée.
r = report([{ type: "Changement", minute: "60", playerId: "a", secondPlayerId: "c" }]);
r.players.push({ squadPlayerId: "a", minutes: "", minutesManual: true });
apply(r);
assert.equal(r.players.find((p) => p.squadPlayerId === "a").minutes, "");

// Ancien bilan avec des minutes tapées : pas de calcul automatique, rien n'est écrasé.
r = report([], { players: [{ squadPlayerId: "a", minutes: "72" }] });
r.info.duration = "80";
apply(r);
assert.equal(r.minutesAuto, undefined);
assert.equal(autoMinutes(r), null);
assert.equal(r.players[0].minutes, "72");

// Faits à compléter : buts = score, cartons et changements notés ou « aucun ».
r = apply(report([]));
assert.deepEqual(Array.from(checks(r), (c) => c.done), [false, true, false, false]);
r.events.push({ type: "But pour", playerId: "a" });
r.checks = { noCards: true, noSubs: true };
assert.deepEqual(Array.from(checks(r), (c) => c.done), [true, true, true, true]);

console.log("PASS bilan v2: temps de jeu (titulaires, changements tournants, rouge, correction manuelle, ancien bilan) et faits à compléter.");
