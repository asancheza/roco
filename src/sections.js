import {roadSection} from './courses.js';

const totals=(state)=>({points:state.points,jobs:state.delivered,skills:state.forks+state.apexes+state.momentum+(state.powers?.targets??0),missed:state.missedExits});
export function newSections(state) {
  return {index:0,time:0,start:totals(state),completed:[]};
}
function sectionResult(state,time,partial=false) {
  const tracker=state.sections,start=tracker.start;
  return {index:tracker.index,kind:roadSection(20-tracker.index*300,state.course).kind,
    time,duration:time-tracker.time,score:state.points-start.points,jobs:state.delivered-start.jobs,
    skills:totals(state).skills-start.skills,missed:state.missedExits-start.missed,partial};
}
export function trackSections(state,previousZ,previousTime) {
  if(!state.sections||state.sections.completed.length>=64)return;
  const index=roadSection(state.z,state.course).index,tracker=state.sections;
  if(index<=tracker.index)return;
  const boundary=30-(tracker.index+1)*300;
  const fraction=Math.max(0,Math.min(1,(previousZ-boundary)/(previousZ-state.z)));
  const time=previousTime+(state.elapsed-previousTime)*fraction;
  tracker.completed.push(sectionResult(state,time));
  tracker.index=index;tracker.time=time;tracker.start=totals(state);
}
export function sectionResults(state) {
  if(!state.sections)return [];
  const tracker=state.sections;
  return [...tracker.completed,...(state.elapsed>tracker.time?[sectionResult(state,state.elapsed,true)]:[])];
}
