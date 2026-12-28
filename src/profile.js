import { LEVELS, EQUIPMENT } from './levels.js';
import { resultFor } from './game.js';
import {VEHICLES} from './fleet.js';
import {validMasteryBank,recordMastery} from './mastery.js';
import {COURSES,challengeKey,courseDuration} from './courses.js';
import {sectionResults} from './sections.js';

export const PROFILE_KEY = 'roco-progress-v1';
export const MEDALS = { none: 'No medal', bronze: 'Bronze', silver: 'Silver', gold: 'Gold' };
const ranks = ['none', 'bronze', 'silver', 'gold'];
export function emptyProfile() {
  return { version: 1, unlocked: 0, equipment: 'balanced', vehicle:'roco',handling:'steering',graphics:'auto',steering:{},fleet:{},mastery:{},challenges:{},quickRuns:0,...emptyBank() };
}
function emptyBank() {return {records:Array(LEVELS.length).fill(null),arcadeRecords:Array(LEVELS.length).fill(null),ghosts:Array(LEVELS.length).fill(null)};}
const noRecords=Object.freeze(Array(LEVELS.length).fill(null));
export function recordsFor(profile,mode,vehicle='roco',handling='arcade') {
  const key=mode==='arcade'?'arcadeRecords':'records';
  if(handling==='steering'&&vehicle!=='roco')return profile.steering?.[vehicle]?.[key]??noRecords;
  return vehicle==='roco'?profile[key]:profile.fleet[vehicle]?.[key]??noRecords;
}
export function runRecord(profile,state) {
  return state.course?profile.challenges?.[challengeKey(state.course,state.mix)]??null:recordsFor(profile,state.mode,state.vehicle,state.handling)[state.level];
}
export function ghostFor(profile,level,vehicle='roco',course=null,mix=0,handling='arcade') {
  return course?profile.challenges?.[challengeKey(course,mix)]?.ghost??null:
    (handling==='steering'&&vehicle!=='roco'?profile.steering?.[vehicle]:vehicle==='roco'?profile:profile.fleet[vehicle])?.ghosts[level]??null;
}
export function saveGhost(profile,state,trace) {
  if(state.course)profile.challenges[challengeKey(state.course,state.mix)].ghost=trace;
  else (state.handling==='steering'?profile.steering[state.vehicle]:state.vehicle==='roco'?profile:profile.fleet[state.vehicle]).ghosts[state.level]=trace;
}
function validRecord(r,arcade=false) {
  return r===null||Boolean(r&&Number.isFinite(r.score)&&r.score>=0&&Number.isFinite(r.time)&&r.time>=0
    &&Number.isFinite(r.average)&&r.average>=0&&r.average<=100
    &&(arcade?['none','bronze','silver','gold']:['bronze','silver','gold']).includes(r.medal)
    &&(!arcade||Number.isInteger(r.delivered)&&r.delivered>=0));
}
function validGhost(trace) {
  return trace===null||Array.isArray(trace)&&trace.length>=2&&trace.length<=1200
    &&trace.every((point,i)=>Array.isArray(point)&&point.length===5&&point.every(Number.isFinite)
      &&point[0]>=0&&(i===0||point[0]>trace[i-1][0]));
}
function validBank(bank) {
  return bank&&['records','arcadeRecords','ghosts'].every((key)=>Array.isArray(bank[key])&&bank[key].length===LEVELS.length
    &&bank[key].every((item)=>key==='ghosts'?validGhost(item):validRecord(item,key==='arcadeRecords')));
}
const challengeKeys=new Set(COURSES.flatMap((course)=>[0,1,2].map((mix)=>challengeKey(course.id,mix))));
function validSections(rows,limit) {
  return Array.isArray(rows)&&rows.length<=64&&rows.every((row,i)=>row&&Number.isInteger(row.index)&&row.index>=0
    &&(i===0||row.index>rows[i-1].index)&&Number.isFinite(row.time)&&row.time>=0&&row.time<=limit
    &&Number.isFinite(row.duration)&&row.duration>0&&row.duration<=row.time
    &&Number.isFinite(row.score)&&Math.abs(row.score)<=99999999
    &&['launch','sweeper','tunnel','bridge','coast','split'].includes(row.kind)
    &&['jobs','skills','missed'].every((key)=>Number.isInteger(row[key])&&row[key]>=0)
    &&typeof row.partial==='boolean');
}
function validChallenges(bank) {
  return bank&&typeof bank==='object'&&!Array.isArray(bank)
    &&Object.entries(bank).every(([key,record])=>challengeKeys.has(key)&&record&&validRecord(record,true)
      &&record.time===courseDuration(key.slice(0,key.lastIndexOf(':')))&&Number.isSafeInteger(record.runs)&&record.runs>0
      &&(record.sections===undefined||validSections(record.sections,record.time))
      &&(record.sectionBests===undefined||validSections(record.sectionBests,record.time))
      &&validGhost(record.ghost)&&(record.ghost===null||record.ghost.length<=300));
}
export function readProfile(storage) {
  const raw = storage.getItem(PROFILE_KEY);
  if (raw === null) return emptyProfile();
  const profile = JSON.parse(raw);
  if (!profile || profile.version !== 1 || !Number.isInteger(profile.unlocked) || profile.unlocked < 0 || profile.unlocked >= LEVELS.length
    || !EQUIPMENT.some((item) => item.id === profile.equipment && item.unlock <= profile.unlocked)
    || profile.vehicle!==undefined&&!VEHICLES.some((item)=>item.id===profile.vehicle)
    || profile.mastery!==undefined&&!validMasteryBank(profile.mastery)
    || profile.challenges!==undefined&&!validChallenges(profile.challenges)
    || profile.quickRuns!==undefined&&(!Number.isSafeInteger(profile.quickRuns)||profile.quickRuns<0)
    || profile.handling!==undefined&&!['arcade','steering'].includes(profile.handling)
    || profile.graphics!==undefined&&!['auto','high','low'].includes(profile.graphics)
    || profile.steering!==undefined&&(!profile.steering||typeof profile.steering!=='object'||Array.isArray(profile.steering)
      ||Object.entries(profile.steering).some(([id,bank])=>!VEHICLES.some((item)=>item.id===id&&id!=='roco')||!validBank(bank)))
    || profile.fleet!==undefined&&(!profile.fleet||typeof profile.fleet!=='object'||Array.isArray(profile.fleet)
      ||Object.entries(profile.fleet).some(([id,bank])=>!VEHICLES.some((item)=>item.id===id&&id!=='roco')||!validBank(bank)))
    || !Array.isArray(profile.records) || ![3,6,LEVELS.length].includes(profile.records.length)
    || profile.records.some((r)=>!validRecord(r))
    || profile.arcadeRecords!==undefined&&(!Array.isArray(profile.arcadeRecords)||![6,LEVELS.length].includes(profile.arcadeRecords.length)||profile.arcadeRecords.some((r)=>!validRecord(r,true)))
    || profile.ghosts!==undefined&&(!Array.isArray(profile.ghosts)||profile.ghosts.length!==LEVELS.length||profile.ghosts.some((trace)=>!validGhost(trace))))
    throw new Error('Saved progress has an invalid format.');
  while(profile.records.length<LEVELS.length) profile.records.push(null);
  profile.arcadeRecords??=Array(LEVELS.length).fill(null);
  while(profile.arcadeRecords.length<LEVELS.length)profile.arcadeRecords.push(null);
  profile.ghosts??=Array(LEVELS.length).fill(null);
  profile.vehicle??='roco';
  profile.fleet??={};
  profile.mastery??={};
  profile.challenges??={};
  profile.quickRuns??=0;
  profile.handling??='arcade';
  profile.graphics??='auto';
  profile.steering??={};
  return profile;
}
export function writeProfile(storage, profile) {
  storage.setItem(PROFILE_KEY, JSON.stringify(profile));
}
export function recordRun(profile, state) {
  if(state.assisted)throw new Error('Assisted runs cannot set competitive records or mastery.');
  const arcade=state.mode==='arcade';
  if (state.phase !== 'finished' || (arcade?state.timeLeft!==0:state.delivered !== 3)) throw new Error('The shift has not finished.');
  const result = resultFor(state);
  if(state.course) {
    const duration=courseDuration(state.course);
    if(Math.abs(state.elapsed-duration)>1e-6)throw new Error('The fixed-time run has not finished.');
    const key=challengeKey(state.course,state.mix),previous=profile.challenges?.[key];
    const sections=sectionResults(state),best=new Map((previous?.sectionBests??[]).map((row)=>[row.index,row]));
    for(const row of sections.filter((row)=>!row.partial))if(!best.has(row.index)||row.score>best.get(row.index).score)best.set(row.index,row);
    return {...profile,quickRuns:(profile.quickRuns??0)+1,mastery:recordMastery(profile,state),
      challenges:{...profile.challenges,[key]:{
        score:Math.max(previous?.score??0,result.score),time:duration,average:Math.max(previous?.average??0,result.average),
        medal:previous&&ranks.indexOf(previous.medal)>ranks.indexOf(result.medal)?previous.medal:result.medal,
        delivered:Math.max(previous?.delivered??0,state.delivered),runs:(previous?.runs??0)+1,ghost:previous?.ghost??null,
        ...(state.sections?{sections:!previous||result.score>=previous.score?sections:previous.sections??[],
          sectionBests:[...best.values()].sort((a,b)=>a.index-b.index)}:{}),
      }}};
  }
  const key=arcade?'arcadeRecords':'records';
  const vehicle=state.vehicle??'roco';
  const steering=state.handling==='steering';
  const bank=steering?profile.steering?.[vehicle]??emptyBank():vehicle==='roco'?profile:profile.fleet[vehicle]??emptyBank();
  const previous = bank[key][state.level];
  const records = [...bank[key]];
  records[state.level] = {
    score: Math.max(previous?.score ?? 0, result.score),
    time: arcade?Math.max(previous?.time??0,state.elapsed):Math.min(previous?.time ?? Infinity, state.elapsed),
    average: Math.max(previous?.average ?? 0, result.average),
    medal: previous && ranks.indexOf(previous.medal) > ranks.indexOf(result.medal) ? previous.medal : result.medal,
    ...(arcade?{delivered:Math.max(previous?.delivered??0,state.delivered)}:{}),
  };
  return { ...profile,mastery:recordMastery(profile,{...state,vehicle}),...(steering?{steering:{...profile.steering,[vehicle]:{...bank,[key]:records}}}
    :vehicle==='roco'?{[key]:records}:{fleet:{...profile.fleet,[vehicle]:{...bank,[key]:records}}}),
    unlocked: state.delivered>=3?Math.max(profile.unlocked, Math.min(LEVELS.length - 1, state.level + 1)):profile.unlocked };
}
