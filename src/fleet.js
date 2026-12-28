export const VEHICLES = [
  {id:'roco',name:'Roco',service:'parcel',description:'Six wheels. The original all-rounder.',speed:1,turbo:1,handling:1,protection:1,radius:.72,color:0xd7e9ae},
  {id:'bike',name:'Cargo bike',service:'parcel',description:'Light and nimble. Watch out for bumps.',speed:.88,turbo:.94,handling:1.45,protection:1.35,radius:.48,color:0x79c6be},
  {id:'moto',name:'Express motorbike',service:'parcel',description:'Fast, responsive and ready for the next order.',speed:1.12,turbo:1.1,handling:1.2,protection:1.2,radius:.55,color:0xf19979},
  {id:'car',name:'City taxi',service:'passenger',description:'Fastest on the straights. Give your passengers a smooth ride.',speed:1.18,turbo:1.16,handling:1,protection:.9,radius:.83,color:0xe9c66c},
  {id:'offroad',name:'4x4 Explorer',service:'passenger',description:'Sturdy and steady. Less twitch, more protection.',speed:1.02,turbo:1.05,handling:.85,protection:.55,radius:.9,color:0xa6cba3},
  {id:'cyber',name:'Cyber pickup',service:'passenger',description:'Sharp angles, big turbo and wider turns.',speed:1.1,turbo:1.2,handling:.8,protection:.65,radius:.9,color:0xbac7d3},
  {id:'truck',name:'Moving truck',service:'moving',description:'Heavier, well protected and built for better-paying jobs.',speed:.9,turbo:.96,handling:.7,protection:.7,radius:.95,color:0x96aee0},
  {id:'robotaxi',name:'AI taxi',service:'passenger',description:'A driverless taxi with local Autodrive on highways. Choose the jobs or take manual control. Assisted rides do not set records.',speed:1.1,turbo:1.08,handling:1.1,protection:.9,radius:.83,color:0x8dd9de},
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
export function steeringFor(state) {return state.handling==='steering'&&state.vehicle!=='roco'&&!state.course;}

export const DRIVING_FEEL={
  roco:{throttle:5.8,brake:8,lean:.14,pitch:.07},
  bike:{throttle:8.2,brake:12,lean:.35,pitch:.09},
  moto:{throttle:7,brake:10,lean:.4,pitch:.11},
  car:{throttle:4.9,brake:7,lean:.1,pitch:.07},
  offroad:{throttle:4.3,brake:6.2,lean:.12,pitch:.1},
  cyber:{throttle:3.9,brake:5.8,lean:.08,pitch:.06},
  truck:{throttle:3.3,brake:4.8,lean:.07,pitch:.05},
  robotaxi:{throttle:5.2,brake:8,lean:.08,pitch:.06},
};
