// node tests/home-opponent-row.js : finds the next opponent's table row (id first, then a unique name match).
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../home-live-widgets.js", "utf8");
const homeOpponentRow = new Function(src.match(/function homeOpponentRow[\s\S]*?\n}\n/)[0] + "return homeOpponentRow;")();
const table = { teamId: 1, rows: [
  { team_id: 1, team: "Mayenne Stade FC 2" },
  { team_id: 2, team: "US St Berthevin les Laval 1" },
  { team_id: 3, team: "Laval US 1" },
  { team_id: 4, team: "Laval Bourny AS 1" },
] };
assert.equal(homeOpponentRow(table, { opponentId: 2 }).team_id, 2);
assert.equal(homeOpponentRow(table, { opponent: "St Berthevin US U17 1" }).team_id, 2);
assert.equal(homeOpponentRow(table, { opponent: "Laval US U17 1" }), null); // two Laval rows: ambiguous, nothing shown
assert.equal(homeOpponentRow(table, { opponent: "Inconnu FC" }), null);
assert.equal(homeOpponentRow(table, { opponentId: 1 }), null); // never our own row
console.log("home opponent row: ok");
