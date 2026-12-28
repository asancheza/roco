import {highwayX,highwayYaw} from './highway.js';
import {poweredCourse} from './courses.js';

export const POWER_ITEMS=[
  {id:'shield',name:'Bubble shield',duration:8,color:0x8ddce9},
  {id:'pulse',name:'Pulse disc',duration:0,color:0xd1a4ed},
  {id:'turbo',name:'Super turbo',duration:4,color:0xf7bc81},
  {id:'magnet',name:'Coin magnet',duration:8,color:0xb7ee79},
];
export function newPowers() {
  return {item:null,shield:0,turbo:0,magnet:0,coins:0,targets:0,boxes:0,
    furthest:30,closedCoin:-1,closedBox:-1,closedDrone:-1,collected:[],taken:[],drones:[],discs:[],contact:0,lastHit:null};
}
export function powerObjects(state) {
  if(!state.powers)return {coins:[],boxes:[],drones:[]};
  const p=state.powers,center=(z)=>highwayX(z,state.level,state.course);
  const row=Math.max(0,Math.floor((-state.z-45)/18)),coins=[];
  for(let i=Math.max(0,row-4);i<row+29;i++)for(let lane=0;lane<3;lane++) {
    const id=i*3+lane,z=-45-i*18;
    if(id>p.closedCoin&&!p.collected.includes(id))coins.push({id,x:center(z)+(lane-1)*7,z});
  }
  const first=Math.max(0,Math.floor((-state.z-30)/135)),boxes=[];
  for(let id=Math.max(0,first-1);id<first+7;id++) {
    const z=-30-id*135;
    if(id>p.closedBox&&!p.taken.includes(id))boxes.push({id,x:center(z),z,item:POWER_ITEMS[(id+state.mix)%4].id});
  }
  const index=Math.max(0,Math.floor((-state.z-135-state.elapsed*4)/180)),drones=[];
  for(let id=Math.max(0,index-2);id<index+8;id++) {
    if(id<=p.closedDrone)continue;
    const saved=p.drones.find((d)=>d.id===id),z=-135-id*180-state.elapsed*4+(saved?.offset??0);
    drones.push({id,z,x:center(z)+7*Math.sin(state.elapsed*.7+id*2),
      hit:saved?.hit??false,stunned:(saved?.until??0)>state.elapsed});
  }
  return {coins,boxes,drones};
}
export function pulseTarget(state,drones=powerObjects(state).drones) {
  return drones.filter((d)=>!d.hit&&d.z<state.z&&state.z-d.z<100&&Math.abs(d.x-state.x)<24)
    .sort((a,b)=>b.z-a.z)[0]??null;
}
export function usePower(state) {
  if(!poweredCourse(state.course))throw new RangeError('Items are only available in Power Ride.');
  if(state.phase!=='playing')return null;
  const p=state.powers,item=POWER_ITEMS.find((entry)=>entry.id===p.item);
  if(!item)return null;
  p.item=null;
  if(item.id==='pulse') {
    const target=pulseTarget(state);
    p.discs.push({x:state.x,z:state.z-2,life:1.8,target:target?.id??null});
  } else p[item.id]=item.duration;
  return item;
}
export function stepPowers(state,dt,award) {
  if(!state.powers)return {bonuses:[],hit:false};
  const p=state.powers,bonuses=[];
  for(const key of ['shield','turbo','magnet','contact'])p[key]=Math.max(0,p[key]-dt);
  for(const drone of p.drones)if(drone.until>state.elapsed)drone.offset+=3.2*dt;
  const objects=powerObjects(state);
  for(const coin of objects.coins)if(Math.hypot(coin.x-state.x,coin.z-state.z)<(p.magnet>0?13:2.8)) {
    p.collected.push(coin.id);p.coins++;state.battery=Math.min(state.capacity,state.battery+2);
    bonuses.push(award(state,25,'COIN'));
  }
  if(!p.item)for(const box of objects.boxes)if(Math.hypot(box.x-state.x,box.z-state.z)<3.5) {
    p.taken.push(box.id);p.item=box.item;p.boxes++;
    bonuses.push({points:0,label:`${POWER_ITEMS.find((item)=>item.id===box.item).name.toUpperCase()} READY · E / USE`,combo:state.combo});
    break;
  }
  for(const disc of p.discs) {
    disc.life-=dt;
    const target=objects.drones.find((drone)=>drone.id===disc.target);
    const yaw=highwayYaw(disc.z,state.level,state.course);
    const dx=target?target.x-disc.x:-Math.sin(yaw),dz=target?target.z-disc.z:-Math.cos(yaw);
    const length=Math.hypot(dx,dz);
    if(length>0){const travel=target?Math.min(length,60*dt):60*dt;disc.x+=dx/length*travel;disc.z+=dz/length*travel;}
    const struck=objects.drones.find((drone)=>Math.hypot(drone.x-disc.x,drone.z-disc.z)<2.5);
    if(struck&&disc.life>0) {
      let drone=p.drones.find((entry)=>entry.id===struck.id);
      if(!drone){drone={id:struck.id,offset:0,until:0,hit:false};p.drones.push(drone);}
      drone.until=state.elapsed+6;
      if(!drone.hit){
        drone.hit=true;p.targets++;
        const bonus=award(state,250,'DRONE PULSED',true);bonuses.push(bonus);
        p.lastHit={x:struck.x,z:struck.z,until:state.elapsed+1.5,points:bonus.points};
      }
      disc.life=0;
    }
  }
  p.discs=p.discs.filter((disc)=>disc.life>0);
  const contact=objects.drones.some((drone)=>!drone.stunned
    &&!(p.drones.find((entry)=>entry.id===drone.id)?.until>state.elapsed)
    &&Math.hypot(drone.x-state.x,drone.z-state.z)<2);
  const hit=contact&&p.contact===0;
  if(hit)p.contact=1;
  p.furthest=Math.min(p.furthest,state.z);
  p.closedCoin=Math.max(p.closedCoin,(Math.floor((-p.furthest-45)/18)-5)*3+2);
  p.closedBox=Math.max(p.closedBox,Math.floor((-p.furthest-38)/135));
  p.collected=p.collected.filter((id)=>id>p.closedCoin);
  p.taken=p.taken.filter((id)=>id>p.closedBox);
  for(const drone of objects.drones)if(drone.z>p.furthest+150)p.closedDrone=Math.max(p.closedDrone,drone.id);
  p.drones=p.drones.filter((drone)=>drone.id>p.closedDrone);
  return {bonuses,hit};
}
