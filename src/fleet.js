export const VEHICLES = [
  {id:'roco',name:'Roco',service:'parcel',description:'Six wheels. The original all-rounder.',speed:1,turbo:1,handling:1,protection:1,radius:.72,color:0xd7e9ae},
  {id:'bike',name:'Cargo bike',service:'parcel',description:'Light and nimble. Watch out for bumps.',speed:.88,turbo:.94,handling:1.45,protection:1.35,radius:.48,color:0x79c6be},
  {id:'moto',name:'Express motorbike',service:'parcel',description:'Fast, responsive and ready for the next order.',speed:1.12,turbo:1.1,handling:1.2,protection:1.2,radius:.55,color:0xf19979},
  {id:'car',name:'City taxi',service:'passenger',description:'Fastest on the straights. Give your passengers a smooth ride.',speed:1.18,turbo:1.16,handling:1,protection:.9,radius:.83,color:0xe9c66c},
  {id:'offroad',name:'4x4 Explorer',service:'passenger',description:'Sturdy and steady. Less twitch, more protection.',speed:1.02,turbo:1.05,handling:.85,protection:.55,radius:.9,color:0xa6cba3},
  {id:'cyber',name:'Cyber pickup',service:'passenger',description:'Sharp angles, big turbo and wider turns.',speed:1.1,turbo:1.2,handling:.8,protection:.65,radius:.9,color:0xbac7d3},
  {id:'truck',name:'Moving truck',service:'moving',description:'Heavier, well protected and built for better-paying jobs.',speed:.9,turbo:.96,handling:.7,protection:.7,radius:.95,color:0x96aee0},
];

export const SERVICES = {
  parcel:{id:'parcel',name:'Deliveries',unit:'delivery',plural:'deliveries',pickup:'Miga pickup',action:'Pick up order',delivered:'DELIVERY COMPLETE',base:500,care:5},
  passenger:{id:'passenger',name:'Passengers',unit:'trip',plural:'trips',pickup:'Passenger pickup',action:'Pick up passenger',delivered:'PASSENGER DROPPED OFF',base:650,care:6,
    cargo:{type:'passenger',name:'Trip',icon:'●',hint:'Keep it comfortable: avoid bumps, hard braking and sharp turns.',metric:'PASSENGER COMFORT',decay:0,color:0xe9c66c}},
  moving:{id:'moving',name:'Moving jobs',unit:'move',plural:'moves',pickup:'Moving depot',action:'Load furniture',delivered:'MOVE COMPLETE',base:900,care:7,
    cargo:{type:'moving',name:'Move',icon:'▦',hint:'Fragile furniture ahead. Smooth turns and no bumps.',metric:'FURNITURE CONDITION',decay:0,color:0x96aee0}},
};

export function vehicleFor(id='roco') {
  const vehicle=VEHICLES.find((item)=>item.id===id);
  if(!vehicle)throw new RangeError('Unknown vehicle');
  return vehicle;
}
export function serviceFor(state) {return SERVICES[vehicleFor(state.vehicle).service];}
