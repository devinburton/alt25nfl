import test from "node:test";
import assert from "node:assert/strict";
import { assess, parseMatchup } from "../lib/trapWatch.js";

const game = { home: "Home", away: "Away", open: -4, current: -2, homeRate: .6, awayRate: .5 };
const projection = (away, home) => ({teamTotals: [{projected: away}, {projected: home}]});

test("a move toward the dog can signal a cover while the favorite still wins", () => {
  const pick = assess(game, projection(20, 21));
  assert.equal(pick.winner, "Home");
  assert.deepEqual(pick.spread, { team: "Away", line: 2 });
  assert.equal(pick.watch, true);
  assert.equal(pick.upset, false);
  assert.equal(assess(game, projection(21, 20)).upset, true);
});

test("movement alone and missing odds do not trigger Trap Watch", () => {
  assert.equal(assess(game).watch, false);
  const pending = assess({...game, open:null, current:null});
  assert.equal(pending.winner, "Home");
  assert.equal(pending.spread, null);
  assert.equal(pending.reason, "Season winning percentage");
});

test("pick'em is distinct from an unposted line", () => {
  const event = { competitions: [{ competitors: ["away","home"].map(side => ({homeAway:side, team:{displayName:side}})),
    odds:[{ pointSpread:{home:{open:{line:"PK"},close:{line:""}}} }] }] };
  const parsed = parseMatchup(event);
  assert.equal(parsed.open, 0);
  assert.equal(parsed.current, null);
});
