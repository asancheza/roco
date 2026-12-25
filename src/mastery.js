import {VEHICLES} from './fleet.js';
import {isHighway} from './highway.js';

export const COSMETICS=[
  {id:'stock',slot:'paint',name:'Factory paint',stat:'deliveries',target:0,color:null},
  {id:'ocean',slot:'paint',name:'Ocean paint',stat:'deliveries',target:3,color:0x69cad0},
  {id:'sunset',slot:'paint',name:'Sunset paint',stat:'clean',target:5,color:0xef9f83},
  {id:'glow',slot:'lights',name:'Aurora lights',stat:'flows',target:3},
  {id:'alloy',slot:'wheels',name:'Gold wheels',stat:'forks',target:1},
];
const stats=['runs','deliveries','clean','flows','forks','bestCombo'];
export const AVATARS=[
  {id:'classic',name:'Classic driver',jacket:0x587b86,skin:0xd9b48c,hat:0x5d4945},
  {id:'courier',name:'Neon courier',jacket:0x93c8bc,skin:0xb7805a,hat:0xe9ba68},
  {id:'explorer',name:'Coast explorer',jacket:0xd99883,skin:0xf0c9ae,hat:0x608fa7},
];
export const LIVERIES=[{id:'plain',name:'Clean body'},{id:'stripes',name:'Racing stripes'},{id:'checker',name:'Taxi checker'}];
export function newMastery() {
  return {runs:0,deliveries:0,clean:0,flows:0,forks:0,bestCombo:0,paint:'stock',lights:false,wheels:false,avatar:'classic',livery:'plain'};
}
export function masteryFor(profile,vehicle) {return profile.mastery?.[vehicle]??newMastery();}
export function unlockedCosmetic(mastery,item) {return mastery[item.stat]>=item.target;}
export function masteryTitle(mastery) {
  return mastery.forks>=1&&mastery.flows>=3?'Flow master':mastery.clean>=5?'Road artist':mastery.deliveries>=3?'Local hero':'Rookie';
}
export function validMasteryBank(bank) {
  return Boolean(bank&&typeof bank==='object'&&!Array.isArray(bank)
    &&Object.entries(bank).every(([id,m])=>VEHICLES.some((v)=>v.id===id)&&m
      &&stats.every((stat)=>Number.isSafeInteger(m[stat])&&m[stat]>=0)
      &&typeof m.lights==='boolean'&&typeof m.wheels==='boolean'
      &&(m.avatar===undefined||AVATARS.some((item)=>item.id===m.avatar))
      &&(m.livery===undefined||LIVERIES.some((item)=>item.id===m.livery))
      &&COSMETICS.some((item)=>item.slot==='paint'&&item.id===m.paint&&unlockedCosmetic(m,item))
      &&COSMETICS.every((item)=>item.slot==='paint'||!m[item.slot]||unlockedCosmetic(m,item))));
}
export function equipCosmetic(profile,vehicle,id) {
  const item=COSMETICS.find((item)=>item.id===id),m=masteryFor(profile,vehicle);
  if(!item||!unlockedCosmetic(m,item))throw new RangeError('Cosmetic is locked or unknown');
  if(!VEHICLES.some((v)=>v.id===vehicle))throw new RangeError('Unknown vehicle');
  return {...profile,mastery:{...profile.mastery,[vehicle]:{...m,[item.slot]:item.slot==='paint'?id:!m[item.slot]}}};
}
export function equipStyle(profile,vehicle,slot,id) {
  if(!VEHICLES.some((item)=>item.id===vehicle))throw new RangeError('Unknown vehicle');
  const catalog=slot==='avatar'?AVATARS:slot==='livery'?LIVERIES:null;
  if(!catalog?.some((item)=>item.id===id))throw new RangeError('Unknown driver or vehicle style');
  return {...profile,mastery:{...profile.mastery,[vehicle]:{...masteryFor(profile,vehicle),[slot]:id}}};
}
export function recordMastery(profile,state) {
  const previous=masteryFor(profile,state.vehicle);
  const next={...previous,runs:previous.runs+1,deliveries:previous.deliveries+state.delivered,
    clean:previous.clean+state.scores.filter((care)=>care>=90).length,
    flows:previous.flows+state.flows,forks:previous.forks+state.forks,bestCombo:Math.max(previous.bestCombo,state.peakCombo)};
  return {...profile.mastery,[state.vehicle]:next};
}
export function runAdvice(state) {
  if(state.powers)return !state.powers.targets?'Save a pulse disc for a rival drone ahead. Dodge drones when your slot is empty.'
    :state.powers.coins<12?'Use the magnet near the coin rows. Every coin adds points and recharges turbo.'
    :'Keep your combo with the shield, choose your next item and take the green service exits.';
  if(state.course) {
    if(!state.delivered)return 'The clock is fixed. Take a green exit for points; jobs do not add time in Quick runs.';
    if(state.missedExits)return 'Move into the green exit earlier. Retry the same course to learn its lines.';
    if(!state.apexes)return 'On yellow corners, release turbo before the apex and accelerate through the exit.';
    if(!state.momentum)return 'You found the apex. Add turbo at the end of the yellow section for a Fast Exit.';
    return 'Retry this exact course to chase its ghost, or share your score with a friend.';
  }
  if(!state.delivered)return 'Take the marked exit or finish your first pickup. Every completed job keeps the shift alive.';
  if(state.missedExits)return `You missed ${state.missedExits} exit${state.missedExits===1?'':'s'}. Move into the exit lane earlier.`;
  if(state.collisions)return 'Keep your combo: brake before the corner instead of hitting the scenery.';
  if(state.scores.some((care)=>care<90))return 'Smoother turns and gentler braking will improve care and fares.';
  if(!isHighway(state))return 'Build your multiplier with smooth pickups and clean deliveries.';
  if(state.mode!=='arcade')return 'Route complete. Try Time Attack for live contracts and a longer shift.';
  if(state.flows<3)return 'Hold turbo on the open road to chain Speed Flow and build your multiplier.';
  if(!state.forks)return 'Try the cyan turbo fork: follow its full line for a boost and bonus points.';
  return state.contracts?'Great contract work. Keep your combo at ×5 and chain another clean exit.'
    :'Ready for a bigger fare? Choose an Express contract before the next exit.';
}
