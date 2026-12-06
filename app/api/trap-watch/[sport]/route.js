import { NextResponse } from "next/server";
import { parseMatchup } from "../../../../lib/trapWatch";

const leagues = { NFL: "football/nfl", NBA: "basketball/nba" };

export async function GET(request, { params }) {
  const { sport } = await params;
  if (!Object.hasOwn(leagues, sport)) return NextResponse.json({ error: "Unknown sport" }, { status: 404 });
  const url = new URL(`https://site.api.espn.com/apis/site/v2/sports/${leagues[sport]}/scoreboard`);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
  if (sport === "NBA") url.searchParams.set("dates", today.replaceAll("-", ""));
  try {
    const response = await fetch(url, { next: { revalidate: 300 }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (!Array.isArray(data.events)) throw new Error();
    const games = data.events.filter(event => event.status?.type?.state === "pre" && Date.parse(event.date) > Date.now())
      .map(parseMatchup).filter(Boolean).sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
    return NextResponse.json({ games });
  } catch {
    return NextResponse.json({ error: "The ESPN scoreboard is temporarily unavailable." }, { status: 502 });
  }
}
