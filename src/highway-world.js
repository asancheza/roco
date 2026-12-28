import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {highwayX as centerX,highwayYaw as roadYaw,highwayHeight as roadHeight,highwayStop as exitAt,highwayFork as forkAt,highwayRoute,isHighway,HIGHWAY_WIDTH,highwayGuidance} from './highway.js';
import {roadSection,SECTION_LENGTH,advancedCourse,courseDistrict,poweredCourse} from './courses.js';
import {powerObjects,pulseTarget} from './powers.js';

function createRouteWorld(scene,material,label,level,course=null) {
  const highwayX=(z)=>centerX(z,level,course),highwayYaw=(z)=>roadYaw(z,level,course);
  const highwayHeight=(z)=>roadHeight(z,level,course),highwayStop=(index)=>exitAt(index,level,course);
  const highwayFork=(z)=>forkAt(z,level,course);
  const route=highwayRoute(level);
  const ownedMaterials=new Set();
  const glows=new Map();
  const landmarkZ=route.theme==='dubai'?-180:route.theme==='tokyo'?-50:route.theme==='desert'?-80:route.theme==='amalfi'?-70:50;
  let auroraMaterial;
  const group=new THREE.Group();
  scene.add(group);
  const boxGeometry=new THREE.BoxGeometry(1,1,1);
  function box(parent,w,h,d,color,x,y,z) {
    const mesh=new THREE.Mesh(boxGeometry,material(color));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  function glow(parent,w,h,d,color,x,y,z) {
    const mesh=box(parent,w,h,d,color,x,y,z);
    if(!glows.has(color)) {
      const mat=new THREE.MeshBasicMaterial({color});
      glows.set(color,mat);ownedMaterials.add(mat);
    }
    mesh.material=glows.get(color);
    return mesh;
  }
  function rock(parent,x,z,radius,height,color) {
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius*0.55,radius,height,6),material(color));
    mesh.position.set(x,height/2-2,z);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
  }
  function bake(parent) {
    parent.updateMatrixWorld(true);
    const batches=new Map();
    for(const mesh of [...parent.children]) {
      if(!mesh.isMesh) continue;
      const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrix);
      if(!batches.has(mesh.material)) batches.set(mesh.material,[]);
      batches.get(mesh.material).push(geometry);
      parent.remove(mesh);
    }
    for(const [mat,geometries] of batches) {
      const mesh=new THREE.Mesh(mergeGeometries(geometries),mat);
      mesh.castShadow=mesh.receiveShadow=true;
      parent.add(mesh);
      geometries.forEach((geometry)=>geometry.dispose());
    }
  }
  function ribbon(parent,width,offset,color,height,length=100,elevated=true) {
    const positions=new Float32Array(21*6);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const indices=[];
    for(let i=0;i<20;i++) indices.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3);
    geometry.setIndex(indices);
    const mesh=new THREE.Mesh(geometry,material(color));
    mesh.receiveShadow=true;
    parent.add(mesh);
    return {
      update(base) {
        for(let i=0;i<=20;i++) {
          const z=i/20*length;
          const x=highwayX(base+z,level)+(typeof offset==='function'?offset(z):offset);
          const y=height+(elevated?highwayHeight(base+z,level):0);
          const w=typeof width==='function'?width():width;
          positions.set([x-w/2,y,z,x+w/2,y,z],i*6);
        }
        geometry.attributes.position.needsUpdate=true;
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
      },
    };
  }
  const apexMaterial=course?label('LIFT TURBO · APEX','#ffe1a0','#51462c',1024,256):null;
  if(apexMaterial)ownedMaterials.add(apexMaterial);
  let arrows;
  {
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1.3,0,1.7,1.3,0,1.7,0,0,-1.7],3));
    geometry.computeVertexNormals();
    const mat=new THREE.MeshBasicMaterial({color:0xb7ee79,side:THREE.DoubleSide,transparent:true,opacity:.8,depthWrite:false});
    ownedMaterials.add(mat);
    arrows=new THREE.InstancedMesh(geometry,mat,10);arrows.frustumCulled=false;group.add(arrows);
  }
  let powerVisuals;
  if(poweredCourse(course)) {
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const glowMaterial=(color,opacity=1)=>{
      const mat=new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1});
      ownedMaterials.add(mat);return mat;
    };
    const gold=glowMaterial(0xffd684),pink=glowMaterial(0xd1a4ed),cyan=glowMaterial(0x8ddce9);
    const muted=glowMaterial(0xe6af7e),ring=new THREE.TorusGeometry(.7,.18,5,10);
    const coins=new THREE.InstancedMesh(ring,gold,100);
    const boxes=new THREE.InstancedMesh(new THREE.BoxGeometry(2,2,2),pink,8);
    const mark=label('?','#f2e8ff','#4d2f66',128,128);ownedMaterials.add(mark);
    const marks=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5,1.5),mark,8);
    const discs=new THREE.InstancedMesh(new THREE.TorusGeometry(.65,.2,5,12),cyan,8);
    for(const mesh of [coins,boxes,marks,discs]) {mesh.frustumCulled=false;group.add(mesh);}
    const drones=Array.from({length:10},()=>{
      const model=new THREE.Group(),core=new THREE.Mesh(new THREE.OctahedronGeometry(1.1),pink);
      model.add(core);
      for(const x of [-1.4,1.4])for(const z of [-.8,.8]) {
        box(model,2,.18,.18,0x50667c,x/2,0,z);
        const rotor=new THREE.Mesh(new THREE.TorusGeometry(.5,.09,4,10),cyan);
        rotor.position.set(x,.2,z);rotor.rotation.x=Math.PI/2;model.add(rotor);
      }
      group.add(model);return {model,core};
    });
    const shield=new THREE.Mesh(new THREE.SphereGeometry(2.3,16,10),glowMaterial(0x8ddce9,.18));
    const magnet=new THREE.Mesh(new THREE.TorusGeometry(12,.08,4,40),glowMaterial(0xb7ee79,.55));
    magnet.rotation.x=Math.PI/2;
    const lock=new THREE.Mesh(new THREE.TorusGeometry(2.4,.12,4,32),glowMaterial(0x8ddce9,.85));
    const impact=new THREE.Mesh(new THREE.TorusGeometry(2.6,.18,4,32),glowMaterial(0xd1a4ed,.85));
    lock.rotation.x=impact.rotation.x=Math.PI/2;
    group.add(lock,impact);
    const trail=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.6),glowMaterial(0xffbc81,.7),8);
    trail.frustumCulled=false;group.add(shield,magnet,trail);
    const transform=new THREE.Object3D();
    const draw=(mesh,items,height,scale=1,spin=true)=>{
      mesh.count=items.length;
      items.forEach((item,i)=>{
        transform.position.set(item.x,highwayHeight(item.z)+height,item.z);
        transform.rotation.set(0,!spin||reduced?0:stateTime*1.5+i,0);
        transform.scale.setScalar(scale);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);
      });
      mesh.instanceMatrix.needsUpdate=true;
    };
    let stateTime=0;
    powerVisuals=(state)=>{
      stateTime=state.elapsed;
      const objects=powerObjects(state),p=state.powers;
      const target=p.item==='pulse'?pulseTarget(state,objects.drones):null;
      lock.visible=Boolean(target);
      if(target)lock.position.set(target.x,highwayHeight(target.z)+1.8,target.z);
      const hit=p.lastHit,remaining=hit?Math.max(0,hit.until-state.elapsed)/1.5:0;
      impact.visible=remaining>0;
      if(remaining>0) {
        impact.position.set(hit.x,highwayHeight(hit.z)+1.8,hit.z);
        impact.scale.setScalar(reduced?1:1+(1-remaining)*2);
        impact.material.opacity=remaining*.85;
      }
      draw(coins,objects.coins,1.3);draw(boxes,objects.boxes,1.8);draw(discs,p.discs,1.6);
      draw(marks,objects.boxes,3.7,1,false);
      drones.forEach(({model,core},i)=>{
        const drone=objects.drones[i];model.visible=Boolean(drone);
        if(!drone)return;
        model.position.set(drone.x,highwayHeight(drone.z)+1.8,drone.z);
        model.rotation.z=reduced?0:Math.sin(stateTime*2+i)*.08;
        core.material=drone.stunned?muted:pink;model.scale.setScalar(drone.hit?.85:1);
      });
      shield.visible=p.shield>0;shield.position.set(state.x,state.y+1.1,state.z);
      magnet.visible=p.magnet>0;magnet.position.set(state.x,state.y+.35,state.z);
      trail.visible=p.turbo>0&&state.boosting;
      const speed=Math.hypot(state.vx,state.vz)||1;
      draw(trail,Array.from({length:8},(_,i)=>({x:state.x-state.vx/speed*(2+i*.9),z:state.z-state.vz/speed*(2+i*.9)})),.8,.8);
    };
  }
  const chunks=Array.from({length:12},()=>{
    const parent=new THREE.Group();
    group.add(parent);
    const strips=[
      ribbon(parent,520,0,route.ground,0,100,false),
      ribbon(parent,34,72,route.shore,0.02,100,false),
      ribbon(parent,320,249,route.water,0.01,100,false),
      ribbon(parent,HIGHWAY_WIDTH+6,0,route.shore,0.06),
      ribbon(parent,HIGHWAY_WIDTH,0,route.road,0.1),
      ...[-1,1].map((side)=>ribbon(parent,0.2,side*HIGHWAY_WIDTH/2,0xf4eed1,0.12)),
      ...(route.theme==='norway'||route.theme==='tokyo'?[-1,1].map((side)=>ribbon(parent,0.25,side*16,route.accent,0.9)):[]),
    ];
    const dashes=new THREE.InstancedMesh(new THREE.BoxGeometry(0.16,0.025,4),material(0xe8edda),30);
    parent.add(dashes);
    const scenery=new THREE.Group();
    parent.add(scenery);
    if(route.theme==='miami') for(const z of [15,65]) {
      box(scenery,0.55,7,0.55,0xb29b72,64,3.5,z);
      for(let i=0;i<6;i++) {
        const leaf=box(scenery,0.8,0.15,5,0x719b70,64,7,z);
        leaf.rotation.y=i*Math.PI/3;
        leaf.rotation.z=0.15;
      }
    }
    if(['miami','tokyo','dubai','amalfi'].includes(route.theme)) for(const [x,z,h,color] of
      route.theme==='tokyo'?[[-45,20,45,0x273c58],[-72,65,58,0x343349],[52,55,33,0x273d4c]]:
      route.theme==='dubai'?[[-60,25,35,0xa9bbc0],[-85,68,48,0xb9c0bd]]:
      route.theme==='amalfi'?[[-42,25,15,0xe8c294],[-58,50,24,0xd7b3a5],[-76,75,32,0xcac89d]]:
      [[-60,25,14,0xe6b8c5],[-78,68,21,0xb1d1c9]]) {
      box(scenery,12,h,12,color,x,h/2,z);
      for(let y=3;y<h;y+=3) {
        box(scenery,12.5,0.3,12.5,0xf1dfc5,x,y,z);
        for(const dx of [-3,0,3]) {
          if(route.theme==='tokyo') glow(scenery,1.4,1.5,0.15,y%2?0x75dfed:0xd192eb,x+dx,y-1.3,z+6.05);
          else box(scenery,1.4,1.5,0.15,0x78999b,x+dx,y-1.3,z+6.05);
        }
      }
      box(scenery,7,1.8,10,color,x,h+0.9,z);
    }
    if(route.theme==='desert') {
      for(const [x,z] of [[-36,15],[39,72]]) {
        box(scenery,0.8,5,0.8,0x56775a,x,2.5,z);
        box(scenery,3,0.7,0.7,0x56775a,x,3,z);
        box(scenery,0.7,2,0.7,0x56775a,x-1.2,3.8,z);
        rock(scenery,x*2,z+20,22,22,0xae694f);
        rock(scenery,x*2,z+20,15,30,0xc48861);
      }
    }
    if(route.theme==='norway'||route.theme==='iceland') {
      for(const [x,z] of [[-62,22],[72,70]]) {
        rock(scenery,x,z,23,route.theme==='iceland'?30:8,route.theme==='iceland'?0x39464d:0x7f9086);
        rock(scenery,x+10,z+16,12,route.theme==='iceland'?18:5,route.theme==='iceland'?0x4f6165:0x879a8a);
      }
    }
    if(route.theme==='amalfi') rock(scenery,-82,35,40,28,0x9b9e7b);
    if(route.theme==='dubai') for(const [x,z] of [[65,20],[-110,65]])rock(scenery,x,z,36,13,0xe1bd8d);
    const aurora=new THREE.Group();
    parent.add(aurora);
    if(route.theme==='iceland') {
      const positions=[],colors=[],uvs=[];
      const vertex=(i,top)=>{
        const x=-220+i/32*440,y=58+Math.sin(i*.22)*8+(top?24+Math.sin(i*.3)*4:0);
        positions.push(x,y,45+Math.sin(i*.18)*16);
        uvs.push(i/32,top);
        const color=new THREE.Color().setHSL(.42+.23*(.5+.5*Math.sin(i*.18)),.72,.62);
        colors.push(...color.toArray());
      };
      for(let i=0;i<32;i++) {
        vertex(i,0);vertex(i+1,0);vertex(i,1);
        vertex(i+1,0);vertex(i+1,1);vertex(i,1);
      }
      const geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
      if(!auroraMaterial) {
        const canvas=document.createElement('canvas');
        canvas.width=2;canvas.height=64;
        const context=canvas.getContext('2d'),gradient=context.createLinearGradient(0,0,0,64);
        gradient.addColorStop(0,'black');gradient.addColorStop(.4,'white');
        gradient.addColorStop(.6,'white');gradient.addColorStop(1,'black');
        context.fillStyle=gradient;context.fillRect(0,0,2,64);
        auroraMaterial=new THREE.MeshBasicMaterial({vertexColors:true,alphaMap:new THREE.CanvasTexture(canvas),transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:false});
        ownedMaterials.add(auroraMaterial);
      }
      aurora.add(new THREE.Mesh(geometry,auroraMaterial));
    }
    const landmark=new THREE.Group();
    parent.add(landmark);
    if(route.theme==='tokyo') {
      for(let i=0;i<7;i++) {
        const width=14-i*1.6;
        for(const x of [-1,1])for(const z of [-1,1])
          box(landmark,.65,4,.65,0xdf665c,-32+x*width/2,2+i*4,landmarkZ+z*width/2);
        box(landmark,width,.6,width,i%2?0xe7dcd3:0xdf665c,-32,4+i*4,landmarkZ);
      }
      glow(landmark,.4,14,.4,0xff9b8b,-32,35,landmarkZ);
    } else if(route.theme==='dubai') {
      for(let i=0;i<8;i++)box(landmark,14-i*1.5,9,12-i,0x607d8b,-36,4.5+i*9,landmarkZ);
      glow(landmark,.45,18,.45,0xffe6ac,-36,81,landmarkZ);
    } else if(route.theme==='amalfi') {
      const arch=new THREE.Mesh(new THREE.TorusGeometry(19,3,8,24,Math.PI),material(0x929783));
      arch.position.set(0,0,landmarkZ);landmark.add(arch);
    } else if(route.theme==='desert') {
      box(landmark,16,5,9,0xe6c79e,-43,2.5,landmarkZ);
      box(landmark,20,.5,12,0xb35e4e,-43,5.25,landmarkZ);
      box(landmark,.4,10,.4,0x806b60,-29,5,landmarkZ+5);
      const mat=label('MOTEL · 66','#fff1d2','#ad5848');
      ownedMaterials.add(mat);
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(10,3),mat);
      sign.position.set(-29,10,landmarkZ+5);landmark.add(sign);
    }
    bake(scenery);
    bake(landmark);
    const supports=new THREE.Group();
    if(route.theme==='norway'||route.theme==='tokyo') {
      parent.add(supports);
      for(const side of [-1,1])box(supports,1,1,2,0x9aaba7,side*11,-.5,50);
    }
    const features={};
    if(course) {
      for(const kind of ['tunnel','bridge','coast','sweeper','split','harbor','downtown']) {
        const feature=new THREE.Group();
        parent.add(feature);features[kind]=feature;
      }
      for(const z of [20,75]) {
        for(const x of [-46,46])box(features.tunnel,2,20,5,0x354455,x,10,z);
        box(features.tunnel,94,2,24,0x263346,0,20,z);
        for(const x of [-18,18])glow(features.tunnel,.4,.4,24,0x8be4ed,x,18.8,z);
      }
      for(const x of [-47,47]) {
        box(features.bridge,2,38,3,0x9abdc5,x,12,50);
        box(features.bridge,.6,.6,100,0x9edee4,x,25,50);
        for(const z of [10,30,50,70,90])box(features.bridge,.25,18,.25,0xa5c3c6,x,15,z);
      }
      for(const x of [-42,42]) {
        box(features.split,1,7,1,0x668d85,x,3.5,50);
        glow(features.split,5,1,.4,0x9ee9be,x,7,50);
      }
      if(courseDistrict(30,course)) {
        for(const x of [-70,70]) {
          for(const z of [15,40,65]) {
            box(features.harbor,14,5,10,z===40?0xc68b69:0x668f9e,x,2.5,z);
            box(features.downtown,16,24,12,0xb4b6bc,x,12,z);
            for(let y=4;y<22;y+=5)glow(features.downtown,16.2,.7,12.2,0xd3d9bd,x,y,z);
          }
          box(features.harbor,2,32,2,0xe3c482,x,16,75);
          box(features.harbor,25,2,2,0xe3c482,x+8,32,75);
          box(features.harbor,.3,22,.3,0xe3c482,x+18,20,75);
        }
        bake(features.harbor);bake(features.downtown);
      }
      features.coast.strip=ribbon(features.coast,150,122,0x4c9eac,.025,100,false);
      features.sweeper.line=ribbon(features.sweeper,.45,0,0xffd485,.19);
      const apex=new THREE.Group();
      parent.add(apex);features.apex=apex;
      box(apex,HIGHWAY_WIDTH,.035,1,0xffd485,0,.2,0);
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(10,1.7),apexMaterial);
      sign.position.set(-23,5,0);apex.add(sign);
      for(const kind of ['tunnel','bridge','split'])bake(features[kind]);
    }
    return {parent,strips,dashes,scenery,landmark,supports,aurora,features,index:null};
  });
  const exits=Array.from({length:3},()=>{
    const parent=new THREE.Group();
    group.add(parent);
    let side=1;
    const slip=ribbon(parent,8,(z)=>side*(14+20*Math.sin(z/120*Math.PI)),0x8eaaa0,0.15,120);
    const service=new THREE.Group();
    parent.add(service);
    box(service,11,0.1,13,0xc4d89f,0,0.18,60);
    box(service,3,1.3,3,0xe5c7a2,0,0.85,65);
    box(service,5,0.2,4,0x8bac7e,0,3,65);
    for(const x of [-2,2]) box(service,0.15,2.8,0.15,0x647f70,x,1.5,65);
    const ringMaterial=new THREE.MeshBasicMaterial({color:0xb7ee79,side:THREE.DoubleSide});
    ownedMaterials.add(ringMaterial);
    const ring=new THREE.Mesh(new THREE.RingGeometry(7.5,8,48),ringMaterial);
    ring.rotation.x=-Math.PI/2;ring.position.set(0,.27,60);service.add(ring);
    for(const x of [-6,6])for(const z of [54,66])glow(service,.18,6,.18,0xb7ee79,x,3,z);
    const serviceMaterial=label('AUTO SERVICE','#eaffd0','#376858',512,128);
    ownedMaterials.add(serviceMaterial);
    const serviceSign=new THREE.Mesh(new THREE.PlaneGeometry(9,2.1),serviceMaterial);
    serviceSign.position.set(0,7,60);service.add(serviceSign);
    bake(service);
    const board=new THREE.Group();
    parent.add(board);
    box(board,12,2.8,0.35,0x376858,0,6,0);
    for(const x of [-5,5]) box(board,0.2,6,0.2,0xa8b5a8,x,3,0);
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(11.5,2.4));
    sign.position.set(0,6,0.2);
    board.add(sign);
    return {parent,index:null,update(index) {
      parent.visible=index>=0;
      if(index<0||index===this.index) return;
      this.index=index;
      const stop=highwayStop(index,level);
      side=stop.side;
      parent.position.z=stop.z-60;
      slip.update(stop.z-60);
      service.position.x=stop.x;
      service.position.y=highwayHeight(stop.z,level);
      board.position.set(highwayX(stop.z+170,level)+side*19,highwayHeight(stop.z+170,level),230);
      if(sign.material.map) sign.material.map.dispose();
      ownedMaterials.delete(sign.material);
      sign.material.dispose();
      sign.material=label(`EXIT ${index+1} ${side>0?'RIGHT →':'← LEFT'}`,'#f3f6da','#376858',1024,256);
      ownedMaterials.add(sign.material);
    }};
  });
  const forks=Array.from({length:3},()=>{
    const parent=new THREE.Group();
    group.add(parent);
    const offset=(z,base)=>highwayFork(base+z,level).x-highwayX(base+z,level);
    let base=0;
    const length=course?160:120;
    const width=()=>highwayFork(base+length/2).width;
    const road=ribbon(parent,width,(z)=>offset(z,base),0x466878,.18,length);
    const edges=[-1,1].map((side)=>ribbon(parent,.25,(z)=>offset(z,base)+side*width()/2,0x83dfed,.21,length));
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(7,1.4),label('CYAN FORK · +300','#d4faff','#294859',1024,256));
    ownedMaterials.add(sign.material);
    parent.add(sign);
    return {index:null,update(index,enabled) {
      parent.visible=enabled;
      if(!enabled||this.index===index)return;
      this.index=index;
      const end=highwayStop(index,level).z+40;
      base=end;
      parent.position.z=base;
      road.update(base);edges.forEach((edge)=>edge.update(base));
      const side=highwayStop(index,level).side;
      if(course) {
        const fork=highwayFork(base+length/2);
        ownedMaterials.delete(sign.material);
        sign.material.map?.dispose();sign.material.dispose();
        sign.material=label(`${advancedCourse(course)?'SHORT CUT':fork.grade+' FORK'} · +${fork.reward}`,'#d4faff','#294859',1024,256);
        ownedMaterials.add(sign.material);
      }
      sign.position.set(highwayX(base+length,level)+side*22,highwayHeight(base+length,level)+5,length+20);
    }};
  });
  return {dispose() {
    const geometries=new Set();
    group.traverse((object)=>{if(object.geometry)geometries.add(object.geometry);});
    geometries.forEach((geometry)=>geometry.dispose());
    ownedMaterials.forEach((mat)=>{mat.map?.dispose();mat.alphaMap?.dispose();mat.dispose();});
    group.removeFromParent();
  },update(state) {
    group.visible=isHighway(state);
    if(!group.visible) return;
    powerVisuals?.(state);
    const first=Math.floor(state.z/100)-8;
    for(let i=0;i<chunks.length;i++) {
      const chunk=chunks[i],index=first+i,base=index*100;
      if(chunk.index===index) continue;
      chunk.index=index;
      chunk.parent.position.z=base;
      chunk.strips.forEach((strip)=>strip.update(base));
      const transform=new THREE.Object3D();
      let n=0;
      for(const lane of [-7,0,7]) for(let z=2;z<100;z+=10) {
        transform.position.set(highwayX(base+z,level)+lane,highwayHeight(base+z,level)+.14,z);
        transform.rotation.y=highwayYaw(base+z,level);
        transform.updateMatrix();
        chunk.dashes.setMatrixAt(n++,transform.matrix);
      }
      chunk.dashes.instanceMatrix.needsUpdate=true;
      chunk.dashes.computeBoundingSphere();
      chunk.scenery.position.x=highwayX(base+50,level);
      chunk.landmark.position.set(highwayX(base+landmarkZ,level),highwayHeight(base+landmarkZ,level),0);
      chunk.landmark.visible=(index+1)%4===0;
      chunk.aurora.visible=(index+2)%4===0;
      chunk.supports.position.set(highwayX(base+50,level),highwayHeight(base+50,level),0);
      chunk.supports.scale.y=highwayHeight(base+50,level)+5;
      if(course) {
        const section=roadSection(base+50,course);
        for(const [kind,feature] of Object.entries(chunk.features))feature.visible=kind===section.kind;
        const district=courseDistrict(base+50,course);
        if(district) {
          chunk.scenery.visible=district==='Downtown';
          chunk.landmark.visible=district==='Downtown'&&(index+1)%4===0;
          chunk.features.harbor.visible=district==='Harbor';chunk.features.downtown.visible=district==='Downtown';
          chunk.features.coast.visible=district==='Coast';
          for(const kind of ['harbor','downtown'])chunk.features[kind].position.set(highwayX(base+50),highwayHeight(base+50),0);
        }
        for(const kind of ['tunnel','bridge','split'])chunk.features[kind].position.set(highwayX(base+50),highwayHeight(base+50),0);
        chunk.features.coast.strip.update(base);
        chunk.features.sweeper.line.update(base);
        const apexZ=section.start-SECTION_LENGTH*.6;
        chunk.features.apex.visible=section.kind==='sweeper'&&apexZ>=base&&apexZ<base+100;
        chunk.features.apex.position.set(highwayX(apexZ),highwayHeight(apexZ),apexZ-base);
      }
    }
    exits.forEach((exit,i)=>exit.update(state.highwayExit+i-1));
    const fork=highwayFork(state.z,level);
    forks.forEach((item,i)=>item.update(fork.index+i,state.mode==='arcade'));
    if(arrows) {
      const guide=highwayGuidance(state),transform=new THREE.Object3D();
      arrows.visible=['exit','apex'].includes(guide.kind);
      arrows.material.color.setHex(guide.kind==='exit'?0xb7ee79:0xffd485);
      for(let i=0;i<10;i++) {
        const z=state.z-8-i*7,center=highwayX(z);
        const p=guide.kind==='exit'?Math.max(0,Math.min(1,(120-(z-guide.z))/120)):0;
        const x=guide.kind==='exit'?center+(guide.x-highwayX(guide.z))*p:center;
        transform.position.set(x,highwayHeight(z)+.3,z);transform.rotation.y=highwayYaw(z);
        transform.scale.setScalar(z<guide.z-5?0:1);transform.updateMatrix();
        arrows.setMatrixAt(i,transform.matrix);
      }
      arrows.instanceMatrix.needsUpdate=true;
    }
  }};
}

export function createHighway(scene,material,label) {
  let activeKey=null,world=null;
  return {update(state) {
    const key=`${state.level}:${state.course??'classic'}`;
    if(isHighway(state)&&key!==activeKey) {
      world?.dispose();
      activeKey=key;
      world=createRouteWorld(scene,material,label,state.level,state.course);
    }
    world?.update(state);
  }};
}
