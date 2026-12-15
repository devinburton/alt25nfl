import { unstable_cache } from "next/cache";
import { requireOddsBudget, ODDS_CACHE_HOURS } from "./oddsBudget";

export const SPORT_CONFIG = {
  NCAA: {
    id: "NCAA",
    title: "NCAA Football",
    shortTitle: "NCAA",
    key: "americanfootball_ncaaf",
    espnPath: "football/college-football",
    cacheHours: ODDS_CACHE_HOURS.NCAA,
    recentGames: 4,
    edgeScale: 7,
    edgeCap: 10,
    slateMode: "week",
    modelType: "football"
  },
  NBA: {
    id: "NBA",
    title: "NBA",
    shortTitle: "NBA",
    key: "basketball_nba",
    espnPath: "basketball/nba",
    cacheHours: ODDS_CACHE_HOURS.NBA,
    recentGames: 5,
    edgeScale: 7,
    edgeCap: 12,
    slateMode: "day",
    modelType: "basketball"
  },
  WNBA: {
    id: "WNBA",
    title: "WNBA",
    shortTitle: "WNBA",
    key: "basketball_wnba",
    espnPath: "basketball/wnba",
    cacheHours: ODDS_CACHE_HOURS.WNBA,
    recentGames: 5,
    edgeScale: 6.5,
    edgeCap: 10,
    slateMode: "day",
    modelType: "basketball"
  },
  WNCAAB: {
    id: "WNCAAB",
    title: "NCAA Women’s Basketball",
    key: "basketball_wncaab",
    espnPath: "basketball/womens-college-basketball",
    espnGroup: 50,
    cacheHours: ODDS_CACHE_HOURS.WNCAAB,
    recentGames: 5,
    edgeScale: 7,
    edgeCap: 12,
    slateMode: "day",
    modelType: "basketball"
  },
  NCAAB: {
    id: "NCAAB",
    title: "NCAA Men's Basketball",
    key: "basketball_ncaab",
    espnPath: "basketball/mens-college-basketball",
    espnGroup: 50,
    cacheHours: ODDS_CACHE_HOURS.NCAAB,
    recentGames: 5,
    edgeScale: 7,
    edgeCap: 12,
    slateMode: "day",
    modelType: "basketball"
  },
  MLB: {
    id: "MLB",
    title: "Baseball",
    shortTitle: "MLB",
    key: "baseball_mlb",
    espnPath: "baseball/mlb",
    cacheHours: ODDS_CACHE_HOURS.MLB,
    recentGames: 7,
    edgeScale: 1.8,
    edgeCap: 3.5,
    slateMode: "day",
    modelType: "baseball"
  }
};

function median(values,postedLine=false){
  const nums=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!nums.length)return null;
  const m=Math.floor(nums.length/2);
  if(nums.length%2)return nums[m];
  return postedLine?nums[m-1]:(nums[m-1]+nums[m])/2;
}

async function fetchActiveSportsRaw(){
  const key=process.env.ODDS_API_KEY;
  if(!key)return [];
  const r=await fetch(`https://api.the-odds-api.com/v4/sports/?apiKey=${encodeURIComponent(key)}`,{cache:"no-store"});
  if(!r.ok)return [];
  return r.json();
}

const getActiveSportsCached=unstable_cache(
  fetchActiveSportsRaw,
  ["alt25-active-sports-v1"],
  {revalidate:21600}
);

export async function isSportActive(sportKey){
  const sports=await getActiveSportsCached();
  return sports.some(s=>s.key===sportKey&&s.active!==false);
}

async function fetchRawOdds(sportKey){
  const key=process.env.ODDS_API_KEY;
  if(!key)return{games:[],fetchedAt:null};

  const u=new URL(`https://api.the-odds-api.com/v4/sports/${sportKey}/odds`);
  u.searchParams.set("regions","us");
  const womenCollege=sportKey===SPORT_CONFIG.WNCAAB.key;
  const collegeBasketball=womenCollege||sportKey===SPORT_CONFIG.NCAAB.key;
  u.searchParams.set("markets",collegeBasketball?"totals,h2h":sportKey==="basketball_nba"?"totals,spreads":"totals");
  u.searchParams.set("oddsFormat","american");
  u.searchParams.set("apiKey",key);

  await requireOddsBudget();
  const r=await fetch(u,{cache:"no-store",signal:AbortSignal.timeout(10000)});
  if(!r.ok){
    if(r.status===404)return{games:[],fetchedAt:new Date().toISOString()};
    throw new Error(`Odds API returned ${r.status}`);
  }

  const data=await r.json();
  const games=data.map(e=>{
    const totals=[],awaySpreads=[],marketTimes=[],spreadQuotes=[],totalQuotes=[],moneylines=[];
    for(const b of e.bookmakers||[]){
      if(collegeBasketball){
        const outcomes=b.markets?.find(m=>m.key==="h2h")?.outcomes||[];
        const homePrice=outcomes.find(o=>o.name===e.home_team)?.price;
        const awayPrice=outcomes.find(o=>o.name===e.away_team)?.price;
        if([homePrice,awayPrice].every(price=>Number.isFinite(price)&&Math.abs(price)>=100)){
          moneylines.push({homePrice,awayPrice});
        }
      }
      const spread=(b.markets||[]).find(x=>x.key==="spreads");
      const awaySpread=spread?.outcomes?.find(x=>x.name===e.away_team);
      const homeSpread=spread?.outcomes?.find(x=>x.name===e.home_team);
      if(sportKey==="basketball_nba")for(const o of spread?.outcomes||[]){
        if(Number.isFinite(o.point)&&Number.isFinite(o.price)&&Math.abs(o.price)>=100)spreadQuotes.push({team:o.name,line:o.point,price:o.price,book:b.title||b.key,updatedAt:spread.last_update||b.last_update||null});
      }
      if(Number.isFinite(awaySpread?.point)&&Number.isFinite(homeSpread?.point)&&Math.abs(awaySpread.point+homeSpread.point)<0.01)awaySpreads.push(awaySpread.point);
      const m=(b.markets||[]).find(x=>x.key==="totals");
      for(const market of [m,spread])if(market?.last_update)marketTimes.push(market.last_update);
      for(const o of m?.outcomes||[]){
        if(["Over","Under"].includes(o.name)&&Number.isFinite(o.point)&&Number.isFinite(o.price)&&Math.abs(o.price)>=100)totalQuotes.push({side:o.name.toUpperCase(),line:o.point,price:o.price,book:b.title||b.key,updatedAt:m.last_update||b.last_update||null});
      }
      const over=m?.outcomes?.find(x=>x.name==="Over");
      if(Number.isFinite(over?.point))totals.push(Number(over.point));
    }
    return{
      id:e.id,
      away:e.away_team,
      home:e.home_team,
      kickoff:e.commence_time,
      total:median(totals,womenCollege),
      totalQuotes,
      booksCount:totals.length,
      awaySpread:median(awaySpreads),
      spreadBooksCount:awaySpreads.length,
      ...(sportKey==="basketball_nba"?{spreadQuotes}:{}),
      ...(collegeBasketball?{moneylines}:{}),
      marketUpdatedAt:marketTimes.length?new Date(median(marketTimes.map(x=>Date.parse(x)))).toISOString():null
    };
  }).filter(x=>Number.isFinite(x.total)||(collegeBasketball&&x.moneylines.length));

  return{games,fetchedAt:new Date().toISOString()};
}

const ncaafCached=unstable_cache(
  ()=>fetchRawOdds("americanfootball_ncaaf"),
  ["alt25-ncaaf-totals-quotes-v2"],
  {revalidate:ODDS_CACHE_HOURS.NCAA*3600}
);
const nbaCached=unstable_cache(
  ()=>fetchRawOdds("basketball_nba"),
  ["alt25-nba-totals-spreads-quotes-v4"],
  {revalidate:ODDS_CACHE_HOURS.NBA*3600}
);
const wnbaCached=unstable_cache(
  ()=>fetchRawOdds("basketball_wnba"),
  ["alt25-wnba-totals-quotes-v2"],
  {revalidate:ODDS_CACHE_HOURS.WNBA*3600}
);
const wncaabCached=unstable_cache(
  ()=>fetchRawOdds(SPORT_CONFIG.WNCAAB.key),
  ["alt25-wncaab-totals-moneylines-v1"],
  {revalidate:ODDS_CACHE_HOURS.WNCAAB*3600}
);
const ncaabCached=unstable_cache(
  ()=>fetchRawOdds(SPORT_CONFIG.NCAAB.key),
  ["alt25-ncaab-totals-moneylines-v2"],
  {revalidate:ODDS_CACHE_HOURS.NCAAB*3600}
);
const mlbCached=unstable_cache(
  ()=>fetchRawOdds("baseball_mlb"),
  ["alt25-mlb-totals-quotes-v2"],
  {revalidate:ODDS_CACHE_HOURS.MLB*3600}
);

export async function fetchSportOdds(id){
  if(id==="NCAA")return ncaafCached();
  if(id==="NBA")return nbaCached();
  if(id==="WNBA")return wnbaCached();
  if(id==="WNCAAB")return wncaabCached();
  if(id==="NCAAB")return ncaabCached();
  if(id==="MLB")return mlbCached();
  return{games:[],fetchedAt:null};
}
