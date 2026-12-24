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
export function highwayX(z,level=5) {
  const route=highwayRoute(level);
  return Math.sin(z/route.period)*route.curve+Math.sin(z/470)*18;
}
export function highwayYaw(z,level=5) {
  const route=highwayRoute(level);
  return Math.atan(Math.cos(z/route.period)*route.curve/route.period+Math.cos(z/470)*18/470);
}
export function highwayHeight(z,level=5) {
  const route=highwayRoute(level);
  return route.hill*(0.5+0.5*Math.sin(z/140))**2;
}
export function highwayStop(index,level=5) {
  const z=-180-index*HIGHWAY_EXIT_SPACING;
  const side=index%2===0?1:-1;
  return {x:highwayX(z,level)+side*34,z,side,name:`Exit ${String(index+1).padStart(2,'0')} · ${highwayRoute(level).stops[index%3]}`};
}
export function highwayFork(z,level=5) {
  const index=Math.max(0,Math.floor((-z-20)/HIGHWAY_EXIT_SPACING));
  const stop=highwayStop(index,level),start=stop.z+160,end=stop.z+40;
  const progress=Math.max(0,Math.min(1,(start-z)/(start-end)));
  return {index,start,end,progress,side:stop.side,x:highwayX(z,level)+stop.side*30*Math.sin(progress*Math.PI)**2};
}
export function isHighway(state) {
  return Boolean(highwayRoute(state.level))&&(state.level>5||state.mode==='arcade');
}
