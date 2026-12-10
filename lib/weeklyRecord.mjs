export const RECORD_START = "2026-12-10";
export const RECORD_SPORTS = {
  NFL: {label:"NFL", path:"football/nfl", board:"board"},
  NBA: {label:"NBA", path:"basketball/nba"},
  NCAAB: {label:"NCAA Men’s Basketball", path:"basketball/mens-college-basketball", college:true},
  WNCAAB: {label:"NCAA Women’s Basketball", path:"basketball/womens-college-basketball", college:true},
  WNBA: {label:"WNBA", path:"basketball/wnba"},
  MLB: {label:"MLB", path:"baseball/mlb"}
};

const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone:"America/New_York", year:"numeric", month:"2-digit", day:"2-digit"
});
export const easternDay = value => dateFormatter.format(new Date(value));

export function addDays(day, count) {
  const date = new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0,10);
}

export function mondayOf(day) {
  return addDays(day, -(new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7);
}

export function captureTopPick(sport, board, now) {
  const nfl = sport === "NFL";
  const game = board.games?.find(row => (nfl ? row.hotRank : row.rank) === 1);
  const kickoff = Date.parse(game?.kickoff);
  if (!(kickoff > now) || !game.away || !game.home ||
      !["OVER","UNDER"].includes(game.side) || !Number.isFinite(game.altLine)) return null;
  const gameDay = easternDay(kickoff);
  if (gameDay < RECORD_START || (!nfl && gameDay !== easternDay(now))) return null;
  if (nfl && (!Number.isInteger(board.year) || !Number.isInteger(board.week))) return null;

  return {
    key:nfl ? `NFL-${board.year}-${board.seasonType ?? 2}-${board.week}` : `${sport}-${gameDay}`,
    sport, gameDay, away:game.away, home:game.home,
    kickoff:game.kickoff, savedAt:new Date(now).toISOString(),
    espnId:nfl && game.id ? String(game.id) : null,
    side:game.side, line:game.altLine, result:"PENDING"
  };
}

const normalizedName = value => String(value ?? "").normalize("NFKD").toLowerCase()
  .replace(/\bsaint\b/g,"st").replace(/^los angeles\b/,"la").replace(/[^a-z0-9]/g,"");
function matchesTeam(name, team) {
  const target = normalizedName(name);
  return [team?.displayName, team?.shortDisplayName, `${team?.location ?? ""} ${team?.name ?? ""}`]
    .some(candidate => candidate && target === normalizedName(candidate));
}

export function settlePick(pick, events, now) {
  const matching = events.filter(event => {
    if (pick.espnId) return String(event.id) === pick.espnId;
    const teams = event.competitions?.[0]?.competitors ?? [];
    return matchesTeam(pick.home,teams.find(t=>t.homeAway==="home")?.team) &&
      matchesTeam(pick.away,teams.find(t=>t.homeAway==="away")?.team);
  });
  const event = pick.espnId ? matching[0] : matching
    .map(row=>({row, distance:Math.abs(Date.parse(row.date)-Date.parse(pick.kickoff))}))
    .filter(row=>row.distance <= 90*60_000)
    .sort((a,b)=>a.distance-b.distance)
    .find((row,index,rows)=>index===0&&(!rows[1]||rows[1].distance>row.distance+15*60_000))?.row;
  if (!event) return pick;

  const competition = event.competitions?.[0];
  const status = competition?.status?.type ?? event.status?.type;
  if (["STATUS_CANCELED","STATUS_CANCELLED"].includes(status?.name)) {
    return {...pick,result:"VOID",settledAt:new Date(now).toISOString()};
  }
  if (!status?.completed || !status.name?.startsWith("STATUS_FINAL")) return pick;
  const score = side => {
    const value = competition?.competitors?.find(team=>team.homeAway===side)?.score;
    return value === undefined || value === null || value === "" ? NaN : Number(value);
  };
  const awayScore = score("away"), homeScore = score("home");
  if (![awayScore,homeScore].every(value=>Number.isInteger(value)&&value>=0)) return pick;
  const total = awayScore + homeScore;
  const result = total===pick.line ? "PUSH" : (pick.side==="OVER" ? total>pick.line : total<pick.line) ? "WIN" : "LOSS";
  return {...pick,result,awayScore,homeScore,settledAt:new Date(now).toISOString()};
}

export function summarizePicks(picks) {
  const totals = {WIN:0,LOSS:0,PUSH:0,PENDING:0,VOID:0};
  for (const pick of picks) totals[pick.result]++;
  const decisions = totals.WIN+totals.LOSS;
  return {...totals, winRate:decisions ? 100*totals.WIN/decisions : null};
}
