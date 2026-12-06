"use client";

import { useEffect, useState } from "react";
import { assess } from "../../lib/trapWatch";

const signed = value => value === null ? "Pending" : value > 0 ? `+${value}` : String(value);
const nameKey = name => name.toLowerCase().replace(/^los angeles /, "la ").replace(/[^a-z0-9]/g, "");

export default function TrapWatch({ sport, board, formatGameTime }) {
  const [games, setGames] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(`/api/trap-watch/${sport}`, { cache: "no-store", signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load Trap Watch.");
        setGames(data.games);
        setError("");
      } catch (e) {
        if (!controller.signal.aborted) setError(e.message);
      }
    }
    refresh();
    const timer = setInterval(refresh, 300000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [sport]);
  return <section className="boardSection">
    <div className="sportStatus"><div><h2>{sport} Trap Watch</h2>
      <p>{sport === "NFL" ? "This week’s remaining games" : "Today’s remaining games (Eastern time)"}. Each matchup gets an outright pick. Trap Watch flags a spread lean when the line moves toward the side ALT25 still favors at the current number.</p>
    </div></div>
    {error && <div className="stateBox errorBox" role="alert">{error}</div>}
    {!games && !error && <div className="stateBox" role="status">Loading matchups…</div>}
    {games?.length === 0 && <div className="stateBox">No remaining games on this slate.</div>}
    <div className="gameGrid">{games?.map(game => {
      const model = board?.games?.find(g => nameKey(g.home) === nameKey(game.home) && nameKey(g.away) === nameKey(game.away) && Math.abs(Date.parse(g.kickoff) - Date.parse(game.kickoff)) < 3 * 3600000);
      const pick = assess(game, model);
      return <article className="gameCard" key={game.id}>
        <div className="kickoff">{formatGameTime(game.kickoff)}</div>
        <h3>{game.away} @ {game.home}</h3>
        {pick.watch && <strong className="sectionEyebrow">{pick.upset ? "Outright upset watch" : "Trap Watch · spread"}</strong>}
        <div className="teamTotalTeam"><dl>
          <div><dt>Outright pick</dt><dd>{pick.winner}</dd></div>
          <div><dt>Pick basis</dt><dd>{pick.reason}{pick.margin ? ` · by ${Math.abs(pick.margin).toFixed(1)}` : ""}</dd></div>
          <div><dt>Spread lean</dt><dd>{pick.spread ? `${pick.spread.team} ${signed(pick.spread.line)}` : "No spread lean"}</dd></div>
          <div><dt>{game.home} spread</dt><dd>Open {signed(game.open)} · Now {signed(game.current)}</dd></div>
        </dl></div>
        <p className="wrNote">{game.provider || "Odds"} via ESPN. {pick.movement === null ? "Waiting for comparable lines." : pick.movement === 0 ? "Spread unchanged since opening." : `Moved ${Math.abs(pick.movement)} points toward ${pick.movement > 0 ? game.home : game.away}.`}</p>
      </article>;
    })}</div>
  </section>;
}
