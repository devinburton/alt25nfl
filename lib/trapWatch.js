function line(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  if (/^(pk|pick)$/i.test(value)) return 0;
  return /^[+-]?\d+(\.\d+)?$/.test(value) ? Number(value) : null;
}

function recordRate(team) {
  const record = team.records?.find(r => r.type === "total")?.summary || "";
  if (!/^\d+-\d+(-\d+)?$/.test(record)) return null;
  const [wins, losses, ties = 0] = record.split("-").map(Number);
  return wins + losses + ties ? (wins + ties / 2) / (wins + losses + ties) : null;
}

export function parseMatchup(event) {
  const competition = event.competitions?.[0];
  const team = side => competition?.competitors?.find(t => t.homeAway === side);
  const home = team("home"), away = team("away");
  if (!home?.team?.displayName || !away?.team?.displayName) return null;
  const odds = competition.odds?.find(o => o.pointSpread?.home?.close?.line != null) || competition.odds?.[0];
  return { id: event.id, kickoff: event.date, home: home.team.displayName, away: away.team.displayName,
    homeRate: recordRate(home), awayRate: recordRate(away), provider: odds?.provider?.name,
    open: line(odds?.pointSpread?.home?.open?.line), current: line(odds?.pointSpread?.home?.close?.line) };
}

export function assess(game, modelGame) {
  const projections = modelGame?.teamTotals;
  const [away, home] = projections || [];
  const margin = [home?.projected, away?.projected].every(Number.isFinite)
    ? home.projected - away.projected : null;
  const movement = game.open !== null && game.current !== null ? game.open - game.current : null;
  const favorite = game.current === null ? 0 : -Math.sign(game.current);
  const record = [game.homeRate, game.awayRate].every(Number.isFinite) ? Math.sign(game.homeRate - game.awayRate) : 0;
  const winner = Math.sign(margin) || favorite || record || 1;
  const reason = margin ? "ALT25 projected margin" : favorite ? "Current spread favorite" : record ? "Season winning percentage" : "Home-team tiebreaker";
  const gap = margin !== null && game.current !== null ? margin + game.current : null;
  const cover = Math.sign(gap) || Math.sign(movement);
  const team = sign => sign > 0 ? game.home : game.away;
  const aligned = cover && Math.sign(movement) === cover && Math.sign(gap) === cover;
  return { winner: team(winner), reason, movement, margin,
    spread: cover && game.current !== null ? { team: team(cover), line: cover * game.current } : null,
    watch: Boolean(aligned), upset: Boolean(aligned && favorite && winner === -favorite && winner === cover) };
}
