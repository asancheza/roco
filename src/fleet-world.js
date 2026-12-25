import * as THREE from 'three';
import {vehicleFor} from './fleet.js';

export function createVehicleModel(id,{box,cylinder,sphere,mesh}) {
  const vehicle=vehicleFor(id);
  const group=new THREE.Group(),body=new THREE.Group(),wheels=[],legs=[];
  group.add(body);
  group.name=`vehicle-${id}`;
  const dark=0x25313c,glass=0x263e52,cream=0xeaf0e8;
  const cargo=new THREE.Group(),passenger=new THREE.Group();
  body.add(cargo,passenger);
  function wheel(x,z,radius=.37,y=radius) {
    const rotor=new THREE.Group();
    rotor.position.set(x,y,z);
    body.add(rotor);
    if(id==='bike') {
      mesh(new THREE.TorusGeometry(radius-.035,.035,6,24),0x263138,0,0,0,rotor).rotation.y=Math.PI/2;
      cylinder(.08,.08,.13,0xb7c5c8,0,0,0,rotor,12).rotation.z=Math.PI/2;
      for(let i=0;i<3;i++) {
        const a=i*Math.PI/3,dy=Math.sin(a)*(radius-.05),dz=Math.cos(a)*(radius-.05);
        rod([0,-dy,-dz],[0,dy,dz],.012,cream,rotor);
      }
    } else {
      for(const [r,width,color] of [[radius,.2,0x263138],[radius*.55,.215,0xb7c5c8]]) {
        const tire=cylinder(r,r,width,color,0,0,0,rotor,20);
        tire.rotation.z=Math.PI/2;
      }
    }
    box(.23,.045,.045,cream,Math.sign(x||1)*.12,0,0,.01,rotor);
    wheels.push({wheel:rotor,radius});
  }
  function rod(a,b,r,color,parent=body) {
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const center=start.clone().add(end).multiplyScalar(.5);
    const bar=cylinder(r,r,start.distanceTo(end),color,...center.toArray(),parent,8);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.sub(start).normalize());
    return bar;
  }
  function seated(parent,x,y,z,color,helmet=false) {
    const driver=parent===body;
    const torso=box(.34,.48,.26,color,x,y+.17,z,.08,parent);
    const head=sphere(.2,0xd9b48c,x,y+.59,z+.03,parent);
    const hat=sphere(.21,helmet?cream:0x5d4945,x,y+.7,z,parent,[1,.6,1]);
    if(driver)for(const [object,role] of [[torso,'jacket'],[head,'skin'],[hat,'hat']])object.userData.driverRole=role;
    for(const side of [-1,1]) {
      box(.13,.15,.4,dark,x+side*.11,y-.09,z+.12,.04,parent);
      const arm=rod([x+side*.2,y+.3,z],[x+side*.24,y+.1,z+.4],.055,color,parent);
      if(driver)arm.userData.driverRole='jacket';
    }
  }
  function parcelBox(x,y,z) {
    box(.7,.57,.65,0xd4ac7b,x,y,z,.04,cargo);
    box(.12,.58,.66,cream,x,y,z,.01,cargo);
  }
  function pane(w,h,d,x,y,z) {
    const window=box(w,h,d,glass,x,y,z,.025,body);
    window.material=window.material.clone();
    window.material.transparent=true;
    window.material.opacity=.35;
    window.material.depthWrite=false;
  }
  function light(w,h,d,color,x,y,z) {
    const object=box(w,h,d,color,x,y,z,.02,body);
    object.material=new THREE.MeshBasicMaterial({color});
  }
  if(id==='bike'||id==='moto') {
    const motor=id==='moto',r=motor ? .36 : .4;
    wheel(0,-.87,r);wheel(0,.87,r);
    const frame=vehicle.color;
    for(const [a,b] of [
      [[0,r,-.87],[0,.95,-.2]],[[0,.95,-.2],[0,.45,.05]],[[0,.45,.05],[0,r,-.87]],
      [[0,.95,-.2],[0,1.02,.58]],[[0,.45,.05],[0,1.02,.58]],[[0,1.02,.58],[0,r,.87]],
    ]) rod(a,b,motor ? .065 : .035,frame);
    box(.42,.12,.58,dark,0,1.05,-.27,.05,body);
    rod([0,1.02,.58],[0,1.35,.55],.04,dark);
    rod([-.35,1.35,.55],[.35,1.35,.55],.04,dark);
    if(motor) {
      box(.49,.43,.69,frame,0,.75,.23,.13,body);
      cylinder(.22,.22,.35,0x758289,0,.48,-.1,body,12).rotation.z=Math.PI/2;
      box(.35,.25,.3,frame,0,1.03,.86,.06,body);
      light(.18,.12,.04,0xffe6a3,0,1.06,1.02);
    }
    seated(body,0,1.2,-.12,0x637b9b,true);
    for(const side of [-1,1]) {
      const leg=new THREE.Group();leg.position.set(side*.16,1.1,-.12);body.add(leg);
      rod([0,0,0],[0,-.59,.18],.07,dark,leg);legs.push(leg);
    }
    parcelBox(0,1.22,-.92);
    light(.2,.07,.04,0xf07476,0,.9,-1.16);
  } else {
    const truck=id==='truck',offroad=id==='offroad',cyber=id==='cyber';
    const r=offroad ? .44 : truck ? .4 : .36,axle=truck?1.32:1.04;
    for(const x of [-.83,.83]) {
      wheel(x,axle,r);wheel(x,-axle,r);
      if(truck)wheel(x,-.57,r);
    }
    box(1.7,.32,truck?3.9:3, dark,0,r+.12,0,.08,body);
    if(!cyber)box(1.73,.46,truck?1.3:3,vehicle.color,0,r+.43,truck?1.35:0,.12,body);
    if(truck) {
      box(1.76,.86,1.3,vehicle.color,0,1.35,1.34,.08,body);
      pane(1.48,.47,.03,0,1.55,2.01);
      pane(.03,.46,.88,.89,1.55,1.4);pane(.03,.46,.88,-.89,1.55,1.4);
      box(1.8,.12,1.4,cream,0,1.85,1.34,.04,body);
      seated(body,-.35,.95,1.34,0x587b86);
      box(1.8,.14,2.5,cream,0,.89,-.58,.03,body);
      for(const x of [-.86,.86])box(.12,.7,2.5,vehicle.color,x,1.2,-.58,.025,body);
      box(1.6,.6,.7,0xd39b84,0,1.22,-1.2,.09,cargo);
      box(1.6,.68,.19,0xc88f77,0,1.6,-1.48,.06,cargo);
      for(const [x,z,y] of [[-.43,0,1.22],[.36,0,1.22],[.36,0,1.79]])parcelBox(x,y,z);
    } else {
      const roof=offroad?2.08:1.84;
      if(cyber) {
        const hull=new THREE.Shape();
        hull.moveTo(-1.5,0);hull.lineTo(1.5,0);hull.lineTo(1.5,.3);hull.lineTo(.35,.55);hull.lineTo(-1.5,.45);hull.closePath();
        const base=new THREE.ExtrudeGeometry(hull,{depth:1.73,bevelEnabled:false});
        base.translate(0,0,-.865);
        mesh(base,vehicle.color,0,r+.2,0,body).rotation.y=-Math.PI/2;
        const shape=new THREE.Shape();
        shape.moveTo(-1.35,0);shape.lineTo(-.65,.58);shape.lineTo(.18,.86);shape.lineTo(1.35,0);shape.closePath();
        const geometry=new THREE.ExtrudeGeometry(shape,{depth:1.58,bevelEnabled:false});
        geometry.translate(0,0,-.79);
        const cab=mesh(geometry,glass,0,.99,-.1,body);cab.rotation.y=-Math.PI/2;
        cab.material=cab.material.clone();cab.material.transparent=true;cab.material.opacity=.48;cab.material.depthWrite=false;
        rod([-.81,1.57,-.75],[-.81,1.85,.08],.04,vehicle.color);
        rod([.81,1.57,-.75],[.81,1.85,.08],.04,vehicle.color);
        box(1.64,.08,.88,vehicle.color,0,1.75,-.335,.02,body).rotation.x=-Math.atan2(.28,.83);
        light(1.53,.06,.04,0xe5f5ff,0,1.03,1.52);
      } else {
        pane(1.5,.65,1.5,0,roof-.4,-.14);
        for(const x of [-.76,.76])for(const z of [-.9,.6])box(.08,.75,.08,vehicle.color,x,roof-.42,z,.02,body);
        box(1.64,.12,1.65,vehicle.color,0,roof,-.14,.06,body);
        for(const x of [-.57,.57])light(.35,.13,.04,0xffe6a3,x,.92,1.52);
      }
      if(id!=='robotaxi')seated(body,-.35,.9,0,0x587b86);
      seated(passenger,.35,.9,0,0xd38f9e);
      if(offroad) {
        const spare=cylinder(.39,.39,.2,dark,0,1.04,-1.62,body,20);spare.rotation.x=Math.PI/2;
        box(1.55,.09,1.2,dark,0,2.2,-.2,.03,body);
      }
      if(id==='car') {
        box(.56,.23,.32,0xffe0a1,0,1.99,-.15,.04,body);
        for(const x of [-.16,0,.16])box(.07,.08,.01,dark,x,2,-.32,.005,body);
      }
      if(id==='robotaxi') {
        cylinder(.23,.28,.2,dark,0,2.02,-.14,body,16);
        light(.42,.09,.35,0x82f0e0,0,2.15,-.14);
        light(1.48,.06,.04,0x82f0e0,0,.97,1.53);
        box(.45,.18,.5,0xb4f1e6,-.35,1.17,0,.05,body);
      }
    }
    for(const x of [-.57,.57])light(.34,.11,.04,0xee737c,x,.86,truck?-1.98:-1.52);
    if(truck)for(const x of [-.57,.57])light(.32,.13,.04,0xffe6a3,x,1.03,2.01);
  }
  return {group,body,wheels,animate(state,time) {
    cargo.visible=state.stage==='delivery';
    passenger.visible=state.stage==='delivery';
    legs.forEach((leg,i)=>{leg.rotation.x=id==='bike'?Math.sin(time*Math.hypot(state.vx,state.vz)*1.8+i*Math.PI)*.5:0;});
  }};
}
