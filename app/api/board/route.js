import{NextResponse}from"next/server";
import{getCurrentWeekBundle,getSeasonScoreboard,getTeamSummary,parseGameInjuries,getScheduleForDates,getUpcomingSchedule}from"../../../lib/espn";
import{fetchLiveNflTotals}from"../../../lib/liveOdds";
import{fetchLiveNflSpreads}from"../../../lib/liveSpreads";
import{getGameWeather}from"../../../lib/weather";
import{buildTeamProfile,injuryAdjustment}from"../../../lib/analytics";
import{analyzeGame}from"../../../lib/model";
import{analyzeSpreadGame}from"../../../lib/spreadModel";
import{analyzeMoneylineGame}from"../../../lib/moneylineModel";
import{getLateSeasonContext,contextAdjustment}from"../../../lib/seasonContext";
import{projectTeamTotals}from"../../../lib/teamTotalsModel";

export const dynamic="force-dynamic";
const norm=(s="")=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
const keyOf=g=>`${norm(g.away)}-${norm(g.home)}`;

function ymd(iso){
  const d=new Date(iso);
  const y=d.getUTCFullYear(),m=String(d.getUTCMonth()+1).padStart(2,"0"),day=String(d.getUTCDate()).padStart(2,"0");
  return `${y}${m}${day}`;
}

function easternWeekday(iso){
  return new Intl.DateTimeFormat("en-US",{weekday:"short",timeZone:"America/New_York"}).format(new Date(iso))
}

export async function GET(){
 try{
  const [current,oddsBundle,spreadBundle]=await Promise.all([getCurrentWeekBundle(),fetchLiveNflTotals(),fetchLiveNflSpreads()]);
  const allOdds=(oddsBundle.games||[]).filter(o=>new Date(o.kickoff).getTime()>Date.now()-3*60*60*1000);

  // If books have not posted the next slate yet, keep the site alive with upcoming schedule cards.
  if(!allOdds.length){
    const upcoming=await getUpcomingSchedule(9);
    const firstWeek=upcoming.find(g=>g.week)?.week??current.week;
    const slate=upcoming.filter(g=>!g.week||g.week===firstWeek);
    return NextResponse.json({
      updatedAt:new Date().toISOString(),
      oddsFetchedAt:oddsBundle.fetchedAt,
      oddsCacheHours:12,
      year:current.year,
      week:firstWeek,
      oddsMode:"WAITING FOR LINES",
      boardMode:"WAITING",
      modelVersion:"always-on-v1",
      altRule:2.5,
      games:[],
      upcomingSchedule:slate,
      parlay:[],
      sundayLottery:[]
    })
  }

  // Use the dates already present in the cached Odds API response to resolve ESPN week/event IDs.
  const schedule=await getScheduleForDates(allOdds.map(o=>ymd(o.kickoff)));
  const scheduleMap=new Map(schedule.map(s=>[keyOf(s),s]));

  // Attach ESPN metadata to each odds event.
  const merged=allOdds.map(o=>{
    const s=scheduleMap.get(keyOf(o));
    return{
      ...o,
      espnId:s?.id||null,
      week:s?.week||null,
      homeAbbr:s?.homeAbbr||null,
      awayAbbr:s?.awayAbbr||null,
      venue:s?.venue||""
    }
  }).sort((a,b)=>new Date(a.kickoff)-new Date(b.kickoff));

  // Pick the nearest NFL week represented by the upcoming odds board.
  const firstWithWeek=merged.find(g=>Number.isFinite(g.week));
  const targetWeek=firstWithWeek?.week??current.week;
  const firstKickoff=new Date(merged[0].kickoff).getTime();
  const fallbackEnd=firstKickoff+5*86400000;

  const slateOdds=merged.filter(g=>{
    if(Number.isFinite(g.week))return g.week===targetWeek;
    const t=new Date(g.kickoff).getTime();
    return t>=firstKickoff&&t<=fallbackEnd;
  });

  const spreadMap=new Map((spreadBundle.games||[]).map(s=>[keyOf(s),s]));
  const spreadsById=new Map((spreadBundle.games||[]).map(s=>[s.id,s]));
  const seasonGames=await getSeasonScoreboard(current.year,current.seasonType);

  const spreadCandidates=[];
  const moneylineCandidates=[];
  const rows=await Promise.all(slateOdds.map(async o=>{
    const s={
      id:o.espnId,
      kickoff:o.kickoff,
      week:o.week||targetWeek,
      home:o.home,
      away:o.away,
      homeAbbr:o.homeAbbr,
      awayAbbr:o.awayAbbr,
      venue:o.venue
    };

    const[weather,awayProfile,homeProfile,gameSummary]=await Promise.all([
      getGameWeather(s.home,s.kickoff),
      buildTeamProfile(s.away,seasonGames,s.kickoff),
      buildTeamProfile(s.home,seasonGames,s.kickoff),
      getTeamSummary(s.id)
    ]);

    const inj=parseGameInjuries(gameSummary),
          awayItems=inj[s.away]||[],
          homeItems=inj[s.home]||[];

    const seasonContext=await getLateSeasonContext({
      sportId:"NFL",
      espnPath:"football/nfl",
      game:s
    });
    const awayInjury=injuryAdjustment(awayItems);
    const homeInjury=injuryAdjustment(homeItems);

    const matchupSpread=spreadMap.get(keyOf(o));
    const spread=spreadsById.get(o.id)??(
      Math.abs(Date.parse(o.kickoff)-Date.parse(matchupSpread?.kickoff))<=4*3600000?matchupSpread:null
    );
    let projectedMargin;
    if(spread){
      const spreadPick=analyzeSpreadGame({
        ...s,
        homeSpread:spread.homeSpread,
        awaySpread:spread.awaySpread,
        booksCount:spread.booksCount,
        awayProfile,
        homeProfile,
        awayInjury,
        homeInjury
      });
      if(spreadPick)spreadCandidates.push(spreadPick);
      projectedMargin=spreadPick?.projectedMargin;

      const mlPick=analyzeMoneylineGame({
        ...s,
        homeMl:spread.homeMl,
        awayMl:spread.awayMl,
        booksCount:spread.booksCount,
        projectedMargin:spreadPick?.projectedMargin,
        awayProfile,
        homeProfile,
        awayInjury,
        homeInjury
      });
      if(mlPick)moneylineCandidates.push(mlPick);
    }

    const game=analyzeGame({
      ...s,
      total:o.total,
      booksCount:o.booksCount,
      weather,
      awayProfile,
      homeProfile,
      awayInjury,
      homeInjury,
      seasonContext,
      seasonContextEffect:contextAdjustment(seasonContext)
    });
    return {...game,teamTotals:projectTeamTotals(game,"NFL",spread?.homeSpread,projectedMargin)};
  }));

  const games=rows.filter(Boolean).sort((a,b)=>new Date(a.kickoff)-new Date(b.kickoff));
  const ranked=[...games].sort((a,b)=>(b.hotScore||0)-(a.hotScore||0)||Math.abs(b.edge||0)-Math.abs(a.edge||0));
  const hotIds=new Map(ranked.slice(0,5).map((g,i)=>[`${g.away}-${g.home}-${g.kickoff}`,i+1]));
  const decorated=games.map(g=>{
    const k=`${g.away}-${g.home}-${g.kickoff}`;
    return{...g,hotRank:hotIds.get(k)||null,isHot:hotIds.has(k)}
  });

  const spreadBoard=spreadCandidates
    .sort((a,b)=>(b.matchupScore||0)-(a.matchupScore||0)||(b.edge||0)-(a.edge||0))
    .map((g,i)=>({...g,rank:i+1}));

  const spreadPicks=spreadBoard.slice(0,5);

  const moneylineBoard=moneylineCandidates
    .sort((a,b)=>(b.probabilityGap||0)-(a.probabilityGap||0)||(b.matchupScore||0)-(a.matchupScore||0))
    .map((g,i)=>({...g,rank:i+1}));

  const probabilityGapPicks=moneylineBoard
    .filter(g=>g.probabilityGap>0)
    .slice(0,5);

  const nextKickoff=Math.min(...games.map(g=>new Date(g.kickoff).getTime()));
  const hoursToKickoff=(nextKickoff-Date.now())/3600000;
  const boardMode=hoursToKickoff>48?"EARLY":"ACTIVE";

  return NextResponse.json({
    updatedAt:new Date().toISOString(),
    oddsFetchedAt:oddsBundle.fetchedAt,
    oddsCacheHours:12,
    year:current.year,
    week:targetWeek,
    seasonType:current.seasonType,
    oddsMode:boardMode==="EARLY"?"EARLY CONSENSUS":"LIVE CONSENSUS",
    boardMode,
    modelVersion:"always-on-v1",
    altRule:2.5,
    games:decorated,
    spreadBoard,
    spreadPicks,
    moneylineBoard,
    probabilityGapPicks,
    spreadFetchedAt:spreadBundle.fetchedAt,
    spreadCacheHours:24,
    upcomingSchedule:[],
  })
 }catch(e){
  return NextResponse.json({error:e.message||"Unable to build board"},{status:500})
 }
}
