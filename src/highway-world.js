import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {highwayX,highwayYaw,highwayStop,isHighway,HIGHWAY_WIDTH} from './highway.js';

export function createHighway(scene,material,label) {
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
  function ribbon(parent,width,offset,color,height,length=100) {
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
          const x=highwayX(base+z)+(typeof offset==='function'?offset(z):offset);
          positions.set([x-width/2,height,z,x+width/2,height,z],i*6);
        }
        geometry.attributes.position.needsUpdate=true;
        geometry.computeVertexNormals();
        geometry.computeBoundingSphere();
      },
    };
  }
  const chunks=Array.from({length:12},()=>{
    const parent=new THREE.Group();
    group.add(parent);
    const strips=[
      ribbon(parent,220,0,0xb7c89e,0),
      ribbon(parent,34,72,0xf1dfb2,0.02),
      ribbon(parent,320,249,0x78bfc7,0.01),
      ribbon(parent,HIGHWAY_WIDTH+6,0,0xadb5a6,0.06),
      ribbon(parent,HIGHWAY_WIDTH,0,0x637b80,0.1),
      ...[-1,1].map((side)=>ribbon(parent,0.2,side*HIGHWAY_WIDTH/2,0xf4eed1,0.12)),
    ];
    const dashes=new THREE.InstancedMesh(new THREE.BoxGeometry(0.16,0.025,4),material(0xe8edda),30);
    parent.add(dashes);
    const scenery=new THREE.Group();
    parent.add(scenery);
    for(const z of [15,65]) {
      box(scenery,0.55,7,0.55,0xb29b72,64,3.5,z);
      for(let i=0;i<6;i++) {
        const leaf=box(scenery,0.8,0.15,5,0x719b70,64,7,z);
        leaf.rotation.y=i*Math.PI/3;
        leaf.rotation.z=0.15;
      }
    }
    for(const [x,z,h,color] of [[-60,25,14,0xe6b8c5],[-78,68,21,0xb1d1c9]]) {
      box(scenery,12,h,12,color,x,h/2,z);
      for(let y=3;y<h;y+=3) {
        box(scenery,12.5,0.3,12.5,0xf1dfc5,x,y,z);
        for(const dx of [-3,0,3]) box(scenery,1.4,1.5,0.15,0x78999b,x+dx,y-1.3,z+6.05);
      }
      box(scenery,7,1.8,10,color,x,h+0.9,z);
    }
    bake(scenery);
    return {parent,strips,dashes,scenery,index:null};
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
      const stop=highwayStop(index);
      side=stop.side;
      parent.position.z=stop.z-60;
      slip.update(stop.z-60);
      service.position.x=stop.x;
      board.position.set(highwayX(stop.z+70)+side*19,0,130);
      if(sign.material.map) sign.material.map.dispose();
      sign.material.dispose();
      sign.material=label(`${stop.name} ${side>0?'→':'←'}`,'#f3f6da','#376858',1024,256);
    }};
  });
  return {update(state) {
    group.visible=isHighway(state);
    if(!group.visible) return;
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
        transform.position.set(highwayX(base+z)+lane,0.14,z);
        transform.rotation.y=highwayYaw(base+z);
        transform.updateMatrix();
        chunk.dashes.setMatrixAt(n++,transform.matrix);
      }
      chunk.dashes.instanceMatrix.needsUpdate=true;
      chunk.dashes.computeBoundingSphere();
      chunk.scenery.position.x=highwayX(base+50);
    }
    exits.forEach((exit,i)=>exit.update(state.highwayExit+i-1));
  }};
}
