"use client";

import {useEffect,useState} from "react";
import {addDays,easternDay,mondayOf,RECORD_SPORTS,summarizePicks} from "../../lib/weeklyRecord.mjs";

const dayFormat = new Intl.DateTimeFormat("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
const dateLabel = day=>dayFormat.format(new Date(day+"T00:00:00Z"));
const weekLabel = day=>`${dateLabel(day)} – ${dateLabel(addDays(day,6))}, ${addDays(day,6).slice(0,4)}`;
const percentages = value=>value===null?"—":`${value.toFixed(1)}%`;
const results = {WIN:"Win",LOSS:"Loss",PUSH:"Push",PENDING:"Pending",VOID:"Void"};

export default function WeeklyRecord(){
  const [record,setRecord] = useState(null);
  const [week,setWeek] = useState("");
  const [sport,setSport] = useState("");
  const [error,setError] = useState("");

  useEffect(()=>{
    const controller = new AbortController();
    fetch("/api/weekly-record",{cache:"no-store",signal:controller.signal})
      .then(response=>{
        if (!response.ok) throw new Error("Weekly record is temporarily unavailable.");
        return response.json();
      })
      .then(setRecord)
      .catch(error=>{if(error.name!=="AbortError")setError(error.message)});
    return()=>controller.abort();
  },[]);

  const currentWeek = mondayOf(easternDay(Date.now()));
  const selectedWeek = week || currentWeek;
  const weeks = [...new Set([currentWeek,...(record?.picks ?? []).map(pick=>mondayOf(pick.gameDay))])].sort().reverse();
  const weekly = (record?.picks ?? []).filter(pick=>mondayOf(pick.gameDay)===selectedWeek);
  const shown = weekly.filter(pick=>!sport||pick.sport===sport);
  const totals = summarizePicks(shown);
  const sportRows = Object.entries(RECORD_SPORTS).map(([id,config])=>({
    id,label:config.label, totals:summarizePicks(weekly.filter(pick=>pick.sport===id))
  }));

  return <section className="boardSection">
    <div className="sportStatus">
      <div>
        <h2>Weekly Record</h2>
        <p>Each sport’s #1 game-total pick, saved before kickoff and graded against the original ALT25 line. NFL logs one per league week. Other sports log one per daily slate.</p>
        {record&&<p>Tracking since {dateLabel(record.startDate)}, {record.startDate.slice(0,4)}. Weeks run Monday through Sunday, Eastern time.</p>}
      </div>
    </div>
    {error&&<div className="stateBox errorBox" role="alert">{error}</div>}
    {!record&&!error&&<div className="stateBox" role="status">Loading weekly results…</div>}
    {record&&<>
      <div className="recordFilters">
        <label>Week<select value={selectedWeek} onChange={e=>setWeek(e.target.value)}>
          {weeks.map(day=><option value={day} key={day}>{weekLabel(day)}</option>)}
        </select></label>
        <label>Sport<select value={sport} onChange={e=>setSport(e.target.value)}>
          <option value="">All sports</option>
          {Object.entries(RECORD_SPORTS).map(([id,config])=><option key={id} value={id}>{config.label}</option>)}
        </select></label>
      </div>
      <div className="statusStrip">
        <div><span>Wins</span><strong>{totals.WIN}</strong></div>
        <div><span>Losses</span><strong>{totals.LOSS}</strong></div>
        <div><span>Pushes</span><strong>{totals.PUSH}</strong></div>
        <div><span>Win rate</span><strong>{percentages(totals.winRate)}</strong></div>
        <div><span>Pending</span><strong>{totals.PENDING}</strong></div>
        {totals.VOID>0&&<div><span>Void</span><strong>{totals.VOID}</strong></div>}
      </div>
      {!sport&&<details className="why">
        <summary>Record by sport</summary>
        <div className="whyBody pointsTableWrap">
          <table className="pointsTable">
            <thead><tr><th scope="col">Sport</th><th scope="col">W</th><th scope="col">L</th><th scope="col">Push</th><th scope="col">Pending</th><th scope="col">Win rate</th></tr></thead>
            <tbody>{sportRows.map(({id,label,totals})=><tr key={id}>
              <th scope="row">{label}</th><td>{totals.WIN}</td><td>{totals.LOSS}</td><td>{totals.PUSH}</td><td>{totals.PENDING}</td><td>{percentages(totals.winRate)}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </details>}
      {!shown.length?<div className="stateBox">No #1 picks were recorded for this selection.</div>:<div className="pointsTableWrap recordResults">
        <table className="pointsTable">
          <thead><tr><th scope="col">Game date</th><th scope="col">Sport</th><th scope="col">Matchup</th><th scope="col">Recorded pick</th><th scope="col">Final total</th><th scope="col">Result</th></tr></thead>
          <tbody>{shown.map(pick=><tr key={pick.key}>
            <td>{dateLabel(pick.gameDay)}</td><td>{RECORD_SPORTS[pick.sport].label}</td><td>{pick.away} @ {pick.home}</td>
            <td><strong>{pick.side==="OVER"?"Over":"Under"} {pick.line}</strong></td>
            <td>{Number.isFinite(pick.awayScore)&&Number.isFinite(pick.homeScore)?pick.awayScore+pick.homeScore:"—"}</td>
            <td><span className={`pill record-${pick.result.toLowerCase()}`}>{results[pick.result]}</span></td>
          </tr>)}</tbody>
        </table>
      </div>}
      <p className="wrNote">Win rate is wins divided by wins plus losses. The record uses ALT25’s displayed totals and final game scores.</p>
    </>}
  </section>;
}
