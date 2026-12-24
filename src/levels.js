import { CITY_LAYOUTS } from './cities.js';
import {HIGHWAY_ROUTES,isHighway} from './highway.js';

export const EQUIPMENT = [
  { id: 'balanced', name: 'Stock', description: 'Agile, stable and ready for anything.', unlock: 0, speed: 0, turbo: 0, capacity: 100, protection: 1 },
  { id: 'sport', name: 'Sport motor', description: '+20% speed. A little more attitude in the corners.', unlock: 1, speed: 0, speedMultiplier:1.2, turbo: 4, capacity: 90, protection: 1 },
  { id: 'battery', name: 'XL battery', description: '60% more battery for your turbo.', unlock: 1, speed: 0, turbo: 0.5, capacity: 160, protection: 1 },
  { id: 'suspension', name: 'Pro suspension', description: '50% less damage from bumps and spills.', unlock: 2, speed: 0.4, turbo: 0.5, capacity: 110, protection: 0.5 },
];

export const PARCELS = {
  coffee: { name: 'Coffee', icon: '☕', hint: 'Easy on the turns: coffee spills when you corner hard.', metric: 'COFFEE IN THE CUP', decay: 0, color: 0xb8845e },
  ice: { name: 'Ice cream', icon: '❄', hint: 'Keep it cool! Ice cream melts over time.', metric: 'ICE CREAM FROZEN', decay: 0.65, color: 0xe7a6bf },
  pizza: { name: 'Pizza', icon: '△', hint: 'Head straight there: pizza cools over time.', metric: 'PIZZA TEMPERATURE', decay: 0.3, color: 0xeab368 },
};

const cone = (x, z) => ({ kind: 'cone', x, z, w: 0.7, d: 0.7, height: 0.65 });
const barrier = (x, z, w, d) => ({ kind: 'barrier', x, z, w, d, height: 1.35 });
export const LEVELS = [
  {
    name: 'Bahía Bonita', subtitle: 'Learn the streets. Find your rhythm.', time: '09:00 · MORNING RUN', city: 'BAHÍA BONITA', theme: 'coast', limit: 31,
    speed: 10, turbo: 18, gold: 90, silver: 145, sky: 0xdcece7, sun: 0xffedcd,
    orders: [{ stop: 0, type: 'coffee' }, { stop: 1, type: 'pizza' }, { stop: 2, type: 'ice' }],
    hazards: [cone(-2, 4), cone(1, -10), cone(12, 14), barrier(15, -4.4, 5, 0.45)],
    puddles: [{ x: 8, z: 15.5, radius: 1.5 }],
    traffic: 3,
  },
  {
    name: 'Madrid', subtitle: 'Plazas, markets and coffee. Weave through the bustle.', time: '13:00 · MARKET HOUR', city: 'MADRID', theme: 'madrid', limit: 40,
    destinations: [[-30,-17,'La Latina'],[29,-28,'Mercado del Sol'],[31,17,'Terraza de Leo']],
    speed: 12, turbo: 22, gold: 135, silver: 205, sky: 0xe5eddd, sun: 0xffe6bc,
    orders: [{ stop: 1, type: 'ice' }, { stop: 2, type: 'coffee' }, { stop: 0, type: 'pizza' }],
    hazards: [cone(-2, 4), cone(1, -10), cone(12, 14), cone(-12, -12), cone(22, 8), barrier(15, -4.4, 5, 0.45), barrier(-1.5, -14, 0.5, 5), barrier(-14, 13, 4, 0.5)],
    puddles: [{ x: 8, z: 15.5, radius: 1.8 }, { x: 2, z: -18, radius: 1.5 }],
    traffic: 5,
  },
  {
    name: 'San Francisco', subtitle: 'Ramps, bay views and golden-hour speed.', time: '19:30 · GOLDEN HOUR', city: 'SAN FRANCISCO', theme: 'sf', limit: 44,
    destinations: [[-31,-27,'Painted Corner'],[31,-28,'Bay Flowers'],[35,18,'Sunset Records']],
    speed: 13, turbo: 24, gold: 150, silver: 225, sky: 0xe9d9cf, sun: 0xffc49c,
    orders: [{ stop: 2, type: 'pizza' }, { stop: 0, type: 'ice' }, { stop: 1, type: 'coffee' }],
    hazards: [cone(-2, 4), cone(1, -10), cone(12, 14), cone(-12, -12), cone(22, 8), cone(-8, 17), cone(20, -12), barrier(15, -4.4, 5, 0.45), barrier(-1.5, -14, 0.5, 5), barrier(-14, 13, 4, 0.5), barrier(1, 23, 4, 0.5)],
    puddles: [{ x: 8, z: 15.5, radius: 1.8 }, { x: 2, z: -18, radius: 1.7 }, { x: -18, z: -10, radius: 1.8 }],
    traffic: 7,
  },
  {
    name: 'Bangkok', subtitle: 'Canals, markets and a different rhythm.', time: '17:00 · CANAL MARKET', city: 'BANGKOK', theme: 'bangkok', limit: 48,
    destinations: [[-34,-30,'Soi del mercado'],[35,-24,'Casa del canal'],[35,30,'Night Market']],
    speed: 14, turbo: 26, gold: 160, silver: 240, sky: 0xe5ddcb, sun: 0xffd5a5,
    orders: [{stop:1,type:'coffee'},{stop:0,type:'pizza'},{stop:2,type:'ice'}],
    hazards: [cone(-2,4),cone(12,14),cone(-14,-12),cone(30,17),barrier(-1.5,-14,0.5,5),barrier(15,-4.4,5,0.45),barrier(22,0,0.4,21),barrier(28,0,0.4,21),{kind:'landmark',x:-31,z:22,w:10,d:10,height:12}],
    puddles: [{x:8,z:15.5,radius:1.8},{x:25,z:0,radius:3},{x:-5,z:-18,radius:2}],
    traffic: 9,
  },
  {
    name: 'Rio de Janeiro', subtitle: 'From the plaza to the Ipanema waterfront.', time: '16:00 · IPANEMA BREEZE', city: 'RIO DE JANEIRO', theme: 'rio', limit: 52,
    destinations: [[-38,-30,'Casa de Lapa'],[39,-27,'Jardim da Alma'],[39,34,'Quiosco de Ipanema']],
    speed: 15, turbo: 28, gold: 165, silver: 245, sky: 0xcce5df, sun: 0xffe1b4,
    orders: [{stop:2,type:'ice'},{stop:1,type:'pizza'},{stop:0,type:'coffee'}],
    hazards: [cone(0,5),cone(12,14),cone(35,0),cone(-20,-13),barrier(15,-4.4,5,0.45),barrier(-1.5,-14,0.5,5),barrier(-15,14,4,0.5),barrier(32,18,4,0.5)],
    puddles: [{x:7,z:15,radius:1.6},{x:34,z:-12,radius:1.8}],
    traffic: 10,
  },
  {
    name: 'Miami', subtitle: 'Express: open roads, secured cargo and pure speed.', time: '18:30 · SOUTH BEACH EXPRESS', city: 'MIAMI', theme: 'miami', express:true, limit: 56,
    destinations: [[-43,-34,'Ocean Drive'],[43,-32,'Art Deco Florist'],[44,36,'South Beach']],
    speed: 16, turbo: 30, gold: 170, silver: 255, sky: 0xe5dbe8, sun: 0xffd1ba,
    orders: [{stop:1,type:'ice'},{stop:2,type:'pizza'},{stop:0,type:'coffee'}],
    hazards: [cone(-2,4),cone(12,14),cone(38,-12),cone(37,13),cone(-14,-20),barrier(15,-4.4,5,0.45),barrier(-1.5,-14,0.5,5),barrier(-14,13,4,0.5),barrier(30,22,4,0.5),barrier(-29,-14,0.5,4)],
    puddles: [{x:8,z:15.5,radius:1.8},{x:2,z:-18,radius:1.7},{x:35,z:5,radius:2}],
    traffic: 12,
  },
];
for(const [index,route] of Object.entries(HIGHWAY_ROUTES)) {
  if(Number(index)<6) continue;
  LEVELS.push({
    name:route.name,subtitle:route.tag,time:route.theme==='tokyo'||route.theme==='iceland'?'23:00 · NIGHT RUN':'18:00 · WORLD TOUR',
    city:route.name.toUpperCase(),theme:route.theme,express:true,highwayOnly:true,limit:78,
    speed:18,turbo:34,gold:140,silver:210,sky:route.sky,sun:route.sun,
    orders:[{stop:0,type:'pizza'},{stop:1,type:'ice'},{stop:2,type:'coffee'}],
    hazards:[],puddles:[],traffic:0,
  });
}
LEVELS.forEach((level,index)=>{
  if(CITY_LAYOUTS[index]) Object.assign(level,CITY_LAYOUTS[index]);
});

export const RAMPS = [
  { x: 15, z: -7.5, axis: 'z', direction: 1, width: 3.2, length: 4, height: 1.4 },
  { x: -6, z: -14, axis: 'x', direction: 1, width: 3.2, length: 5, height: 1.4 },
];
export const BOOST_PADS = [
  { x: 0, z: 17, radius: 1.5, id: 'costera' },
  { x: 7, z: -14, radius: 1.5, id: 'norte' },
  { x: 18, z: 10, radius: 1.5, id: 'jardin' },
  { x: -25, z: -13, radius: 1.5, id: 'oeste', unlock: 1 },
  { x: 28, z: -14, radius: 1.5, id: 'este', unlock: 1 },
  { x: 27, z: 16, radius: 1.5, id: 'paseo', unlock: 1 },
  { x: -32, z: -20, radius: 1.5, id: 'express', unlock: 3 },
  { x: 36, z: 16, radius: 1.5, id: 'playa', unlock: 4 },
];
const ACTORS = [
  { kind: 'person', from: [-8, 8.6], to: [8, 8.6], speed: 1.6, offset: 1, radius: 0.4, height: 1.8, color: 0xd98b75 },
  { kind: 'dog', from: [7, -9], to: [20, -9], speed: 2.3, offset: 4, radius: 0.45, height: 0.7, color: 0xb78d63 },
  { kind: 'bot', from: [-18, 15.8], to: [18, 15.8], speed: 2.1, offset: 15, radius: 0.65, height: 1.4, color: 0xa2bacd },
  { kind: 'person', from: [7, -12], to: [22, -12], speed: 1.4, offset: 6, radius: 0.4, height: 1.8, color: 0x7d9bb4 },
  { kind: 'person', from: [-8, 20], to: [8, 20], speed: 1.9, offset: 9, radius: 0.4, height: 1.8, color: 0xb29bba },
  { kind: 'bot', from: [-2, -20], to: [-2, -7], speed: 2.7, offset: 4, radius: 0.65, height: 1.4, color: 0xe6b77b },
  { kind: 'dog', from: [-21, -11], to: [-7, -11], speed: 2.5, offset: 3, radius: 0.45, height: 0.7, color: 0xd6c4a0 },
  { kind: 'person', from: [30,-16], to: [30,12], speed: 1.6, offset: 6, radius: 0.4, height: 1.8, color: 0xd0a76e },
  { kind: 'bot', from: [-28,-14], to: [-28,15], speed: 3.2, offset: 4, radius: 0.65, height: 1.4, color: 0xb5c18b },
  { kind: 'dog', from: [32,20], to: [42,20], speed: 2.8, offset: 3, radius: 0.45, height: 0.7, color: 0xb78d63 },
  { kind: 'person', from: [-37,-19], to: [-22,-19], speed: 1.5, offset: 7, radius: 0.4, height: 1.8, color: 0xb09cc2 },
  { kind: 'bot', from: [38,-30], to: [38,8], speed: 3.4, offset: 15, radius: 0.65, height: 1.4, color: 0xe7b3b9 },
];

export function actorsAt(level, elapsed, mode='route') {
  if(isHighway({level,mode})) return [];
  const express=mode==='arcade'&&LEVELS[level].express;
  if(express) return [];
  return ACTORS.slice(0,express?4:LEVELS[level].traffic).map((actor, index) => {
    let from=actor.from,to=actor.to;
    const roads=LEVELS[level].layout?.roads;
    if(roads) {
      const options=roads.filter((road)=>index%2===0?road.w>road.d:road.d>road.w);
      const road=options[Math.floor(index/2)%options.length];
      const horizontal=road.w>road.d;
      const range=(horizontal?road.w:road.d)*0.32;
      const offset=express?((horizontal?road.d:road.w)/2+1.6)*(actor.kind==='bot'?1:-1):actor.kind==='bot'?1.5:-1.7;
      from=[road.x+(horizontal?-range:offset),road.z+(horizontal?offset:-range)];
      to=[road.x+(horizontal?range:offset),road.z+(horizontal?offset:range)];
    }
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const length = Math.hypot(dx, dz);
    const t = ((elapsed * actor.speed + actor.offset) % (length * 2)) / length;
    const forward = t <= 1;
    const progress = forward ? t : 2 - t;
    return {
      ...actor, id: index, x: from[0] + dx * progress, z: from[1] + dz * progress,
      heading: Math.atan2(dx, dz) + (forward ? 0 : Math.PI),
    };
  });
}

export function hazardBoxes(level,mode='route') {
  if(isHighway({level,mode})) return [];
  if(mode==='arcade'&&LEVELS[level].express) return [];
  const hazards = mode==='arcade'&&LEVELS[level].express?[]:[...LEVELS[level].hazards];
  if(LEVELS[level].theme==='madrid'&&!LEVELS[level].layout) {
    for(const x of [-4.7,4.7]) hazards.push({kind:'column',x,z:-21,w:1.1,d:1.3,height:5.7});
  }
  for(const building of LEVELS[level].layout?.blocks??[]) hazards.push({...building,kind:'building'});
  return hazards.map((h) => ({ ...h, minX: h.x - h.w / 2, maxX: h.x + h.w / 2, minZ: h.z - h.d / 2, maxZ: h.z + h.d / 2 }));
}

export function rampAt(x, z) {
  for (const ramp of RAMPS) {
    const along = ramp.axis === 'x' ? x - ramp.x : z - ramp.z;
    const across = ramp.axis === 'x' ? z - ramp.z : x - ramp.x;
    const progress = along * ramp.direction / ramp.length + 0.5;
    if (Math.abs(across) <= ramp.width / 2 && progress >= 0 && progress <= 1)
      return { height: progress * ramp.height, progress, ramp };
  }
  return { height: 0, progress: 0, ramp: null };
}
