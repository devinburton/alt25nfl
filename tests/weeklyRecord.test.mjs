import {test} from "node:test";
import assert from "node:assert/strict";
import {captureTopPick,mondayOf,settlePick,summarizePicks} from "../lib/weeklyRecord.mjs";

const now = Date.parse("2026-12-10T22:00:00Z");
const game = {away:"Butler Bulldogs",home:"DePaul Blue Demons",kickoff:"2026-12-11T00:00:00Z",rank:1,side:"UNDER",altLine:161};
const pick = captureTopPick("WNCAAB",{games:[game]},now);
const event = {
  id:"100",date:game.kickoff,competitions:[{
    status:{type:{name:"STATUS_FINAL",completed:true}},
    competitors:[
      {homeAway:"away",team:{displayName:game.away},score:"75"},
      {homeAway:"home",team:{displayName:game.home},score:"86"}
    ]
  }]
};

test("captures the published #1 only, on its Eastern slate day and before kickoff",()=>{
  assert.equal(pick.key,"WNCAAB-2026-12-10");
  assert.equal(pick.line,161);
  assert.equal(captureTopPick("WNCAAB",{games:[{...game,rank:2}]},now),null);
  assert.equal(captureTopPick("WNCAAB",{games:[game]},Date.parse(game.kickoff)),null);
  assert.equal(captureTopPick("WNCAAB",{games:[{...game,kickoff:"2026-12-11T23:00:00Z"}]},now),null);
  assert.equal(mondayOf(pick.gameDay),"2026-12-07");
});

test("NFL keys separate regular and postseason weeks",()=>{
  const board = {week:1,year:2026,games:[{...game,id:"100",hotRank:1}]};
  assert.equal(captureTopPick("NFL",board,now).key,"NFL-2026-2-1");
  assert.equal(captureTopPick("NFL",{...board,seasonType:3},now).key,"NFL-2026-3-1");
});

test("settles wins, losses and pushes against the saved line",()=>{
  const settle = (line,side="UNDER")=>settlePick({...pick,line,side},[event],now).result;
  assert.equal(settle(161),"PUSH");
  assert.equal(settle(162),"WIN");
  assert.equal(settle(160),"LOSS");
  assert.equal(settle(160,"OVER"),"WIN");
  const withWrongTeam = structuredClone(event);
  withWrongTeam.competitions[0].competitors[0].team.displayName = "Other Bulldogs";
  assert.equal(settlePick(pick,[withWrongTeam],now).result,"PENDING");
  const canceled = structuredClone(event);
  canceled.competitions[0].status.type.name = "STATUS_CANCELED";
  assert.equal(settlePick(pick,[canceled],now).result,"VOID");
  assert.equal(summarizePicks(["WIN","WIN","LOSS","PUSH","VOID","PENDING"].map(result=>({result}))).winRate,200/3);
});
