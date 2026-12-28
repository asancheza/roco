import {roadSection,advancedCourse} from './courses.js';

export const HIGHWAY_WIDTH=28;
export const HIGHWAY_EXIT_SPACING=420;
export const HIGHWAY_ROUTES={
  5:{slug:'miami',name:'Miami Express',theme:'miami',tag:'Ocean Expressway',sky:0xc9dce2,sun:0xffe1c2,ground:0xb7c89e,water:0x78bfc7,shore:0xf1dfb2,road:0x526974,accent:0xb7ee79,curve:22,period:180,hill:0,stops:['South Beach','Art Deco','Ocean Drive']},
  6:{slug:'tokyo',name:'Tokyo · Shuto',theme:'tokyo',tag:'Shuto Night Loop',sky:0x11172e,sun:0x9eaaff,ground:0x1d2639,water:0x122238,shore:0x33415b,road:0x303b50,accent:0x71e9fa,curve:27,period:210,hill:3,stops:['Shibuya','Rainbow Bridge','Tokyo Tower']},
  7:{slug:'route66',name:'Arizona · Route 66',theme:'desert',tag:'Historic Route 66',sky:0xe9c5a5,sun:0xffd0a2,ground:0xc68a60,water:0xc68a60,shore:0xe0b17a,road:0x615c5a,accent:0xf4bf72,curve:8,period:380,hill:1.5,stops:['Seligman','Hackberry','Kingman']},
  8:{slug:'norway',name:'Norway · Atlantic Road',theme:'norway',tag:'Atlantic Ocean Road',sky:0xa8c1cc,sun:0xd9edff,ground:0x527a88,water:0x527a88,shore:0x748f8e,road:0x455b67,accent:0xa7e3ed,curve:34,period:170,hill:11,stops:['Storseisundet','Eldhusøya','Averøy']},
  9:{slug:'amalfi',name:'Italy · Amalfi Coast',theme:'amalfi',tag:'Amalfi Coastal Drive',sky:0xb8dbe0,sun:0xffebbe,ground:0xbab78c,water:0x54aebb,shore:0xe7d5ad,road:0x68767a,accent:0xf5d17c,curve:32,period:150,hill:5,stops:['Positano','Praiano','Amalfi']},
  10:{slug:'dubai',name:'Dubai · Skyline',theme:'dubai',tag:'Desert Skyline Express',sky:0xddc7b5,sun:0xffd497,ground:0xd9b88c,water:0xd9b88c,shore:0xe9cda3,road:0x586371,accent:0xf2cf83,curve:15,period:290,hill:0,stops:['Downtown','Dubai Marina','Museum Mile']},
  11:{slug:'iceland',name:'Iceland · Aurora',theme:'iceland',tag:'Aurora Ring Road',sky:0x101f2a,sun:0x9fcddd,ground:0x33474b,water:0x1c3745,shore:0x77938b,road:0x374c58,accent:0x87edb9,curve:25,period:230,hill:6,stops:['Vík','Jökulsárlón','Höfn']},
};
export function highwayRoute(level=5) {return HIGHWAY_ROUTES[level];}
function routeCenter(z,level,course) {
  const route=highwayRoute(level);
  const section=course?roadSection(z,course):null;
  const p=section?Math.max(0,Math.min(1,(section.progress-.15)/.75)):0;
  return Math.sin(z/route.period)*route.curve+Math.sin(z/470)*18
    +(section?.kind==='sweeper'?section.side*22*Math.sin(p*Math.PI)**2:0);
}
function forkSpan(z,course) {
  const index=Math.max(0,Math.floor((-z+(course?20:-20))/HIGHWAY_EXIT_SPACING));
  const length=course?160:120,end=-140-index*HIGHWAY_EXIT_SPACING,start=end+length;
  const progress=Math.max(0,Math.min(1,(start-z)/length));
  return {index,length,end,start,progress,side:index%2===0?1:-1};
}
export function highwayX(z,level=5,course=null) {
  const fork=forkSpan(z,course);
  return routeCenter(z,level,course)-(advancedCourse(course)?fork.side*32*Math.sin(fork.progress*Math.PI)**2:0);
}
export function highwayYaw(z,level=5,course=null) {
  if(course)return Math.atan((highwayX(z+.1,level,course)-highwayX(z-.1,level,course))/.2);
  const route=highwayRoute(level);
  return Math.atan(Math.cos(z/route.period)*route.curve/route.period+Math.cos(z/470)*18/470);
}
export function highwayHeight(z,level=5,course=null) {
  const route=highwayRoute(level);
  const section=course?roadSection(z,course):null;
  return route.hill*(0.5+0.5*Math.sin(z/140))**2
    +(section?.kind==='bridge'?7*Math.sin(section.progress*Math.PI)**2:0);
}
export function highwayStop(index,level=5,course=null) {
  const z=-180-index*HIGHWAY_EXIT_SPACING;
  const side=index%2===0?1:-1;
  return {x:highwayX(z,level,course)+side*34,z,side,name:`Exit ${String(index+1).padStart(2,'0')} · ${highwayRoute(level).stops[index%3]}`};
}
export function highwayFork(z,level=5,course=null) {
  const {index}=forkSpan(z,course);
  const stop=highwayStop(index,level,course),grade=course?index%3:1;
  const length=course?160:120,end=stop.z+40,start=end+length;
  const progress=Math.max(0,Math.min(1,(start-z)/(start-end)));
  return {index,start,end,progress,side:stop.side,length,width:course?[10,8,6][grade]:8,
    required:course?112:85,reward:course?[300,400,550][grade]:300,
    grade:course?['WARM-UP','FLOW','PRECISION'][grade]:'CYAN',
    x:(advancedCourse(course)?routeCenter(z,level,course):highwayX(z,level,course))
      +stop.side*(advancedCourse(course)?[8,12,16][grade]:course?[20,26,32][grade]:30)*Math.sin(progress*Math.PI)**2};
}
export function highwayGuidance(state) {
  const stop=highwayStop(state.highwayExit,state.level,state.course),ahead=state.z-stop.z;
  const fork=highwayFork(state.z-8,state.level,state.course);
  const section=state.course?roadSection(state.z,state.course):null,apex=section?section.start-300*.6:0;
  const atApex=section?.kind==='sweeper'&&state.z>apex-8&&state.z<apex+100;
  if(ahead>-40&&ahead<200&&!(ahead>100&&atApex)) {
    const phase=ahead>100?'prepare':ahead>25?'turn':'service';
    return {kind:'exit',phase,x:stop.x,z:stop.z,side:stop.side,
      label:`EXIT ${state.highwayExit+1} ${stop.side>0?'RIGHT':'LEFT'} · ${Math.max(0,Math.round(ahead))} m`,
      instruction:phase==='prepare'?'Get into the exit-side lane. Follow the green signs.'
        :phase==='turn'?'Slow down and follow the green lane off the main road.'
        :'Drive through the glowing green ring. Service is automatic.'};
  }
  if(state.course) {
    if(atApex)
      return {kind:'apex',x:highwayX(apex,state.level,state.course),z:apex,label:'BRAKE BEFORE THE YELLOW APEX'};
    if(advancedCourse(state.course)&&fork.progress>0&&fork.progress<1)
      return {kind:'fork',x:fork.x,z:state.z-8,label:'CYAN: SHORT + TECHNICAL · MAIN: WIDE +10% SPEED'};
  }
  return {kind:'road',x:highwayX(state.z-45,state.level,state.course),z:state.z-45,label:'OPEN ROAD · BUILD YOUR SPEED FLOW'};
}
export function highwayCamera(state,narrow=false,reduced=false) {
  const speed=Math.hypot(state.vx,state.vz),yaw=highwayYaw(state.z,state.level,state.course);
  const ahead=highwayYaw(state.z-80,state.level,state.course);
  const curve=Math.min(1,Math.abs(ahead-yaw)*2.8);
  const exit=highwayStop(state.highwayExit,state.level,state.course),distance=state.z-exit.z;
  const junction=distance>0&&distance<150?Math.sin(distance/150*Math.PI):0;
  const anticipation=Math.max(curve,junction);
  const back=23+anticipation*8,height=8.5+anticipation*(narrow?5:4);
  const lookZ=state.z-40-Math.min(35,speed*.7);
  const guide=highwayGuidance(state);
  const blend=guide.kind==='exit'?junction*.22:0;
  const lookX=highwayX(lookZ,state.level,state.course)*.6+state.x*.4+(guide.x-state.x)*blend;
  return {yaw:narrow?Math.atan2(state.x-lookX,state.z-lookZ):yaw,back,height,anticipation,lookZ,lookX,
    fov:60+anticipation*3+(!reduced&&state.boosting?4:0)};
}
export function isHighway(state) {
  return Boolean(highwayRoute(state.level))&&(state.level>5||state.mode==='arcade');
}
