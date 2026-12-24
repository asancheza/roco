import { LEVELS, EQUIPMENT } from './levels.js';
import { resultFor } from './game.js';

export const PROFILE_KEY = 'roco-progress-v1';
export const MEDALS = { none: 'Sin medalla', bronze: 'Bronce', silver: 'Plata', gold: 'Oro' };
const ranks = ['none', 'bronze', 'silver', 'gold'];
export function emptyProfile() {
  return { version: 1, unlocked: 0, equipment: 'balanced', records: Array(LEVELS.length).fill(null),arcadeRecords:Array(LEVELS.length).fill(null),ghosts:Array(LEVELS.length).fill(null) };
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
export function readProfile(storage) {
  const raw = storage.getItem(PROFILE_KEY);
  if (raw === null) return emptyProfile();
  const profile = JSON.parse(raw);
  if (!profile || profile.version !== 1 || !Number.isInteger(profile.unlocked) || profile.unlocked < 0 || profile.unlocked >= LEVELS.length
    || !EQUIPMENT.some((item) => item.id === profile.equipment && item.unlock <= profile.unlocked)
    || !Array.isArray(profile.records) || ![3,6,LEVELS.length].includes(profile.records.length)
    || profile.records.some((r)=>!validRecord(r))
    || profile.arcadeRecords!==undefined&&(!Array.isArray(profile.arcadeRecords)||![6,LEVELS.length].includes(profile.arcadeRecords.length)||profile.arcadeRecords.some((r)=>!validRecord(r,true)))
    || profile.ghosts!==undefined&&(!Array.isArray(profile.ghosts)||profile.ghosts.length!==LEVELS.length||profile.ghosts.some((trace)=>!validGhost(trace))))
    throw new Error('El progreso guardado no tiene un formato válido.');
  while(profile.records.length<LEVELS.length) profile.records.push(null);
  profile.arcadeRecords??=Array(LEVELS.length).fill(null);
  while(profile.arcadeRecords.length<LEVELS.length)profile.arcadeRecords.push(null);
  profile.ghosts??=Array(LEVELS.length).fill(null);
  return profile;
}
export function writeProfile(storage, profile) {
  storage.setItem(PROFILE_KEY, JSON.stringify(profile));
}
export function recordRun(profile, state) {
  const arcade=state.mode==='arcade';
  if (state.phase !== 'finished' || (arcade?state.timeLeft!==0:state.delivered !== 3)) throw new Error('El turno no ha terminado.');
  const result = resultFor(state);
  const key=arcade?'arcadeRecords':'records';
  const previous = profile[key][state.level];
  const records = [...profile[key]];
  records[state.level] = {
    score: Math.max(previous?.score ?? 0, result.score),
    time: arcade?Math.max(previous?.time??0,state.elapsed):Math.min(previous?.time ?? Infinity, state.elapsed),
    average: Math.max(previous?.average ?? 0, result.average),
    medal: previous && ranks.indexOf(previous.medal) > ranks.indexOf(result.medal) ? previous.medal : result.medal,
    ...(arcade?{delivered:Math.max(previous?.delivered??0,state.delivered)}:{}),
  };
  return { ...profile,[key]:records, unlocked: state.delivered>=3?Math.max(profile.unlocked, Math.min(LEVELS.length - 1, state.level + 1)):profile.unlocked };
}
