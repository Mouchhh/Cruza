// Règle de date du rappel « actualisez vos effectifs » (squad-reminder.js).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const ctx = {};
vm.runInNewContext(readFileSync(new URL("../squad-reminder.js", import.meta.url), "utf8"), ctx);
const { squadReminderDue: due, squadReminderSeason: season } = ctx;
assert.equal(season("2026-09-30"), 2026);
assert.equal(season("2027-03-10"), 2026);
assert.equal(due("2026-12-01", ""), false); // saison 2026/2027 : pas de rappel
assert.equal(due("2027-06-30", ""), false);
assert.equal(due("2027-09-29", ""), false); // pas avant le 30 septembre
assert.equal(due("2027-09-30", ""), true); // premier rappel
assert.equal(due("2027-12-01", ""), true);
assert.equal(due("2027-12-01", "2027"), false); // déjà vu cette saison
assert.equal(due("2028-06-30", ""), true); // fin de saison, jamais vu
assert.equal(due("2028-07-01", "2027"), false); // nouvelle saison, avant le 30/09
assert.equal(due("2028-09-30", "2027"), true);
console.log("squad-reminder-model ok");
