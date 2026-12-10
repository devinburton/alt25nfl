import {readFile, writeFile} from "node:fs/promises";
import {addDays, captureTopPick, easternDay, RECORD_SPORTS, RECORD_START, settlePick} from "../lib/weeklyRecord.mjs";

const [path, seedPath] = process.argv.slice(2);
if (!path) throw new Error("Expected a weekly record file path.");
const record = JSON.parse(await readFile(path,"utf8"));
if (record.startDate !== RECORD_START || !Array.isArray(record.picks)) throw new Error("Unexpected weekly record format");
const seed = seedPath ? JSON.parse(await readFile(seedPath,"utf8")) : null;
const today = easternDay(Date.now());
const pendingBoards = Object.entries(RECORD_SPORTS).filter(([id]) =>
  id==="NFL" || !record.picks.some(pick=>pick.key===`${id}-${today}`)
);
const before = JSON.stringify(record);
const saved = new Set(record.picks.map(pick=>pick.key));

async function getJson(url) {
  const response = await fetch(url,{signal:AbortSignal.timeout(55_000)});
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

await Promise.all(pendingBoards.map(async ([id,config])=>{
  try {
    const board = seed ? seed.boards[id] : await getJson(`https://alt25.bet/api/${config.board ?? `sport/${id}`}`);
    if (!board) return;
    const pick = captureTopPick(id,board,seed ? Date.parse(seed.capturedAt) : Date.now());
    if (pick && !saved.has(pick.key)) {
      record.picks.push(pick);
      saved.add(pick.key);
      console.log(`Saved ${pick.key} · ${pick.away} at ${pick.home} · ${pick.side} ${pick.line}`);
    }
  } catch (error) {
    console.warn(`Could not check ${id}: ${error.message}`);
  }
}));

const scoreboards = new Map();
function scoreboard(pick) {
  const key = `${pick.sport}-${pick.gameDay}`;
  if (!scoreboards.has(key)) {
    const sport = RECORD_SPORTS[pick.sport];
    const dates = [addDays(pick.gameDay,-1),addDays(pick.gameDay,1)].map(date=>date.replaceAll("-","")).join("-");
    const url = `https://site.api.espn.com/apis/site/v2/sports/${sport.path}/scoreboard?dates=${dates}&limit=1000${sport.college ? "&groups=50" : ""}`;
    scoreboards.set(key,getJson(url).then(data=>data.events ?? []).catch(error=>{
      console.warn(`Could not check scores for ${key}: ${error.message}`);
      return [];
    }));
  }
  return scoreboards.get(key);
}

if (!seed) {
  const now = Date.now();
  record.picks = await Promise.all(record.picks.map(async pick=>{
    if (pick.result!=="PENDING" || Date.parse(pick.kickoff)+2*60*60_000>now) return pick;
    return settlePick(pick,await scoreboard(pick),now);
  }));
}
record.picks.sort((a,b)=>a.kickoff.localeCompare(b.kickoff)||a.key.localeCompare(b.key));
if (JSON.stringify(record)!==before) {
  record.updatedAt = new Date().toISOString();
  await writeFile(path,JSON.stringify(record,null,2)+"\n");
}
