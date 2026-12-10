"use client";

import{useEffect,useMemo,useState}from"react";
import OddsCreditStatus from "./components/OddsCreditStatus";
import NbaDogTotal from "./components/NbaDogTotal";
import NbaSpreads from "./components/NbaSpreads";
import NbaPlayerPoints from "./components/NbaPlayerPoints";
import NbaMatchWinners from "./components/NbaMatchWinners";
import NflPlayerResearch from "./components/NflPlayerResearch";
import TrapWatch from "./components/TrapWatch";
import TeamTotals from "./components/TeamTotals";
import WeeklyRecord from "./components/WeeklyRecord";

const SPORTS=[
  ["NFL","NFL"],
  ["NBA","NBA"],
  ["NCAAB","NCAA Men's Basketball"],
  ["WNCAAB","NCAA Women’s Basketball"],
  ["WNBA","WNBA Totals"],
  ["MLB","Baseball Totals"]
];

const WOMEN_TABS=[["TOTALS","Top 5 Hot Totals"],["WINNERS","Outright Winners"]];

const NFL_FILTERS=[
  ["ALL","All Games"],
  ["TEAM_TOTALS","Team Totals"],
  ["TRAP","Trap Watch"],
  ["OVER","Overs"],
  ["UNDER","Unders"],
  ["HOT","🔥 Hot Picks"],
  ["SPREAD","🏈 Top 5 Spreads"],
  ["WR","🎯 Top 5 WR"],
  ["TD","Touchdowns"],
  ["QB","QB Pass Yards"]
];

function fmt(v){
  if(!v)return"Pending";
  return new Intl.DateTimeFormat("en-US",{
    weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",
    timeZone:"America/New_York"
  }).format(new Date(v))+" ET";
}

function fmtUpdated(v){
  if(!v)return"Pending";
  return new Intl.DateTimeFormat("en-US",{
    month:"short",day:"numeric",hour:"numeric",minute:"2-digit",
    timeZone:"America/New_York"
  }).format(new Date(v))+" ET";
}

const one=v=>Number.isFinite(v)?v.toFixed(1):"—";

function ScoreBar({score=0}){
  const safe=Math.max(0,Math.min(100,Number(score)||0));
  return <div className="scoreWrap">
    <div className="scoreLabel"><span>Hot Score</span><strong>{safe}</strong></div>
    <div className="scoreTrack"><span style={{width:`${safe}%`}}/></div>
  </div>
}

function NflCard({g}){
  return <article className={`gameCard ${g.isHot?"isHot":""}`}>
    <div className="cardHead">
      <div className="cardHeadMain">
        <div className="kickoff">{fmt(g.kickoff)}</div>
        <h3>{g.away} <span>@</span> {g.home}</h3>
        <div className="cardBadges">
          {g.isHot&&<span className="pill emphasis">HOT PICK #{g.hotRank}</span>}
          <span className="pill">{g.weather?.label||"Weather pending"}</span>
        </div>
      </div>
      <div className={`sideStamp ${g.side?.toLowerCase()}`}>{g.side}</div>
    </div>

    <div className="pickHero">
      <div><span className="pickEyebrow">ALT25 PLAY</span><div className={`mainPick ${g.side?.toLowerCase()}`}>{g.side} {one(g.altLine)}</div></div>
      <div className="confidenceBox"><span>Confidence</span><strong>{g.confidence}</strong></div>
    </div>

    <div className="numbersRow">
      <div><span>Market</span><strong>{one(g.total)}</strong></div>
      <div><span>Model</span><strong>{one(g.projected)}</strong></div>
      <div><span>Edge</span><strong>{g.edge>0?"+":""}{one(g.edge)}</strong></div>
      <div><span>Books</span><strong>{g.booksCount??"—"}</strong></div>
    </div>

    <ScoreBar score={g.hotScore}/>

    <details className="why">
      <summary>Why this pick?</summary>
      <div className="whyBody"><p className="modelReason">{g.modelNote}</p></div>
    </details>
  </article>
}

function signedLine(v){
  if(!Number.isFinite(v))return"—";
  return `${v>0?"+":""}${v.toFixed(1)}`;
}

function SpreadCard({g}){
  return <article className="gameCard spreadCard isHot">
    <div className="cardHead">
      <div className="cardHeadMain">
        <div className="kickoff">{fmt(g.kickoff)}</div>
        <h3>{g.away} <span>@</span> {g.home}</h3>
        <div className="cardBadges"><span className="pill emphasis">SPREAD #{g.rank}</span></div>
      </div>
      <div className="sideStamp spreadStamp">{g.side}</div>
    </div>

    <div className="pickHero">
      <div>
        <span className="pickEyebrow">ALT25 SPREAD</span>
        <div className="mainPick spreadPick">{g.side} {signedLine(g.altLine)}</div>
      </div>
      <div className="confidenceBox"><span>Confidence</span><strong>{g.confidence}</strong></div>
    </div>

    <div className="numbersRow">
      <div><span>Market</span><strong>{g.side} {signedLine(g.marketLine)}</strong></div>
      <div><span>ALT25</span><strong>{signedLine(g.altLine)}</strong></div>
      <div><span>Model edge</span><strong>{one(g.edge)}</strong></div>
      <div><span>Books</span><strong>{g.booksCount??"—"}</strong></div>
    </div>

    <ScoreBar score={g.matchupScore}/>
    <details className="why">
      <summary>Why this spread?</summary>
      <div className="whyBody"><p className="modelReason">{g.modelNote}</p></div>
    </details>
  </article>
}

function SportCard({g,sport}){
  return <article className="gameCard isHot">
    <div className="cardHead">
      <div className="cardHeadMain">
        <div className="kickoff">{fmt(g.kickoff)}</div>
        <h3>{g.away} <span>@</span> {g.home}</h3>
        <div className="cardBadges">
          <span className="pill emphasis">#{g.rank} {sport} PICK</span>
        </div>
      </div>
      <div className={`sideStamp ${g.side?.toLowerCase()}`}>{g.side}</div>
    </div>

    <div className="pickHero">
      <div><span className="pickEyebrow">ALT25 PLAY</span><div className={`mainPick ${g.side?.toLowerCase()}`}>{g.side} {one(g.altLine)}</div></div>
      <div className="confidenceBox"><span>Confidence</span><strong>{g.confidence}</strong></div>
    </div>

    <div className="numbersRow">
      <div><span>Market</span><strong>{one(g.total)}</strong></div>
      <div><span>Model</span><strong>{one(g.projected)}</strong></div>
      <div><span>Edge</span><strong>{g.edge>0?"+":""}{one(g.edge)}</strong></div>
      <div><span>Books</span><strong>{g.booksCount??"—"}</strong></div>
    </div>

    <ScoreBar score={g.hotScore}/>

    <details className="why">
      <summary>Why this pick?</summary>
      <div className="whyBody">
        <p className="modelReason">{g.modelNote}</p>
        {g.seasonContextEffect?.label&&<div className="contextAlert"><strong>Late-season context:</strong> {g.seasonContextEffect.label}</div>}
        <div className="teamStats">
          <div className="teamStatBox"><strong>{g.away}</strong><span>Recent PF {one(g.awayProfile?.pointsFor)}</span><span>Recent PA {one(g.awayProfile?.pointsAllowed)}</span><span>Games {g.awayProfile?.games??0}</span></div>
          <div className="teamStatBox"><strong>{g.home}</strong><span>Recent PF {one(g.homeProfile?.pointsFor)}</span><span>Recent PA {one(g.homeProfile?.pointsAllowed)}</span><span>Games {g.homeProfile?.games??0}</span></div>
        </div>
      </div>
    </details>
  </article>
}

function CollegeWinnerCard({game}){
  return <article className="gameCard">
    <div className="cardHead">
      <div className="cardHeadMain">
        <div className="kickoff">{fmt(game.kickoff)}</div>
        <h3>{game.away} <span>@</span> {game.home}</h3>
      </div>
    </div>
    <div className="dogLegs">
      <div>
        <span>OUTRIGHT WINNER</span>
        <strong>{game.winner||"Even matchup"}</strong>
        <small>{one(game.winProbability)}% market estimate · {game.booksCount} {game.booksCount===1?"book":"books"}</small>
      </div>
    </div>
  </article>
}

export default function Home(){
  const[nfl,setNfl]=useState(null);
  const[error,setError]=useState("");
  const[sport,setSport]=useState("NFL");
  const[nflFilter,setNflFilter]=useState("ALL");
  const[nbaTab,setNbaTab]=useState("TOTALS");
  const[womenTab,setWomenTab]=useState("TOTALS");
  const[sportBoards,setSportBoards]=useState({});
  const[loadingSport,setLoadingSport]=useState("");
  const[wrBoard,setWrBoard]=useState(null);
  const[wrError,setWrError]=useState("");

  useEffect(()=>{
    fetch("/api/board",{cache:"no-store"})
      .then(r=>{if(!r.ok)throw new Error("Could not load NFL board.");return r.json()})
      .then(setNfl)
      .catch(e=>setError(e.message));
  },[]);

  useEffect(()=>{
    fetch("/api/nfl/wr-matchups",{cache:"no-store"})
      .then(async r=>{const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error(b?.error||"Could not load WR matchups.");return b})
      .then(setWrBoard).catch(e=>setWrError(e.message));
  },[]);

  useEffect(()=>{
    if(sport==="NFL"||sport==="WNCAAB"||sport==="RECORD"||sportBoards[sport])return;
    setLoadingSport(sport);
    fetch(`/api/sport/${sport}`,{cache:"no-store"})
      .then(async r=>{
        const body=await r.json().catch(()=>({}));
        if(!r.ok)throw new Error(body?.error||`Could not load ${sport}.`);
        return body;
      })
      .then(d=>setSportBoards(prev=>({...prev,[sport]:d})))
      .catch(e=>setSportBoards(prev=>({...prev,[sport]:{status:"ERROR",message:e.message,games:[]}})))
      .finally(()=>setLoadingSport(""));
  },[sport,sportBoards]);

  useEffect(()=>{
    if(sport!=="WNCAAB")return;
    const controller=new AbortController();
    async function refresh(){
      try{
        const response=await fetch("/api/sport/WNCAAB",{cache:"no-store",signal:controller.signal});
        const board=await response.json();
        if(!response.ok)throw new Error(board.error||"Could not load women’s basketball.");
        setSportBoards(prev=>({...prev,WNCAAB:board}));
      }catch(error){
        if(error.name!=="AbortError"){
          setSportBoards(prev=>({...prev,WNCAAB:{status:"ERROR",message:error.message}}));
        }
      }
    }
    refresh();
    const timer=setInterval(refresh,5*60*1000);
    return()=>{controller.abort();clearInterval(timer)};
  },[sport]);

  const nflGames=useMemo(()=>{
    const list=nfl?.games||[];
    if(nflFilter==="ALL")return list;
    if(nflFilter==="HOT")return list.filter(g=>g.isHot).sort((a,b)=>(a.hotRank||99)-(b.hotRank||99));
    if(["SPREAD","WR","TD","QB","TEAM_TOTALS","TRAP"].includes(nflFilter))return [];
    return list.filter(g=>g.side===nflFilter);
  },[nfl,nflFilter]);

  const environments=useMemo(()=>{
    const games=nfl?.games||[];
    const top=(fn,desc=true)=>[...games].sort((a,b)=>desc?fn(b)-fn(a):fn(a)-fn(b)).slice(0,3);
    const pace=g=>((g.awayProfile?.plays||0)+(g.homeProfile?.plays||0))/2;
    const weatherImpact=g=>{
      const note=String(g.modelNote||"");
      const m=note.match(/weather\s+(-?\d+(?:\.\d+)?)/i);
      return m?Math.abs(Number(m[1])):0;
    };
    const volatility=g=>{
      const quality=Number(g.dataQuality)||0;
      const disagreement=Math.abs((g.awayProfile?.gameTotal||g.total)-(g.homeProfile?.gameTotal||g.total));
      return (1-quality)*55+Math.min(35,disagreement*2)+weatherImpact(g)*4;
    };
    return[
      {title:"🔥 Shootout Alert",note:"Highest projected scoring environments",games:top(g=>g.projected||0,true),value:g=>`${one(g.projected)} model`},
      {title:"🧊 Grind Game",note:"Lowest projected scoring environments",games:top(g=>g.projected||0,false),value:g=>`${one(g.projected)} model`},
      {title:"⚡ Volatility Alert",note:"More uncertainty and scoring disagreement",games:top(volatility,true),value:g=>`Score ${Math.round(volatility(g))}`},
      {title:"🎯 Strongest Edge",note:"Largest model vs market total gap",games:top(g=>Math.abs(g.edge||0),true),value:g=>`${g.edge>0?"+":""}${one(g.edge)} edge`},
      {title:"🌦️ Weather Impact",note:"Largest modeled weather effect",games:top(weatherImpact,true),value:g=>g.weather?.label||"Weather neutral"},
      {title:"🏃 Pace Matchup",note:"Highest combined recent play pace",games:top(pace,true),value:g=>`${one(pace(g))} plays`}
    ];
  },[nfl]);

  const activeBoard=sport==="NFL"?nfl:sportBoards[sport];
  const sportLabel=sport==="RECORD"?"Weekly Record":sport==="NCAAB"?"NCAA Men's Basketball":sport==="WNCAAB"?"NCAA Women’s Basketball":sport;
  const trapView=(sport==="NFL"&&nflFilter==="TRAP")||(sport==="NBA"&&nbaTab==="TRAP");
  const teamTotalsView=(sport==="NFL"&&nflFilter==="TEAM_TOTALS")||(sport==="NBA"&&nbaTab==="TEAM_TOTALS");
  const womenView=WOMEN_TABS.find(([id])=>id===womenTab)[1];
  const womenGames=(womenTab==="TOTALS"?activeBoard?.games:activeBoard?.winners)||[];

  return <main className="siteShell">
    <header className="topBar">
      <a className="brand" href="#" onClick={e=>{e.preventDefault();setSport("NFL")}}>
        <span className="brandMark">25</span>
        <span><strong>ALT25</strong><small>SPORTS TOTALS INTELLIGENCE</small></span>
      </a>
      <div className="liveChip"><span className="liveDot"/>{sport==="RECORD"?"WEEKLY RECORD":trapView?`${sport} TRAP WATCH`:teamTotalsView?`${sport} TEAM TOTALS`:sport==="WNCAAB"?"WOMEN’S COLLEGE BASKETBALL":sport==="NFL"?(nfl?.boardMode==="WAITING"?"NEXT SLATE":"NFL BOARD"):sport==="NBA"&&nbaTab==="WINNERS"?"NBA MATCH WINNERS":sport==="NBA"&&nbaTab==="POINTS"?"NBA PLAYER POINTS":sport==="NBA"&&nbaTab==="SPREADS"?"NBA BEST SPREADS":sport==="NBA"&&nbaTab==="DOG"?"NBA DOG + TOTAL":sport==="NBA"?"NBA ALL TOTALS":`${sport} TOP 3`}</div>
    </header>

    <section className="heroRevamp">
      <div>
        <div className="kicker">TOTALS ACROSS THE BOARD</div>
        <h1>Find the edge.<br/><span>Take the 2.5.</span></h1>
        <p>ALT25 analyzes totals across football, basketball and baseball. NFL gets the full board; NBA adds Dog + Total matchup research alongside totals for every game on the slate. Other sports surface the strongest model-rated totals using recent form, defense, location, rest and sport-specific context.</p>
      </div>
      {sport!=="RECORD"&&<div className="heroPanel">
        <span>Selected Sport</span>
        <strong>{sportLabel}</strong>
        <div>{sport==="WNCAAB"?womenView:sport==="NFL"?(nfl?.oddsMode||"Loading NFL"):(sport==="NBA"&&nbaTab==="WINNERS"?"Match Winners research":sport==="NBA"&&nbaTab==="POINTS"?"Player Points research":sport==="NBA"&&nbaTab==="SPREADS"?"Best Spreads research":sport==="NBA"&&nbaTab==="DOG"?"Dog + Total research":activeBoard?.status==="ACTIVE"?(sport==="NBA"?"All totals":"Top 3 totals"):activeBoard?.status||"Loading")}</div>
      </div>}
    </section>

    <nav className="sportTabs" aria-label="Sports">
      {SPORTS.map(([id,label])=><button key={id} type="button" className={sport===id?"active":""} onClick={()=>{setSport(id);if(id==="NBA")setNbaTab("TOTALS");if(id==="WNCAAB")setWomenTab("TOTALS")}}>{label}</button>)}
      <button type="button" className={sport==="RECORD"?"active":""} aria-pressed={sport==="RECORD"} onClick={()=>setSport("RECORD")}>Weekly Record</button>
    </nav>

    {sport==="RECORD"&&<WeeklyRecord/>}

    {sport==="WNCAAB"&&<>
      <nav className="tabBar" aria-label="NCAA women’s basketball views">
        {WOMEN_TABS.map(([id,label])=><button key={id} type="button" className={womenTab===id?"active":""} aria-pressed={womenTab===id} onClick={()=>setWomenTab(id)}>{label}</button>)}
      </nav>
      <section className="otherSportSection">
        {!activeBoard&&<div className="stateBox" role="status">Loading women’s basketball picks…</div>}
        {activeBoard&&activeBoard.status!=="ACTIVE"&&<div className={`stateBox ${activeBoard.status==="ERROR"?"errorBox":""}`}>{activeBoard.message}</div>}
        {activeBoard?.status==="ACTIVE"&&<>
          <section className="sportStatus">
            <div>
              <h2>{womenView}</h2>
              <p>{womenTab==="TOTALS"?"Over/under picks ranked by ALT25 Hot Score.":"One lean per posted moneyline matchup, ranked by estimated win probability."}</p>
            </div>
            <div className="sportMeta"><span>Odds updated <strong>{fmtUpdated(activeBoard.fetchedAt)}</strong></span></div>
          </section>
          {!womenGames.length&&<div className="stateBox">{womenTab==="TOTALS"?"No totals picks have enough recent game data yet.":"No moneylines are posted for this slate yet."}</div>}
          <div className="gameGrid">{womenGames.map(g=>womenTab==="TOTALS"?<SportCard key={g.id} g={g} sport="WNCAAB"/>:<CollegeWinnerCard key={g.id} game={g}/>)}</div>
        </>}
      </section>
    </>}

    {sport==="NFL"&&<>
      {nfl&&<section className="statusStrip">
        <div><span>Games</span><strong>{nfl.games?.length||0}</strong></div>
        <div><span>Odds refresh</span><strong>{nfl.oddsCacheHours||12}h</strong></div>
        <div><span>Last odds pull</span><strong>{fmtUpdated(nfl.oddsFetchedAt)}</strong></div>
        <div><span>Week</span><strong>{nfl.week||"—"}</strong></div>
      </section>}

      {!trapView&&!teamTotalsView&&nfl&&nfl.boardMode==="EARLY"&&<section className="lullBanner">
        <div><span className="sectionEyebrow">EARLY BOARD</span><h2>Next NFL slate is live.</h2><p>Totals are posted. Weather and injury information will sharpen automatically as kickoff gets closer.</p></div>
        <div className="readiness"><span className="ready">Odds ✓</span><span>Weather developing</span><span>Injuries developing</span><span>Model active</span></div>
      </section>}

      {!trapView&&!teamTotalsView&&nfl&&nfl.boardMode==="WAITING"&&<section className="lullBanner">
        <div><span className="sectionEyebrow">NEXT NFL SLATE</span><h2>Lines are loading.</h2><p>The matchups are here. ALT25 will turn them into picks automatically when totals post.</p></div>
        <div className="readiness"><span>Odds pending</span><span>Schedule ✓</span><span>Model standing by</span></div>
      </section>}

      {!trapView&&!teamTotalsView&&nfl&&nfl.boardMode==="WAITING"&&nfl.upcomingSchedule?.length>0&&<section className="schedulePreview">
        <div className="sectionTitle"><div><span className="sectionEyebrow">UPCOMING</span><h2>NFL Week {nfl.week}</h2></div></div>
        <div className="previewGrid">{nfl.upcomingSchedule.map((g,i)=><div className="previewCard" key={i}><span>{fmt(g.kickoff)}</span><strong>{g.away} @ {g.home}</strong><small>Waiting for total</small></div>)}</div>
      </section>}

      <nav className="tabBar" aria-label="NFL filters">
        {NFL_FILTERS.map(([id,label])=><button key={id} type="button" className={nflFilter===id?"active":""} aria-pressed={nflFilter===id} onClick={()=>setNflFilter(id)}>{label}</button>)}
      </nav>

      {!trapView&&!teamTotalsView&&nfl&&nfl.boardMode!=="WAITING"&&nfl.games?.length>0&&<section className="environmentSection">
        <div className="sectionTitle">
          <div>
            <span className="sectionEyebrow">NFL GAME ENVIRONMENT</span>
            <h2>Game Environment Board</h2>
            <p className="wrIntro">Quick-read rankings built from the same ALT25 totals model — no extra odds market required.</p>
          </div>
        </div>
        <div className="environmentGrid">
          {environments.map((group,i)=><div className="environmentBox" key={i}>
            <div className="environmentHead"><strong>{group.title}</strong><span>{group.note}</span></div>
            <div className="environmentRows">
              {group.games.map((g,j)=><div className="environmentRow" key={`${group.title}-${j}`}>
                <span className="envRank">#{j+1}</span>
                <div><strong>{g.away} @ {g.home}</strong><small>{fmt(g.kickoff)}</small></div>
                <b>{group.value(g)}</b>
              </div>)}
            </div>
          </div>)}
        </div>
      </section>}

      {["TD","QB"].includes(nflFilter)&&<NflPlayerResearch mode={nflFilter}/>}

      {nfl&&nfl.boardMode!=="WAITING"&&nflFilter==="WR"&&<section className="wrSection">
        <div className="sectionTitle">
          <div>
            <span className="sectionEyebrow">NFL RECEIVING MATCHUPS</span>
            <h2>🎯 Top 5 WR ALT Matchups</h2>
            <p className="wrIntro">Wide receivers facing a bottom-10 defense in opponent passing yards per completion. Ranked using matchup weakness plus the receiver's season production.</p>
          </div>
          {wrBoard&&<span className="wrWeek">Week {wrBoard.week}</span>}
        </div>
        {!wrBoard&&!wrError&&<div className="stateBox">Building WR matchup board…</div>}
        {wrError&&<div className="stateBox errorBox">{wrError}</div>}
        {wrBoard&&wrBoard.players?.length===0&&<div className="stateBox">
          <strong>No WR cards loaded yet.</strong>
          <div style={{marginTop:6}}>Week {wrBoard.week} data check: {wrBoard.diagnostics?.completedGamesFound??0} completed games • {wrBoard.diagnostics?.defensesMeasured??0} defenses measured • {wrBoard.diagnostics?.qualifyingOffenses??0} qualifying offenses • {wrBoard.diagnostics?.wrCandidates??0} WR candidates.</div>
        </div>}
        {wrBoard&&wrBoard.players?.length>0&&<>
          <div className="wrGrid">{wrBoard.players.slice(0,5).map(w=><article className="wrCard" key={`${w.rank}-${w.athleteId}`}>
            <div className="wrRank">#{w.rank}</div>
            <div className="wrMain"><strong>{w.player}</strong><span>{w.team} vs {w.opponent}</span></div>
            <div className="wrMetric"><span>DEF YDS/COMP</span><strong>{w.oppYardsPerCompletion}</strong><small>Defense rank #{w.defenseRank}</small></div>
            <div className="wrMetric"><span>REC YDS/G</span><strong>{w.yardsPerGame??"—"}</strong><small>{w.yardsPerReception??"—"} YPR</small></div>
            <div className="wrMetric score"><span>MATCHUP</span><strong>{w.matchupScore}</strong><small>ranking score</small></div>
          </article>)}</div>
          <div className="wrNote">Matchup Score is a ranking score, not a win probability. No player-prop Odds API market is used.</div>
        </>}
      </section>}

      {!trapView&&!teamTotalsView&&error&&<div className="stateBox errorBox">{error}</div>}
      {!trapView&&!teamTotalsView&&!nfl&&!error&&<div className="stateBox">Building the NFL board…</div>}

      {nfl&&nfl.boardMode!=="WAITING"&&!["SPREAD","WR","TD","QB","TEAM_TOTALS","TRAP"].includes(nflFilter)&&<section className="boardSection">
        <div className="boardHeading"><div><span className="sectionEyebrow">NFL</span><h2>{nflFilter==="ALL"?"Full Board":nflFilter==="HOT"?"Top 5 Hot Picks":`${nflFilter} Picks`}</h2></div><span>{nflGames.length} games</span></div>
        <div className="gameGrid">{nflGames.map((g,i)=><NflCard g={g} key={`${g.away}-${g.home}-${i}`}/>)}</div>
      </section>}

      {nfl&&nfl.boardMode!=="WAITING"&&nflFilter==="SPREAD"&&<section className="boardSection">
        <div className="boardHeading">
          <div><span className="sectionEyebrow">NFL SPREADS</span><h2>🏈 Top 5 Best Spreads</h2><p className="wrIntro">Consensus spread market ranked with recent scoring margin, home/away context and injury pressure. ALT25 shifts the selected side 2.5 points in its favor.</p></div>
          <span>{nfl.spreadPicks?.length||0} picks</span>
        </div>
        {(!nfl.spreadPicks||nfl.spreadPicks.length===0)&&<div className="stateBox">Spread lines are not available yet for this slate.</div>}
        <div className="gameGrid">{(nfl.spreadPicks||[]).map((g,i)=><SpreadCard g={g} key={`${g.away}-${g.home}-${i}`}/>)}</div>
        <div className="wrNote">Spread Matchup Score is a ranking score, not a win probability. Spread odds use a separate 12-hour cache to keep Odds API usage very low.</div>
      </section>}
    </>}

    {sport==="NBA"&&<nav className="tabBar" aria-label="NBA views">
      <button type="button" className={nbaTab==="TOTALS"?"active":""} aria-pressed={nbaTab==="TOTALS"} onClick={()=>setNbaTab("TOTALS")}>All Totals</button>
      <button type="button" className={nbaTab==="TEAM_TOTALS"?"active":""} aria-pressed={nbaTab==="TEAM_TOTALS"} onClick={()=>setNbaTab("TEAM_TOTALS")}>Team Totals</button>
      <button type="button" className={nbaTab==="TRAP"?"active":""} aria-pressed={nbaTab==="TRAP"} onClick={()=>setNbaTab("TRAP")}>Trap Watch</button>
      <button type="button" className={nbaTab==="WINNERS"?"active":""} aria-pressed={nbaTab==="WINNERS"} onClick={()=>setNbaTab("WINNERS")}>Match Winners</button>
      <button type="button" className={nbaTab==="DOG"?"active":""} aria-pressed={nbaTab==="DOG"} onClick={()=>setNbaTab("DOG")}>Dog + Total</button>
      <button type="button" className={nbaTab==="SPREADS"?"active":""} aria-pressed={nbaTab==="SPREADS"} onClick={()=>setNbaTab("SPREADS")}>Best Spreads</button>
      <button type="button" className={nbaTab==="POINTS"?"active":""} aria-pressed={nbaTab==="POINTS"} onClick={()=>setNbaTab("POINTS")}>Player Points</button>
    </nav>}
    {sport==="NBA"&&<NbaMatchWinners visible={nbaTab==="WINNERS"}/>}
    {sport==="NBA"&&nbaTab==="DOG"&&<NbaDogTotal/>}
    {sport==="NBA"&&nbaTab==="SPREADS"&&<NbaSpreads/>}
    {sport==="NBA"&&nbaTab==="POINTS"&&<NbaPlayerPoints/>}

    {trapView&&<TrapWatch key={sport} sport={sport} board={activeBoard} formatGameTime={fmt}/>}
    {teamTotalsView&&<TeamTotals
      sport={sport}
      board={activeBoard}
      error={sport==="NFL"?error:activeBoard?.status==="ERROR"?activeBoard.message:""}
      formatGameTime={fmt}
      formatSnapshot={fmtUpdated}
    />}

    {sport!=="RECORD"&&sport!=="WNCAAB"&&sport!=="NFL"&&(sport!=="NBA"||nbaTab==="TOTALS")&&<section className="otherSportSection">
      {loadingSport===sport&&!sportBoards[sport]&&<div className="stateBox">Loading {sport} totals…</div>}

      {sportBoards[sport]&&sportBoards[sport].status==="OFFSEASON"&&<div className="seasonState">
        <span className="sectionEyebrow">{sport}</span><h2>Season not active.</h2><p>{sportBoards[sport].message} This tab will activate automatically when the league returns.</p>
      </div>}

      {sportBoards[sport]&&sportBoards[sport].status==="WAITING"&&<div className="seasonState">
        <span className="sectionEyebrow">{sport}</span><h2>Waiting for totals.</h2><p>{sportBoards[sport].message}</p>
      </div>}

      {sportBoards[sport]&&sportBoards[sport].status==="ERROR"&&<div className="stateBox errorBox">{sportBoards[sport].message}</div>}

      {sportBoards[sport]&&sportBoards[sport].status==="ACTIVE"&&<>
        <section className="sportStatus">
          <div><span className="sectionEyebrow">{sportLabel}</span><h2>{sport==="NBA"?"All NBA Totals":sport==="NCAAB"?"Top 3 Totals":`Top ${sportBoards[sport].games.length} Totals`}</h2><p>{sport==="NBA"?`ALT25 shows a model-rated total for all ${sportBoards[sport].slateGames} games with posted totals on the next slate.`:`ALT25 analyzed ${sportBoards[sport].slateGames} games in the next slate and shows up to three model-rated totals.`} Model: {sportBoards[sport].modelVersion||"smart-v2"}.</p></div>
          <div className="sportMeta"><span>Odds cache <strong>{sportBoards[sport].cacheHours}h</strong></span><span>Updated <strong>{fmtUpdated(sportBoards[sport].fetchedAt)}</strong></span></div>
        </section>
        {sport==="NCAAB"&&!sportBoards[sport].games.length&&<div className="stateBox">Waiting for enough recent team results to make a totals pick.</div>}
        <div className="gameGrid">{sportBoards[sport].games.map((g,i)=><SportCard g={g} sport={sport} key={`${g.away}-${g.home}-${i}`}/>)}</div>
      </>}
    </section>}

    <footer className="footerRevamp">
      <div><strong>ALT25</strong><span>Sports Totals Intelligence</span></div>
      <div>
        <p>Hot Score ranks picks. NFL uses the full ALT25 model. Where available, the model uses late-season context and probable-starting-pitcher ERA for MLB.</p>
        <OddsCreditStatus/>
      </div>
    </footer>
  </main>;
}
