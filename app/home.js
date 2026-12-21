import {isMeeting,upcoming,overview} from "./insights.js";
import {today} from "./core.js";

export function personalHome(d, mid, clock=Date.now(), day=today()){
  const {me,fees,total,a,birthdays}=overview(d,mid,day);
  const sessions=new Set((d.sessions||[]).map(s=>s.id));
  const ordered=d.events.filter(e=>upcoming(e,clock)).sort((x,y)=>
    (x.date+(x.time||"24:00")).localeCompare(y.date+(y.time||"24:00")));
  const meeting=ordered.find(e=>sessions.has(e.id)||isMeeting(e));
  return {me,fees,total,a,birthdays,meeting,events:ordered.filter(e=>e!==meeting)};
}
