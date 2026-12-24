export const VEHICLES = [
  {id:'roco',name:'Roco',service:'parcel',description:'Seis ruedas. El equilibrio de siempre.',speed:1,turbo:1,handling:1,protection:1,radius:.72,color:0xd7e9ae},
  {id:'bike',name:'Bici cargo',service:'parcel',description:'Ligera y muy ágil. Cuidado con los golpes.',speed:.88,turbo:.94,handling:1.45,protection:1.35,radius:.48,color:0x79c6be},
  {id:'moto',name:'Moto express',service:'parcel',description:'Rápida, nerviosa y lista para el siguiente pedido.',speed:1.12,turbo:1.1,handling:1.2,protection:1.2,radius:.55,color:0xf19979},
  {id:'car',name:'Coche taxi',service:'passenger',description:'El más veloz en recta. Lleva a tus pasajeros con suavidad.',speed:1.18,turbo:1.16,handling:1,protection:.9,radius:.83,color:0xe9c66c},
  {id:'offroad',name:'4x4 Explorer',service:'passenger',description:'Robusto y estable. Menos nervio, más protección.',speed:1.02,turbo:1.05,handling:.85,protection:.55,radius:.9,color:0xa6cba3},
  {id:'cyber',name:'Cyber pickup',service:'passenger',description:'Silueta angular, mucho turbo y giros más amplios.',speed:1.1,turbo:1.2,handling:.8,protection:.65,radius:.9,color:0xbac7d3},
  {id:'truck',name:'Camión mudanzas',service:'moving',description:'Más pesado, bien protegido y con encargos mejor pagados.',speed:.9,turbo:.96,handling:.7,protection:.7,radius:.95,color:0x96aee0},
];

export const SERVICES = {
  parcel:{id:'parcel',name:'Repartos',unit:'entrega',plural:'entregas',pickup:'Recogida en Miga',action:'Recoger pedido',delivered:'PEDIDO ENTREGADO',base:500,care:5},
  passenger:{id:'passenger',name:'Pasajeros',unit:'viaje',plural:'viajes',pickup:'Parada de pasajeros',action:'Recoger pasajero',delivered:'PASAJERO EN DESTINO',base:650,care:6,
    cargo:{type:'passenger',name:'Viaje',icon:'●',hint:'Cuida el confort: evita golpes, frenazos y giros bruscos.',metric:'CONFORT DEL PASAJERO',decay:0,color:0xe9c66c}},
  moving:{id:'moving',name:'Mudanzas',unit:'mudanza',plural:'mudanzas',pickup:'Almacén de mudanzas',action:'Cargar muebles',delivered:'MUDANZA COMPLETADA',base:900,care:7,
    cargo:{type:'moving',name:'Mudanza',icon:'▦',hint:'Los muebles son delicados. Curvas suaves y nada de golpes.',metric:'MUEBLES INTACTOS',decay:0,color:0x96aee0}},
};

export function vehicleFor(id='roco') {
  const vehicle=VEHICLES.find((item)=>item.id===id);
  if(!vehicle)throw new RangeError('Vehículo desconocido');
  return vehicle;
}
export function serviceFor(state) {return SERVICES[vehicleFor(state.vehicle).service];}
