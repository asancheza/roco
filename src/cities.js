const road = (x,z,w,d,name='') => ({x,z,w,d,name});
const block = (x,z,w,d,height,color,style='town',name='') => ({x,z,w,d,height,color,style,name});
const row = (xs,z,colors,style='town',height=10) => xs.map((x,i)=>block(x,z,11,11,height+i%3*2,colors[i%colors.length],style));

export const CITY_LAYOUTS = [
  null,
  {
    limit:70, depot:{x:-20,z:6,name:'Miga · Gran Vía'}, spawn:{x:-13,z:2},
    destinations:[[-46,1,'Plaza de España'],[-2,-3,'Plaza del Callao'],[45,-5,'Gran Vía · Metrópolis']],
    layout:{
      roadColor:0x9ca8a3,groundColor:0xd9cfb8,
      roads:[road(0,-7,132,13,'GRAN VÍA'),road(-47,8,11,106,'PLAZA DE ESPAÑA'),road(-3,6,9,119,'CALLAO'),road(44,8,10,112,'ALCALÁ'),road(0,37,130,9,'SAN BERNARDO')],
      plazas:[{x:-47,z:2,radius:14,color:0xb8c49b},{x:-2,z:-3,radius:11,color:0xe9dfca}],
      blocks:[
        block(-51,-28,19,14,28,0xdab991,'espana','EDIFICIO ESPAÑA'),
        block(-12,-23,14,12,19,0xdac5a5,'carrion','CARRIÓN'),
        block(12,13,16,11,10,0xdfd1b3,'cinema','CINES CALLAO'),
        block(42,-23,13,13,19,0xe8dfc7,'metropolis','METRÓPOLIS'),
        ...row([-32,9,27],-27,[0xd6c6ab,0xe5d7bc,0xcac1aa],'madrid',15),
        ...row([-30,28,59],15,[0xddc3a6,0xe4ccb3,0xcebaa0],'madrid',13),
        ...row([-56,-32,17,55],-51,[0xd6c6ab,0xc8b699],'madrid',12),
        ...row([-30,17,59],55,[0xd4bea0,0xe6d4b8],'madrid',13),
      ],
      signs:[[-40,-7,'PLAZA DE ESPAÑA'],[-2,-6,'CALLAO'],[35,-7,'GRAN VÍA']],
    },
  },
  {
    limit:66,depot:{x:0,z:13,name:'Miga · Bay Street'},spawn:{x:0,z:20},
    destinations:[[-36,-48,'Fisherman’s Wharf'],[-36,27,'Painted Ladies'],[36,-22,'Lombard Street']],
    layout:{
      roadColor:0x9ba9aa,groundColor:0xd9dbc9,
      roads:[...[-36,0,36].map((x)=>road(x,0,10,126)),...[-36,0,36].map((z)=>road(0,z,126,10))],
      plazas:[{x:-36,z:27,radius:8,color:0xa8ba8b}],
      blocks:[...[-53,-18,18,53].flatMap((z)=>row([-53,-18,18,53],z,[0x97bfc4,0xe5b7a7,0xc7b5cf,0xe1cc92],'victorian',8))],
      signs:[[-36,-41,'FISHERMAN’S WHARF'],[-36,23,'PAINTED LADIES'],[36,-25,'LOMBARD ST']],
    },
  },
  {
    limit:70,depot:{x:-12,z:13,name:'Miga · Canal Market'},spawn:{x:-7,z:17},
    destinations:[[-45,-34,'Soi du marché'],[42,-27,'Casa del canal'],[39,39,'Night Market']],
    layout:{
      roadColor:0xb4a68e,groundColor:0xd4c4a4,
      roads:[road(-12,0,9,132),road(-44,0,8,128),road(40,0,9,128),road(0,-34,131,10),road(0,14,132,10),road(0,40,130,9)],
      plazas:[{x:-31,z:22,radius:13,color:0xdccba9}],
      blocks:[...row([-59,-28,5,55],-50,[0xbfc6a2,0xdfb393,0xaabeb1],'shophouse',10),...row([-59,-28,5,55],-12,[0xd5be8d,0xc8a38b],'shophouse',11),...row([-59,5,55],30,[0xc0c6a9,0xdcbfa3],'shophouse',9),...row([-59,-28,5,55],56,[0xc0c6a9,0xe1c0a3],'shophouse',10)],
      signs:[[-44,-32,'SOI MARKET'],[25,14,'CANAL CROSSING'],[39,36,'NIGHT MARKET']],
    },
  },
  {
    limit:74,depot:{x:-10,z:12,name:'Miga · Copacabana'},spawn:{x:-4,z:17},
    destinations:[[-47,-37,'Arcos da Lapa'],[40,-38,'Jardim da Alma'],[49,43,'Quiosco de Ipanema']],
    layout:{
      roadColor:0xc2b89e,groundColor:0xd5d3b1,
      roads:[road(47,0,11,143,'AVENIDA ATLÂNTICA'),road(-12,0,9,138),road(-46,0,8,136),...[-38,0,38].map((z)=>road(0,z,142,9))],
      plazas:[{x:-44,z:-37,radius:11,color:0xc1ca9f}],
      blocks:[...row([-61,-28,10,30],-56,[0xe4b65f,0x93bdac,0xe3947e],'rio',8),...row([-61,-28,10,30],-20,[0x9abdbb,0xd2c879,0xdba895],'rio',9),...row([-61,-28,10,30],20,[0xe5b46d,0x93bdac,0xe4a5aa],'rio',8),...row([-61,-28,10,30],57,[0xdec272,0x97bbaa],'rio',8)],
      signs:[[-45,-34,'LAPA'],[47,-30,'COPACABANA'],[49,40,'IPANEMA']],
    },
  },
  {
    limit:78,depot:{x:0,z:12,name:'Miga · Ocean Drive'},spawn:{x:0,z:22},
    destinations:[[-66,-40,'Salida 01 · Lincoln Road'],[66,-40,'Salida 02 · Art Deco District'],[66,40,'Salida 03 · South Beach']],
    layout:{
      roadColor:0x829394,groundColor:0xe5dac7,
      roads:[road(50,0,18,152,'OCEAN EXPRESSWAY'),road(0,0,18,150),road(-48,0,16,148),...[-40,0,40].map((z)=>road(0,z,150,16))],
      plazas:[{x:48,z:-40,radius:8,color:0xe7d4ca}],
      blocks:[...row([-65,-24,24],-59,[0xb0d2c8,0xe6b3c5,0xc7b9d9],'deco',8),...row([-65,-24,30],-20,[0xe5bcce,0xa7cec9,0xe5d4a9],'deco',9),...row([-65,-24,30],20,[0xa4c5d5,0xe5bbcd,0xb5d2c0],'deco',8),...row([-65,-24,30],60,[0xe5c1a6,0xa9d2c8,0xd7b5cc],'deco',9)],
      signs:[[-48,-31,'SALIDA 01 · LINCOLN RD'],[50,-31,'SALIDA 02 · ART DECO'],[50,49,'SALIDA 03 · SOUTH BEACH']],
      exits:[{x:-66,z:-40,name:'01 · LINCOLN ROAD'},{x:66,z:-40,name:'02 · ART DECO'},{x:66,z:40,name:'03 · SOUTH BEACH'}],
    },
  },
];
