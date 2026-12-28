import * as THREE from 'three';
import {DRIVING_FEEL} from './fleet.js';
import {advancedCourse} from './courses.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DEPOT, STOPS, depotFor, orderFor, stopForIndex } from './game.js';
import { LEVELS, RAMPS, BOOST_PADS, actorsAt } from './levels.js';
import {createHighway} from './highway-world.js';
import {isHighway,highwayHeight} from './highway.js';
import {vehicleFor,serviceFor} from './fleet.js';
import {createVehicleModel} from './fleet-world.js';
import {COSMETICS,AVATARS} from './mastery.js';

const palette = {
  cream: 0xf6eedb, peach: 0xe7ab87, salmon: 0xd88e78, blue: 0x8dbdc7,
  yellow: 0xe8c985, green: 0x6f9169, dark: 0x29443f, road: 0xc3b9a2,
};

export function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  const oldTown = new THREE.Group();
  scene.add(oldTown);
  scene.background = new THREE.Color(0xdcece7);
  scene.fog = new THREE.Fog(0xdcece7, 85, 180);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 240);
  const obstacles = [];
  const buildings = [];
  const materials = new Map();
  const animated = [];
  const material = (color, roughness = 0.85) => {
    const key = `${color}:${roughness}`;
    if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
    return materials.get(key);
  };
  function mesh(geometry, color, x, y, z, parent = oldTown) {
    const object = new THREE.Mesh(geometry, material(color));
    object.position.set(x, y, z);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  function box(w, h, d, color, x, y, z, radius = 0.08, parent = oldTown) {
    return mesh(radius ? new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 3, h / 3, d / 3))
      : new THREE.BoxGeometry(w, h, d), color, x, y, z, parent);
  }
  function cylinder(top, bottom, height, color, x, y, z, parent = oldTown, sides = 16) {
    return mesh(new THREE.CylinderGeometry(top, bottom, height, sides), color, x, y, z, parent);
  }
  function sphere(radius, color, x, y, z, parent = oldTown, scale = [1, 1, 1]) {
    const object = mesh(new THREE.IcosahedronGeometry(radius, 1), color, x, y, z, parent);
    object.scale.set(...scale);
    return object;
  }
  function collider(x, z, w, d, height) {
    obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, height });
  }
  function label(text, color = '#29443f', background = '#f6eedb', width = 512, height = 128) {
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    const ctx = surface.getContext('2d');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = color;
    ctx.font = `700 ${height * 0.46}px "Avenir Next", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2, width * 0.9);
    const texture = new THREE.CanvasTexture(surface);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return new THREE.MeshBasicMaterial({ map: texture });
  }

  const ambient=new THREE.HemisphereLight(0xfff9e9, 0x85a695, 2.8);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(0xffedcd, 4);
  sun.position.set(-25, 45, 28);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 240 });
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.00015;
  sun.shadow.radius = 3;
  scene.add(sun);
  scene.add(sun.target);
  let graphics='auto',effectiveQuality='high';
  function setQuality(value) {
    if(!['auto','high','low'].includes(value))throw new RangeError('Unknown graphics quality');
    graphics=value;
    effectiveQuality=value==='auto'?(matchMedia('(pointer:coarse)').matches?'low':'high'):value;
    renderer.setPixelRatio(Math.min(devicePixelRatio,effectiveQuality==='low'?1:2));
    renderer.shadowMap.enabled=effectiveQuality==='high';
    sun.castShadow=effectiveQuality==='high';
    renderer.shadowMap.needsUpdate=true;
  }
  const quality=()=>({requested:graphics,effective:effectiveQuality,pixelRatio:renderer.getPixelRatio(),
    shadows:renderer.shadowMap.enabled,width:canvas.width,height:canvas.height});
  box(350, 0.2, 350, 0xa5ccca, 0, -2.35, 0, 0,scene);
  const foundation = new THREE.Group();
  scene.add(foundation);
  const islandBase=box(68, 2.5, 68, 0xd8c8a9, 0, -1.35, 0, 0.6,foundation);
  const islandGround=box(66, 0.25, 66, 0xe3dbc5, 0, -0.03, 0, 0.2,foundation);
  islandGround.material=islandGround.material.clone();
  const avenue=box(8.5, 0.025, 65, palette.road, 0, 0.108, 0, 0,foundation);
  const crossStreets=[14,-14].map((z)=>box(65,0.025,z===14?7.5:6.5,palette.road,0,0.11,z,0,foundation));
  for (let z = -29; z <= 29; z += 5) {
    if (Math.abs(z - 14) > 5 && Math.abs(z + 14) > 4 && Math.abs(z + 3) > 7)
      box(0.13, 0.02, 1.9, 0xf1ead7, 0, 0.13, z, 0);
  }
  for (let x = -30; x <= 30; x += 2.2) {
    box(1.7, 0.035, 0.22, 0xf8efda, x, 0.13, 32, 0);
    box(1.7, 0.035, 0.22, 0xf8efda, x, 0.13, -32, 0);
  }
  for (const z of [8.6, 19.2]) {
    for (let x = -3; x <= 3; x += 1.2) box(0.65, 0.025, 2.5, 0xf5eddc, x, 0.14, z, 0);
  }
  for (let x = -9; x <= 8; x += 2) {
    for (let z = -10; z <= 6; z += 2)
      box(1.97, 0.025, 1.97, (x + z) % 4 === 0 ? 0xede4cf : 0xe7ddc6, x, 0.135, z, 0);
  }

  function windowAt(parent, x, y, z, shutter) {
    box(1.18, 1.7, 0.14, 0xf8efdc, x, y, z, 0.04, parent);
    box(0.83, 1.32, 0.18, 0x405e60, x, y, z + 0.07, 0.02, parent);
    box(0.055, 1.33, 0.05, 0xe8d8b8, x, y, z + 0.19, 0, parent);
    box(0.83, 0.06, 0.05, 0xe8d8b8, x, y, z + 0.19, 0, parent);
    box(1.4, 0.12, 0.4, 0xf2e5cb, x, y - 0.9, z + 0.06, 0.025, parent);
    if (shutter) {
      box(0.3, 1.55, 0.1, shutter, x - 0.77, y, z, 0.02, parent);
      box(0.3, 1.55, 0.1, shutter, x + 0.77, y, z, 0.02, parent);
    }
  }
  function building(x, z, w, d, height, color, title, accent, rotation = 0,parent=oldTown,physical=true) {
    const group = new THREE.Group();
    group.position.set(x, 0.14, z);
    group.rotation.y = rotation;
    parent.add(group);
    box(w + 0.5, 0.25, d + 0.5, 0xd5cfba, 0, 0.06, 0, 0.08, group);
    box(w, height, d, color, 0, height / 2 + 0.15, 0, 0.15, group);
    box(w + 0.35, 0.26, d + 0.35, 0xf6e9d1, 0, height + 0.12, 0, 0.05, group);
    box(w - 0.45, 0.13, d - 0.45, 0xc17f62, 0, height + 0.28, 0, 0.03, group);
    for (const side of [-1, 1]) {
      box(0.23, height + 0.1, 0.25, 0xf0dfc1, side * (w / 2 - 0.08), height / 2, d / 2 + 0.03, 0.02, group);
    }
    const rows = height > 8 ? [4.1, 7.2] : [height - 1.7];
    for (let wx = -w / 2 + 1.5; wx < w / 2 - 0.9; wx += 2.5) {
      for (const y of rows) windowAt(group, wx, y, d / 2 + 0.08, accent);
    }
    box(1.45, 2.65, 0.18, accent || palette.dark, 0, 1.5, d / 2 + 0.06, 0.05, group);
    box(1.15, 1.6, 0.1, 0x406362, 0, 1.8, d / 2 + 0.18, 0.02, group);
    sphere(0.065, palette.cream, 0.49, 1.3, d / 2 + 0.27, group);
    if (title) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(w - 1, 5), 1.0), label(title));
      sign.position.set(0, 3.13, d / 2 + 0.17);
      group.add(sign);
      for (let i = 0; i < 10; i++) {
        const awning = box((w - 0.6) / 10, 0.13, 1.7, i % 2 ? palette.cream : accent, -w / 2 + 0.3 + (i + 0.5) * (w - 0.6) / 10, 2.9, d / 2 + 0.8, 0.015, group);
        awning.rotation.x = 0.16;
      }
    }
    if(physical) collider(x, z, w + 0.12, d + 0.12, height);
    box(1, 1.3, 0.8, color, w / 2 - 1.2, height + 0.6, -d / 2 + 1.3, 0.07, group);
    buildings.push({ group, x, z, w, d, height, color, bounds: new THREE.Box3(new THREE.Vector3(x-w/2-0.4,0,z-d/2-0.4),new THREE.Vector3(x+w/2+0.4,height+0.8,z+d/2+0.4)), opacity: 1, meshes: null });
    return group;
  }

  building(-15, 2, 10, 8, 7, palette.peach, 'miga', 0x6f9169);
  building(-22, -22, 11, 11, 9.5, palette.blue, 'CASA NORA', 0x577e8c);
  building(19, -24, 11, 10, 7.8, 0xe3b3ab, 'alma · flores', 0xa65f6c);
  building(26, 24, 10, 10, 8.5, palette.yellow, 'LEO RECORDS', 0x688577, Math.PI);
  building(-8, -27, 11, 8, 11, palette.yellow, '', 0x81937c);
  building(5, -27, 10, 8, 8.4, palette.cream, '', 0x9ca786);
  building(-28, 1, 5.5, 12, 10, 0xdda08b, '', 0xa66e5e);
  building(28, -1, 7, 13, 10, 0xa7bab0, '', 0x5d7d76, -Math.PI / 2);
  building(-22, 26, 14, 8, 8.2, 0xe9c5a6, 'la dolce vita', 0xb5755d, Math.PI);
  building(-6, 29, 11, 6, 7, 0x9bbdb7, '', 0x53756b, Math.PI);
  building(9, 29, 11, 6, 9.3, 0xe2b19a, '', 0xa26b58, Math.PI);

  function tree(x, z, size = 1) {
    const group = new THREE.Group();
    group.position.set(x, 0.15, z);
    oldTown.add(group);
    cylinder(0.13 * size, 0.24 * size, 2.6 * size, 0x92745b, 0, 1.3 * size, 0, group, 7);
    sphere(1.55 * size, 0x829c65, 0, 3.1 * size, 0, group, [1, 1.15, 1]);
    sphere(1.1 * size, 0x9aad76, -0.65 * size, 3.6 * size, 0.25 * size, group);
    collider(x, z, 0.48 * size, 0.48 * size, 2.6 * size);
    animated.push({ object: group, kind: 'tree', phase: x + z });
    return group;
  }
  function planter(x, z, w = 2.1, d = 0.85) {
    box(w, 0.65, d, 0xcc9675, x, 0.47, z, 0.12);
    box(w - 0.2, 0.1, d - 0.14, 0x7d6850, x, 0.82, z, 0.03);
    for (let i = 0; i < 4; i++) {
      sphere(0.38, i % 2 ? 0x849f70 : 0x617e58, x - w * 0.34 + i * w * 0.22, 1, z, oldTown, [1, 1.2, 0.85]);
      sphere(0.1, i % 2 ? 0xefbd92 : 0xd98b94, x - w * 0.34 + i * w * 0.22, 1.35, z);
    }
    collider(x, z, w, d, 0.8);
  }
  function bench(x, z, rotation = 0) {
    const group = new THREE.Group();
    group.position.set(x, 0.15, z);
    group.rotation.y = rotation;
    oldTown.add(group);
    for (let i = 0; i < 4; i++) box(2.6, 0.09, 0.16, 0xa7805f, 0, 0.6, -0.3 + i * 0.2, 0.025, group);
    for (let i = 0; i < 3; i++) box(2.6, 0.17, 0.1, 0xa7805f, 0, 1 + i * 0.21, -0.4, 0.02, group);
    for (const dx of [-0.95, 0.95]) box(0.12, 1.25, 0.12, palette.dark, dx, 0.65, -0.38, 0.025, group);
    collider(x, z, rotation ? 0.95 : 2.7, rotation ? 2.7 : 0.95, 1.5);
  }
  function lamp(x, z) {
    cylinder(0.08, 0.14, 4.7, palette.dark, x, 2.5, z, oldTown, 8);
    box(0.5, 0.65, 0.5, 0xf8e3ae, x, 4.95, z, 0.06);
    box(0.65, 0.12, 0.65, palette.dark, x, 5.3, z, 0.04);
    box(0.5, 0.08, 0.5, palette.dark, x, 4.6, z, 0.03);
    collider(x, z, 0.3, 0.3, 5);
  }
  function umbrella(x, z, color) {
    cylinder(0.04, 0.06, 2.7, 0xe6dcc6, x, 1.5, z);
    const shade = mesh(new THREE.ConeGeometry(1.65, 0.65, 8, 1, true), color, x, 3, z);
    shade.material = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 1 });
    cylinder(0.7, 0.7, 0.12, 0xf3e7d2, x, 1, z);
    cylinder(0.08, 0.13, 0.85, palette.dark, x, 0.55, z);
    for (const side of [-1, 1]) {
      box(0.5, 0.1, 0.5, palette.green, x + side * 0.95, 0.58, z, 0.06);
      box(0.5, 0.55, 0.1, palette.green, x + side * 0.95, 0.9, z - 0.22, 0.03);
    }
    collider(x, z, 2.8, 1.2, 1.4);
  }
  box(11, 0.12, 12, 0xb2ba8a, 15, 0.17, 1.7, 0.8);
  for (const [x, z, size] of [[11,-2,1.1],[19,4,1.2],[11,6,0.9],[-8,-7,0.85],[-7,19,0.95],[7,20,1.1],[-29,17,0.95],[28,-11,0.8],[-14,-16,0.85],[8,-18,0.8],[-30,-29,1],[30,30,1]]) tree(x, z, size);
  bench(10, 1, Math.PI / 2);
  bench(17, 6);
  bench(-6, -3, Math.PI / 2);
  bench(6, -3, -Math.PI / 2);
  for (const [x,z] of [[-5,24],[5,7],[-5,-18],[6,-21],[23,11],[-23,11]]) lamp(x,z);
  planter(-10, -5, 3);
  planter(-17, 7.7, 2.3);
  planter(15, -17.8, 2);
  planter(23, -17.8, 2);
  planter(19, 22, 1.6);
  umbrella(-21, 8, 0xe5bd79);
  umbrella(-26, 8, 0x9ba985);
  umbrella(-22, 18.8, 0xe5a188);

  const fountain = new THREE.Group();
  fountain.position.set(0, 0.15, -3);
  oldTown.add(fountain);
  cylinder(3.1, 3.2, 0.38, 0xcbbf9f, 0, 0.2, 0, fountain, 32);
  cylinder(2.8, 2.8, 0.12, 0x8fbec0, 0, 0.42, 0, fountain, 32);
  cylinder(0.32, 0.6, 1.8, 0xe9ddc0, 0, 1.05, 0, fountain);
  cylinder(1.1, 0.55, 0.3, 0xe5d6b7, 0, 1.9, 0, fountain, 24);
  cylinder(0.95, 0.95, 0.05, 0x9acbcd, 0, 2.08, 0, fountain, 24);
  sphere(0.26, 0xd8cba9, 0, 2.3, 0, fountain);
  collider(0, -3, 5.8, 5.8, 0.6);
  const drops = [];
  for (let i = 0; i < 20; i++) drops.push(sphere(0.055, 0xe0f3e8, 0, 2.5, 0, fountain));

  for (let i = 0; i < 6; i++) {
    const x = 7 + i * 0.8;
    const stone = box(0.38, 0.25, 0.7, 0xc3b79a, x, 0.25, 13, 0.05);
    stone.rotation.y = 0.15;
    collider(x, 13, 0.38, 0.7, 0.3);
  }
  for (const x of [-4.7, 4.7]) {
    for (const z of [-11, 11, 17]) {
      cylinder(0.12, 0.17, 0.65, palette.dark, x, 0.45, z, oldTown, 8);
      collider(x, z, 0.3, 0.3, 0.7);
    }
  }

  const birds = [];
  for (let i = 0; i < 5; i++) {
    const bird = new THREE.Group();
    const wing = box(0.75, 0.04, 0.19, 0xfaf5e7, 0, 0, 0, 0.02, bird);
    sphere(0.13, 0xfaf5e7, 0, 0, 0.02, bird, [0.8,0.7,1.4]);
    scene.add(bird);
    birds.push({ bird, wing, phase: i * 1.25 });
  }
  function marker(color, number, pickup = false) {
    const group = new THREE.Group();
    const ring = mesh(new THREE.TorusGeometry(1.45, 0.06, 8, 64), color, 0, 0.2, 0, group);
    ring.rotation.x = Math.PI / 2;
    const disc = cylinder(1.4, 1.4, 0.025, color, 0, 0.17, 0, group, 48);
    disc.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, depthWrite: false });
    const beam = mesh(new THREE.CylinderGeometry(0.7, 1.4, 4, 32, 1, true), color, 0, 2.2, 0, group);
    beam.material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false });
    const flag = box(0.8, 0.8, 0.12, color, 0, 3.25, 0, 0.16, group);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), label(pickup ? '↑' : String(number), '#253b34', `#${new THREE.Color(color).getHexString()}`, 128, 128));
    face.position.set(0, 0, 0.067);
    flag.add(face);
    scene.add(group);
    return { group, ring, flag, beam, disc };
  }
  const depotMarker = marker(0xd5fa76, 0, true);
  depotMarker.group.position.set(DEPOT.x, 0, DEPOT.z);
  const stopMarkers = STOPS.map((stop, i) => {
    const item = marker(0xe8aa6a, i + 1);
    item.group.position.set(stop.x, 0, stop.z);
    return item;
  });

  const robot = new THREE.Group();
  robot.name='vehicle-roco';
  scene.add(robot);
  const body = new THREE.Group();
  robot.add(body);
  const wheels = [];
  for (const x of [-0.76, 0.76]) {
    for (const z of [-0.73, 0, 0.73]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0.39, z);
      const tire = cylinder(0.34, 0.34, 0.22, 0x293b39, 0, 0, 0, wheel, 20);
      tire.rotation.z = Math.PI / 2;
      const hub = cylinder(0.18, 0.18, 0.24, 0xc6cebd, 0, 0, 0, wheel, 16);
      hub.rotation.z = Math.PI / 2;
      box(0.25, 0.055, 0.05, 0x6d8073, Math.sign(x) * 0.13, 0, 0, 0.01, wheel);
      body.add(wheel);
      wheels.push(wheel);
    }
  }
  box(1.45, 0.32, 1.95, palette.dark, 0, 0.58, 0, 0.13, body);
  const shell = box(1.52, 1, 1.95, 0xd7e9ae, 0, 1.12, 0, 0.22, body);
  shell.material = shell.material.clone();
  box(1.58, 0.16, 2.01, 0xf4f3df, 0, 1.66, 0, 0.08, body);
  box(1.25, 0.72, 0.09, 0x243b38, 0, 1.21, 0.99, 0.15, body);
  const eyes = [];
  const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0xd5fa76 });
  for (const x of [-0.29, 0.29]) {
    const eye = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.25, 0.03, 2, 0.06), eyeMaterial);
    eye.position.set(x, 1.28, 1.045);
    body.add(eye);
    eyes.push(eye);
  }
  const smileCurve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.15,1.08,1.048), new THREE.Vector3(0,0.98,1.048), new THREE.Vector3(0.15,1.08,1.048));
  const smile = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 12, 0.018, 6, false), eyeMaterial);
  body.add(smile);
  const gasp = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.018, 6, 12), eyeMaterial);
  gasp.position.set(0, 1.06, 1.05);
  body.add(gasp);
  const sideLogo = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.4), label('roco', '#456447', '#d7e9ae', 256, 128));
  sideLogo.position.set(0.765, 1.18, 0);
  sideLogo.rotation.y = Math.PI / 2;
  body.add(sideLogo);
  cylinder(0.025, 0.035, 0.8, palette.dark, -0.54, 2.05, -0.65, body, 8);
  const antenna = sphere(0.12, 0xe99c6b, -0.54, 2.5, -0.65, body);
  const cargo = new THREE.Group();
  box(0.85, 0.55, 0.85, 0xcfa777, 0, 1.99, -0.15, 0.05, cargo);
  box(0.18, 0.56, 0.86, 0xf3dbab, 0, 1.99, -0.15, 0.015, cargo);
  body.add(cargo);
  cargo.visible = false;
  const cargoSigns = Object.entries({ coffee: 'COFFEE', pizza: 'PIZZA', ice: 'CHILLED' }).map(([type, text]) => {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.68,0.28), label(text, '#29443f', '#f4e3bb',256,96));
    sign.position.set(0,2.01,0.282);
    cargo.add(sign);
    return { type, sign };
  });
  const headlight = box(0.68, 0.09, 0.07, 0xffe6a3, 0, 0.63, 1.01, 0.025, body);
  headlight.material = new THREE.MeshBasicMaterial({ color: 0xffecc0 });
  const models=new Map([['roco',{group:robot,body,wheels:wheels.map((wheel)=>({wheel,radius:.34}))}]]);
  function modelFor(id) {
    if(!models.has(id)) {
      const model=createVehicleModel(id,{box,cylinder,sphere,mesh});
      scene.add(model.group);
      models.set(id,model);
    }
    return models.get(id);
  }
  function customize(model,state) {
    if(!model.trim) {
      const paint=[],hubs=[],driver=[];
      model.body.traverse((object)=>{
        if(!object.isMesh)return;
        const color=object.material.color?.getHex();
        if(color===vehicleFor(state.vehicle).color)paint.push(object);
        if(object.userData.driverRole)driver.push(object);
      });
      for(const {wheel} of model.wheels)wheel.traverse((object)=>{
        if(object.isMesh&&[0xb7c5c8,0xc6cebd].includes(object.material.color?.getHex()))hubs.push(object);
      });
      for(const object of [...paint,...hubs,...driver]) {
        object.material=object.material.clone();
        object.userData.factoryColor=object.material.color.getHex();
      }
      const glow=new THREE.Mesh(new THREE.RingGeometry(.5,1.3,32),new THREE.MeshBasicMaterial({color:0x83dfed,transparent:true,opacity:.35,depthWrite:false,side:THREE.DoubleSide}));
      glow.rotation.x=-Math.PI/2;glow.position.y=.02;
      glow.scale.set(1,state.vehicle==='truck'?1.7:1.2,1);
      model.group.add(glow);
      const stripes=new THREE.Group(),checker=new THREE.Group();
      model.body.add(stripes,checker);
      const bike=['bike','moto'].includes(state.vehicle),truck=state.vehicle==='truck',roco=state.vehicle==='roco';
      const roof=roco?1.76:bike?1:truck?1.97:state.vehicle==='offroad'?2.18:1.93;
      for(const x of [-.28,.28])box(bike?.045:.13,.018,bike?.4:roco?.4:truck?.85:1.3,0xf1efd8,bike?x*.3:x,roof,truck?1.34:roco?.6:0,0,stripes);
      for(const side of [-1,1])for(let i=0;i<8;i++) {
        box(.018,bike?.06:.12,.15,i%2?0xe9ebd7:0x293746,
          side*(bike?.25:roco?.78:.89),roco?1.05:bike?.85:1,truck?1.3+(.075*(i-4)):.15*(i-4),0,checker);
      }
      model.trim={paint,hubs,driver,glow,stripes,checker,key:''};
    }
    const look=state.cosmetics??{paint:'stock',lights:false,wheels:false};
    const key=`${look.paint}:${look.lights}:${look.wheels}:${look.avatar}:${look.livery}:${state.equipment}`;
    if(model.trim.key===key)return;
    model.trim.key=key;
    const color=COSMETICS.find((item)=>item.id===look.paint)?.color;
    for(const object of model.trim.paint)object.material.color.setHex(color??(state.vehicle==='roco'
      ?state.equipment==='sport'?0xeac09b:state.equipment==='battery'?0xb3cfda:state.equipment==='suspension'?0xc5b6d7:0xd7e9ae
      :object.userData.factoryColor));
    for(const object of model.trim.hubs)object.material.color.setHex(look.wheels?0xf6cb72:object.userData.factoryColor);
    model.trim.glow.visible=look.lights;
    model.trim.stripes.visible=look.livery==='stripes';
    model.trim.checker.visible=look.livery==='checker';
    const avatar=AVATARS.find((item)=>item.id===look.avatar)??AVATARS[0];
    for(const object of model.trim.driver)object.material.color.setHex(avatar.id==='classic'?object.userData.factoryColor:avatar[object.userData.driverRole]);
  }
  let previewRenderer,previewScene,previewCamera,previewModel;
  function preview(state,canvas) {
    if(!previewRenderer) {
      previewRenderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
      previewRenderer.setSize(720,440,false);
      previewRenderer.outputColorSpace=THREE.SRGBColorSpace;
      previewRenderer.toneMapping=THREE.ACESFilmicToneMapping;
      previewScene=new THREE.Scene();previewScene.background=new THREE.Color(0x19212c);
      previewScene.add(new THREE.HemisphereLight(0xddeeff,0x65766e,3));
      const light=new THREE.DirectionalLight(0xffe7c1,3);light.position.set(4,7,5);previewScene.add(light);
      previewCamera=new THREE.PerspectiveCamera(34,720/440,.1,40);
      previewCamera.position.set(5,3.4,6);previewCamera.lookAt(0,1,0);
    }
    const model=modelFor(state.vehicle);customize(model,state);
    previewModel?.removeFromParent();previewModel=model.group.clone();
    previewModel.position.set(0,0,0);previewModel.rotation.set(0,0,0);previewModel.visible=true;
    previewScene.add(previewModel);previewRenderer.render(previewScene,previewCamera);
  }
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.1, 32), new THREE.MeshBasicMaterial({ color: 0x42594e, transparent: true, opacity: 0.14, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.16;
  scene.add(shadow);
  const particles = [];
  for (let i = 0; i < 34; i++) {
    const particle = box(0.1, 0.1, 0.1, [0xd5fa76,0xe9ab79,0xf6eedb][i % 3], 0, -10, 0, 0,scene);
    particle.visible = false;
    particles.push({ object: particle, life: 0, velocity: new THREE.Vector3() });
  }
  // Bake static props by material; keep buildings separate for camera cutaways.
  function batchStatic(parent, directOnly = false) {
    parent.updateWorldMatrix(true, true);
    const inverse = parent.matrixWorld.clone().invert();
    const batches = new Map();
    const objects = directOnly ? [...parent.children] : [];
    if (!directOnly) parent.traverse((object) => { if (object.isMesh) objects.push(object); });
    for (const object of objects) {
      if (!object.isMesh || particles.some((p) => p.object === object) || object === shadow) continue;
      const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
      geometry.applyMatrix4(inverse.clone().multiply(object.matrixWorld));
      if (!batches.has(object.material)) batches.set(object.material, []);
      batches.get(object.material).push(geometry);
      object.removeFromParent();
    }
    for (const [mat, geometries] of batches) {
      const merged = new THREE.Mesh(mergeGeometries(geometries), mat);
      merged.castShadow = true;
      merged.receiveShadow = true;
      parent.add(merged);
      geometries.forEach((geometry) => geometry.dispose());
    }
  }
  buildings.forEach(({ group }) => batchStatic(group));
  batchStatic(scene, true);
  batchStatic(oldTown,true);
  buildings.forEach((building) => {
    building.walls = building.group.children.filter((object) => object.isMesh && object.material.color?.getHex() === building.color);
    building.walls.forEach((wall) => { wall.material = wall.material.clone(); });
  });

  const coreObstacles=obstacles.slice();
  const highway=createHighway(scene,material,label);
  const levelGroups = LEVELS.map(() => {
    const group = new THREE.Group();
    scene.add(group);
    return group;
  });
  const hazardGroups=levelGroups.map((parent)=>{const group=new THREE.Group();parent.add(group);return group;});
  LEVELS.forEach((level, index) => {
    const parent = levelGroups[index];
    if(level.layout) {
      for(const road of level.layout.roads) {
        box(road.w,0.035,road.d,level.layout.roadColor,road.x,0.13,road.z,0,parent);
        const horizontal=road.w>road.d, length=horizontal?road.w:road.d;
        for(let mark=-length/2+3;mark<length/2;mark+=6) box(horizontal?2.8:0.14,0.02,horizontal?0.14:2.8,0xece7cc,road.x+(horizontal?mark:0),0.16,road.z+(horizontal?0:mark),0,parent);
      }
      for(const plaza of level.layout.plazas) {
        const disc=cylinder(plaza.radius,plaza.radius,0.06,plaza.color,plaza.x,0.17,plaza.z,parent,48);
        disc.castShadow=false;
      }
      for(const spec of level.layout.blocks) {
        const group=building(spec.x,spec.z,spec.w,spec.d,spec.height,spec.color,spec.name,0x6f8b80,0,parent,false);
        if(spec.style==='victorian') {
          const roof=mesh(new THREE.ConeGeometry(spec.w*0.65,3,4),0x6f8e93,0,spec.height+1.6,0,group);
          roof.rotation.y=Math.PI/4;roof.scale.z=spec.d/spec.w;
          box(2.4,spec.height-1,1.3,0xece1c4,0,spec.height/2,spec.d/2+0.4,0.08,group);
          for(let y=3;y<spec.height;y+=2) windowAt(group,0,y,spec.d/2+1.1,0x819889);
        }
        if(spec.style==='deco') {
          for(let j=0;j<3;j++) box(spec.w+0.4,0.16,0.3,[0xe6a8bb,0xb6d9cd,0xe7d2ab][j],0,spec.height-0.8+j*0.3,spec.d/2+0.2,0.03,group);
          box(3,1.7,spec.d*0.8,spec.color,0,spec.height+0.9,0,0.15,group);
        }
        if(spec.style==='madrid') {
          for(let x=-spec.w/2+1.5;x<spec.w/2-1;x+=2.5) for(let y=4;y<spec.height-1;y+=3) {
            box(1.7,0.13,0.8,0xe7dbc1,x,y-1,spec.d/2+0.4,0.03,group);
            box(1.7,0.55,0.06,0x5c7067,x,y-0.7,spec.d/2+0.8,0.01,group);
          }
        }
        if(spec.style==='espana') {
          box(spec.w*0.72,5,spec.d*0.8,0xdcc6a0,0,spec.height+2.5,0,0.1,group);
          box(spec.w*0.48,3,spec.d*0.65,0xe9d5b2,0,spec.height+6.5,0,0.08,group);
          for(let x=-7;x<=7;x+=1.4) box(0.28,spec.height-4,0.15,0xf1dfbd,x,spec.height/2+1,spec.d/2+0.2,0.02,group);
        }
        if(spec.style==='carrion') {
          cylinder(3.1,3.1,spec.height,0xd8c6a9,3,spec.height/2,4.2,group,32);
          for(let y=4;y<spec.height;y+=2.1) cylinder(3.2,3.2,0.17,0xf0dfc0,3,y,4.2,group,32);
          const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.4,6),label('ROCO','#ffe8a3','#596e68',128,512));
          sign.position.set(3,spec.height-1.6,7.35);group.add(sign);
        }
        if(spec.style==='metropolis') {
          cylinder(3.4,3.7,spec.height,0xe9dfc5,-2,spec.height/2,3.5,group,32);
          mesh(new THREE.SphereGeometry(3.6,24,16,0,Math.PI*2,0,Math.PI/2),0x455b59,-2,spec.height+1,3.5,group);
          cylinder(0.2,0.35,2.1,0xc3a866,-2,spec.height+5,3.5,group,12);
          const wing=box(2.5,0.18,0.5,0xc3a866,-2,spec.height+5.7,3.5,0.06,group);wing.rotation.z=0.15;
          for(let j=0;j<8;j++) {
            const a=j*Math.PI/4;
            cylinder(0.18,0.18,3.2,0xf4ead4,-2+Math.cos(a)*3.5,spec.height-2,3.5+Math.sin(a)*3.5,group,8);
          }
        }
        if(spec.style==='cinema') {
          box(spec.w+1,0.4,3,0x738a7b,0,3,spec.d/2+1,0.08,group);
          const sign=new THREE.Mesh(new THREE.PlaneGeometry(11,1.5),label('CINES CALLAO','#f4e3b4','#687c70'));
          sign.position.set(0,5,spec.d/2+0.18);group.add(sign);
        }
        batchStatic(group);
        const info=buildings.at(-1);
        info.walls=group.children.filter((object)=>object.isMesh&&object.material.color?.getHex()===spec.color);
        info.walls.forEach((wall)=>{wall.material=wall.material.clone();});
      }
      for(const [x,z,text] of level.layout.signs) {
        const sign=new THREE.Mesh(new THREE.PlaneGeometry(7,0.9),label(text,'#f8e9c9','#476a70'));
        sign.position.set(x,3.6,z);parent.add(sign);
        cylinder(0.06,0.08,3.6,0x536e66,x-3,1.9,z,parent,8);
      }
      for(const exit of level.layout.exits??[]) {
        box(14,0.04,9,0xa5afa4,exit.x,0.17,exit.z,0,parent);
        for(const side of [-1,1]) box(14,0.025,0.16,0xf5edd4,exit.x,0.2,exit.z+side*4.4,0,parent);
        const sign=new THREE.Mesh(new THREE.PlaneGeometry(10,1.3),label(`EXIT ${exit.name}`,'#f3f5dc','#376858'));
        sign.position.set(exit.x,4.6,exit.z-4.8);parent.add(sign);
        for(const side of [-1,1]) cylinder(0.09,0.11,4.6,0x657a71,exit.x+side*5,2.4,exit.z-4.8,parent,8);
      }
      const depot=depotFor(index);
      box(2.8,1.15,1.6,0xd6b18c,depot.x,0.73,depot.z-1.7,0.12,parent);
      box(3.8,0.15,2.5,0x8eaa78,depot.x,2.6,depot.z-1.7,0.07,parent);
      for(const side of [-1,1]) cylinder(0.05,0.06,2.5,0x6b8568,depot.x+side*1.5,1.4,depot.z-1.7,parent,8);
      const cafeSign=new THREE.Mesh(new THREE.PlaneGeometry(2.4,0.6),label('miga · pickup','#29443f','#e9edc9'));
      cafeSign.position.set(depot.x,2.6,depot.z-0.4);parent.add(cafeSign);
    }
    level.hazards.forEach((hazard) => {
      const parent=hazardGroups[index];
      if (hazard.kind === 'cone') {
        box(0.8,0.08,0.8,0x59645b,hazard.x,0.2,hazard.z,0.06,parent);
        cylinder(0.07,0.29,0.63,0xe89c57,hazard.x,0.53,hazard.z,parent,8);
        cylinder(0.15,0.2,0.13,0xffefd5,hazard.x,0.5,hazard.z,parent,8);
      } else if(hazard.kind==='barrier') {
        const horizontal = hazard.w > hazard.d;
        const plank = box(hazard.w,0.55,hazard.d,0xf2dbae,hazard.x,0.95,hazard.z,0.04,parent);
        for(let i=-1;i<=1;i++) {
          const stripe = box(horizontal?0.35:hazard.w+0.03,0.55,horizontal?hazard.d+0.03:0.35,0xd99060,
            hazard.x+(horizontal?i*hazard.w*0.25:0),0.95,hazard.z+(horizontal?0:i*hazard.d*0.25),0.01,parent);
          stripe.rotation.z = horizontal ? -0.25 : 0;
        }
        for(const side of [-1,1]) box(0.12,1.15,0.12,palette.dark,hazard.x+(horizontal?side*hazard.w*0.4:0),0.7,hazard.z+(horizontal?0:side*hazard.d*0.4),0.025,parent);
        plank.receiveShadow = true;
      }
    });
    level.puddles.forEach((puddle) => {
      const parent=hazardGroups[index];
      const water = mesh(new THREE.CircleGeometry(puddle.radius,32),0x79aebb,puddle.x,0.17,puddle.z,parent);
      water.rotation.x = -Math.PI/2;
      water.material = new THREE.MeshStandardMaterial({color:0x8db8c0,roughness:0.2,transparent:true,opacity:0.75});
      water.castShadow = false;
      for(let i=0;i<3;i++) {
        const ripple = mesh(new THREE.TorusGeometry(puddle.radius*(0.35+i*0.2),0.018,4,32),0xc7e0d9,puddle.x,0.185,puddle.z,parent);
        ripple.rotation.x = -Math.PI/2;
      }
    });
    if(level.theme === 'madrid' && !level.layout) {
      for(const x of [-4.7,4.7]) {
        box(1.1,5.5,1.3,0xe1cfad,x,2.9,-21,0.1,parent);
        box(1.5,0.3,1.65,0xf1dfbc,x,5.6,-21,0.04,parent);
      }
      box(10.6,1.5,1.4,0xe1cfad,0,6.1,-21,0.1,parent);
      box(11.2,0.3,1.9,0xf6e6c6,0,6.95,-21,0.04,parent);
      const clock = cylinder(0.58,0.58,0.12,0xfff0cf,0,6.2,-20.22,parent,32);
      clock.rotation.x=Math.PI/2;
      box(0.055,0.38,0.04,palette.dark,0,6.3,-20.13,0.01,parent);
      box(0.28,0.05,0.04,palette.dark,0.12,6.12,-20.13,0.01,parent);
      for(let i=0;i<8;i++) {
        const flag = box(0.6,0.4,0.03,i%2?0xe5b552:0xc37764,-3.4+i,4.5,-20.15,0,parent);
        flag.rotation.z=(i%2?1:-1)*0.1;
      }
      const plazaSign = new THREE.Mesh(new THREE.PlaneGeometry(3,0.7),label('PLAZA DEL SOL','#f8e6c9','#476a78'));
      plazaSign.position.set(-4.7,3.8,-20.29);
      parent.add(plazaSign);
    }
    if(level.theme === 'sf') {
      const bridgeZ=-level.limit-9;
      box(74,0.6,2.4,0xb9694f,0,1,bridgeZ,0.06,parent);
      for(const x of [-22,22]) {
        for(const side of [-1,1]) box(0.9,18,0.9,0xb9694f,x+side*1.1,9,bridgeZ,0.05,parent);
        for(const y of [5,11,17]) box(3.2,0.6,0.9,0xb9694f,x,y,bridgeZ,0.04,parent);
      }
      const cable = new THREE.CatmullRomCurve3([-37,-22,0,22,37].map((x,i)=>new THREE.Vector3(x,[9,17,5,17,9][i],bridgeZ)));
      mesh(new THREE.TubeGeometry(cable,64,0.07,5,false),0xa85945,0,0,0,parent);
      for(let x=-35;x<=35;x+=3.5) {
        const point=cable.getPoints(300).reduce((a,b)=>Math.abs(a.x-x)<Math.abs(b.x-x)?a:b);
        box(0.055,point.y-1,0.055,0xa85945,x,(point.y+1)/2,bridgeZ,0,parent);
      }
      buildings.filter(()=>!level.layout).forEach((building,i)=>{
        const roof = mesh(new THREE.ConeGeometry(building.w*0.59,2.2,4),[0x87a9ac,0xe0ba88,0xc79991][i%3],building.x,building.height+1.25,building.z,parent);
        roof.rotation.y=Math.PI/4;
        roof.scale.z=building.d/building.w;
      });
    }
    if(level.destinations&&!level.layout) {
      for(const x of [-34,34]) box(6,0.025,level.limit*2,0xcac0a6,x,0.12,0,0,parent);
      for(const z of [-34,34]) box(level.limit*2,0.025,6,0xcac0a6,0,0.12,z,0,parent);
      level.destinations.forEach(([x,z,name],i)=>{
        const colors=level.theme==='miami'?[0xa8d0c3,0xe4b2c5,0xd4c3e6]:level.theme==='rio'?[0xd9b668,0x93bdac,0xe69d87]:[0xe5bd94,0x9cbdb7,0xd8a3a4];
        box(8,7.5,6,colors[i],x,3.9,z-5.3,0.18,parent);
        box(8.5,0.25,6.5,0xf5e4c4,x,7.7,z-5.3,0.05,parent);
        for(const dx of [-2.4,0,2.4]) {
          windowAt(parent,x+dx,5.7,z-2.2,level.theme==='miami'?0xc1abc8:0x789888);
          if(dx!==0) windowAt(parent,x+dx,2.7,z-2.2,0x789888);
        }
        box(1.35,2.8,0.18,palette.dark,x,1.55,z-2.2,0.05,parent);
        const sign=new THREE.Mesh(new THREE.PlaneGeometry(6.6,0.65),label(name));
        sign.position.set(x,4.2,z-2.15);
        parent.add(sign);
        if(level.theme==='miami') {
          for(let j=0;j<3;j++) box(8.6,0.16,0.3,[0xe6a8bb,0xb6d9cd,0xe7d2ab][j],x,6.7+j*0.35,z-2.1,0.04,parent);
          box(2.5,1.4,6,colors[i],x,8.2,z-5.3,0.12,parent);
        }
      });
      for(const [x,z] of [[-34,2],[-18,-35],[18,-35],[-20,35],[14,36]]) {
        cylinder(0.18,0.28,3.5,0x9a8463,x,1.8,z,parent,8);
        sphere(1.9,0x91aa77,x,4.6,z,parent,[1,1.15,1]);
        box(4.5,0.22,4.5,0xb9bf98,x,0.22,z,0.6,parent);
      }
    }
    if(level.theme==='bangkok') {
      box(5.5,0.035,39,0x79a9a7,25,0.14,2.5,0.1,parent);
      box(8,0.08,4.5,0xbc9970,25,0.22,14,0.04,parent);
      box(10,1,10,0xc5ac78,-31,0.65,22,0.15,parent);
      box(7.5,5.5,7.5,0xf1dca5,-31,3.8,22,0.07,parent);
      for(let j=0;j<3;j++) {
        const roof=mesh(new THREE.ConeGeometry(7-j*1.3,2.6,4),j%2?0xc7a15a:0xb76f5b,-31,7+j*1.6,22,parent);
        roof.rotation.y=Math.PI/4;
      }
      cylinder(0,0.45,3,0xd8b668,-31,12,22,parent,8);
      for(let j=0;j<5;j++) {
        const x=-20+j*4;
        box(2.5,1.2,1.3,0xb08d63,x,0.8,23,0.06,parent);
        const canopy=mesh(new THREE.ConeGeometry(2.1,0.7,4),[0xd29b79,0x88aa99,0xd3be7c][j%3],x,2.8,23,parent);
        canopy.rotation.y=Math.PI/4;
        cylinder(0.2,0.2,0.38,0xe2b66f,x-0.6,1.55,23,parent,10);
        cylinder(0.2,0.2,0.38,0x9daa6b,x+0.5,1.55,23,parent,10);
      }
      for(let j=0;j<9;j++) {
        const lantern=sphere(0.3,0xe3b074,-20+j*4,5+Math.sin(j*0.6)*0.4,23,parent,[0.8,1.2,0.8]);
        lantern.castShadow=false;
      }
    }
    if(['rio','miami'].includes(level.theme)) {
      const shore=level.limit-5;
      box(10,0.08,level.limit*2+2,0xf3dba7,shore,0.15,0,0.15,parent);
      box(1.7,0.045,level.limit*2,0xede6cb,shore-6,0.17,0,0,parent);
      for(let z=-level.limit+5;z<level.limit;z+=8) {
        const x=shore-2;
        cylinder(0.13,0.25,4.8,0xb29568,x,2.6,z,parent,8);
        for(let leaf=0;leaf<7;leaf++) {
          const angle=leaf*Math.PI*2/7;
          const frond=box(0.5,0.12,3,leaf%2?0x7d9e67:0x699377,x+Math.sin(angle)*1.1,5.1,z+Math.cos(angle)*1.1,0.1,parent);
          frond.rotation.y=angle;
          frond.rotation.x=0.25;
        }
        cylinder(0.03,0.05,1.9,0xb39c77,shore+1.6,1.1,z+2,parent,8);
        mesh(new THREE.ConeGeometry(1.4,0.55,8),z%3?0xe7b19c:0x9dc4bd,shore+1.6,2.2,z+2,parent);
        box(0.7,0.12,1.9,0xf3efdf,shore+0.5,0.34,z+2,0.05,parent);
        box(0.7,0.12,1.9,0xf3efdf,shore+2.5,0.34,z+2,0.05,parent);
        const wave=box(0.15,0.03,5,0xf4f4dd,level.limit+1.2,0.22,z,0.04,parent);
        wave.rotation.y=0.05;
      }
      if(level.theme==='rio') {
        mesh(new THREE.ConeGeometry(15,24,7),0x8caa91,-level.limit-9,9,-25,parent);
        box(0.8,5.5,0.85,0xe7e2cc,-level.limit-9,23,-25,0.12,parent);
        box(5.5,0.65,0.8,0xe7e2cc,-level.limit-9,24.5,-25,0.12,parent);
        sphere(0.55,0xe7e2cc,-level.limit-9,26.3,-25,parent);
        for(let z=-40;z<=40;z+=3) {
          box(0.9,0.03,1.8,z%2?0xeee7d0:0x65756a,shore-6,0.2,z,0,parent);
        }
      }
    }
    batchStatic(hazardGroups[index]);
    batchStatic(parent,true);
  });

  const shortcuts = new THREE.Group();
  scene.add(shortcuts);
  RAMPS.forEach((ramp) => {
    const parent = new THREE.Group();
    parent.position.set(ramp.x,0.15,ramp.z);
    parent.rotation.y=(ramp.axis==='x'?Math.PI/2:0)+(ramp.direction===-1?Math.PI:0);
    shortcuts.add(parent);
    const w=ramp.width/2,l=ramp.length/2,h=ramp.height;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute([-w,0,-l,w,0,-l,-w,0,l,w,0,l,-w,h,l,w,h,l],3));
    geometry.setIndex([0,2,1,1,2,3,0,1,4,1,5,4,2,4,3,3,4,5,0,4,2,1,3,5]);
    geometry.computeVertexNormals();
    mesh(geometry,0xb68d66,0,0,0,parent);
    const surface=box(ramp.width,0.05,Math.hypot(ramp.length,ramp.height),0x8eaa78,0,h/2+0.02,0,0.015,parent);
    surface.rotation.x=-Math.atan2(h,ramp.length);
    for(const x of [-w+0.15,w-0.15]) {
      const strip=box(0.12,0.055,Math.hypot(ramp.length,ramp.height),0xe5eeaf,x,h/2+0.06,0,0,parent);
      strip.rotation.x=surface.rotation.x;
    }
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.4,0.48),label('SHORTCUT ↗','#29443f','#d5fa76',256,96));
    sign.rotation.x=-Math.PI/2+Math.atan2(ramp.height,ramp.length);
    sign.position.set(0,h/2+0.1,0);
    parent.add(sign);
  });
  batchStatic(shortcuts);
  const padVisuals=BOOST_PADS.map((pad)=>{
    const group=new THREE.Group();
    group.position.set(pad.x,0.16,pad.z);
    scene.add(group);
    const disc=cylinder(pad.radius,pad.radius,0.045,0x94b888,0,0,0,group,32);
    disc.material=disc.material.clone();
    const rim=mesh(new THREE.TorusGeometry(pad.radius,0.05,6,40),0xd5fa76,0,0.05,0,group);
    rim.rotation.x=Math.PI/2;
    for(let i=0;i<3;i++) for(const side of [-1,1]) {
      const arrow=box(0.55,0.04,0.13,0xe6ffac,side*0.19,0.05,-0.65+i*0.55,0.01,group);
      arrow.rotation.y=side*Math.PI/4;
    }
    return {group,disc,rim,id:pad.id,unlock:pad.unlock??0};
  });
  function person(color, kind='person') {
    const group=new THREE.Group();
    const limbs=[];
    let tail=null;
    if(kind==='person') {
      box(0.57,0.65,0.38,color,0,1.05,0,0.15,group);
      sphere(0.26,0xd9b48c,0,1.65,0,group);
      sphere(0.27,0x62584a,0,1.77,-0.03,group,[1,0.5,1]);
      for(const side of [-1,1]) {
        const leg=new THREE.Group();leg.position.set(side*0.16,0.78,0);group.add(leg);
        box(0.2,0.65,0.22,0x556b65,0,-0.3,0,0.06,leg);
        box(0.22,0.13,0.35,0x394b45,0,-0.61,0.05,0.04,leg);
        limbs.push(leg);
      }
      const arm=new THREE.Group();arm.position.set(0.4,1.3,0);group.add(arm);
      box(0.15,0.54,0.17,color,0,-0.2,0,0.06,arm);
      sphere(0.09,0xd9b48c,0,-0.47,0,arm);
      group.userData.arm=arm;
      box(0.15,0.5,0.17,color,-0.4,1.08,0,0.06,group);
    } else if(kind==='dog') {
      box(0.48,0.4,0.9,color,0,0.55,0,0.13,group);
      box(0.4,0.38,0.4,color,0,0.76,0.48,0.12,group);
      box(0.24,0.16,0.27,0xebe0c6,0,0.68,0.7,0.07,group);
      sphere(0.065,0x394b45,0,0.73,0.85,group);
      for(const side of [-1,1]) box(0.14,0.27,0.19,0x80644d,side*0.23,0.76,0.42,0.05,group);
      for(const x of [-0.17,0.17]) for(const z of [-0.3,0.3]) {
        const leg=box(0.12,0.35,0.13,color,x,0.26,z,0.03,group);limbs.push(leg);
      }
      tail=box(0.1,0.45,0.1,color,0,0.8,-0.48,0.04,group);
      tail.rotation.x=-0.7;
    } else {
      box(1.1,0.75,1.4,color,0,0.8,0,0.2,group);
      box(0.7,0.35,0.05,palette.dark,0,0.9,0.72,0.08,group);
      for(const x of [-0.2,0.2]) box(0.07,0.12,0.04,0xf3ebbb,x,0.95,0.76,0.025,group);
      for(const x of [-0.55,0.55]) for(const z of [-0.4,0.4]) {
        const wheel=cylinder(0.25,0.25,0.17,palette.dark,x,0.31,z,group,12);
        wheel.rotation.z=Math.PI/2;
      }
    }
    return {group,limbs,tail};
  }
  const busiest=LEVELS.reduce((a,b)=>a.traffic>b.traffic?a:b);
  const neighbors=actorsAt(LEVELS.indexOf(busiest),0).map((actor)=>{
    const model=person(actor.color,actor.kind);
    scene.add(model.group);
    return model;
  });
  const customers=STOPS.map((stop,i)=>{
    const model=person([0x83a6b0,0xc492a1,0xcfac70][i]);
    model.group.position.set(stop.x+1.5,0.15,stop.z-0.6);
    scene.add(model.group);
    return model;
  });
  const waitingPassenger=person(0xcea1b6);
  scene.add(waitingPassenger.group);
  const dust=Array.from({length:18},()=>{
    const object=sphere(0.12,0xd9ccb0,0,-10,0,scene);
    object.material=new THREE.MeshBasicMaterial({color:0xd9ccb0,transparent:true,opacity:0.4,depthWrite:false});
    object.visible=false;object.castShadow=false;
    return {object,life:0,maxLife:0.5};
  });
  let dustClock=0;
  let selectedLevel=-1;
  let selectedMode='';
  function configure(levelIndex,mode='route') {
    if(levelIndex===selectedLevel&&mode===selectedMode) return;
    selectedLevel=levelIndex;
    selectedMode=mode;
    const level=LEVELS[levelIndex];
    const express=isHighway({level:levelIndex,mode});
    foundation.visible=!express;
    oldTown.visible=!level.layout&&!express;
    avenue.visible=!level.layout&&!express;
    crossStreets.forEach((street)=>{street.visible=!level.layout&&!express;});
    islandGround.material.color.setHex(level.layout?.groundColor??0xe3dbc5);
    obstacles.splice(0,obstacles.length,...(level.layout||express?[]:coreObstacles));
    islandBase.scale.set((level.limit+3)/34,1,(level.limit+3)/34);
    islandGround.scale.set((level.limit+2)/33,1,(level.limit+2)/33);
    avenue.scale.z=(level.limit*2+2)/65;
    crossStreets.forEach((street)=>{street.scale.x=(level.limit*2+2)/65;});
    levelGroups.forEach((group,i)=>{group.visible=i===levelIndex&&!express;});
    hazardGroups.forEach((group)=>{group.visible=!express;});
    scene.background.setHex(level.sky);
    scene.fog.color.setHex(level.sky);
    scene.fog.near=express?110:Math.max(85,level.limit*2+10);
    scene.fog.far=express?330:Math.max(180,level.limit*4+50);
    camera.far=express?550:240;
    sun.target.position.set(0,0,0);
    sun.color.setHex(level.sun);
    const night=['tokyo','iceland'].includes(level.theme);
    ambient.intensity=night?1.7:2.8;
    ambient.color.setHex(night?0xa9c8ee:0xfff9e9);
    sun.intensity=night?1.8:4;
    renderer.toneMappingExposure=night?1.05:1.15;
    sun.position.set(levelIndex>=2?28:-25,levelIndex>=2?34:45,28);
    const colors=level.theme==='madrid'?[0xd9a078,0xe1bb85,0xd9b09b,0xead6b6]:level.theme==='sf'?[0x9dbfc0,0xe9b7aa,0xe5d199,0xc2b1cb]:level.theme==='miami'?[0xa8d0c3,0xe4b2c5,0xd4c3e6]:level.theme==='bangkok'?[0xd6b889,0xb5c6a9,0xd4a48c]:level.theme==='rio'?[0xe5b67b,0x9cbfaa,0xdeac96]:null;
    buildings.forEach((building,i)=>building.walls.forEach((wall)=>wall.material.color.setHex(colors?colors[i%colors.length]:building.color)));
    dust.forEach((p)=>{p.life=0;p.object.visible=false;});
  }
  configure(0);
  const occlusionRay = new THREE.Ray();
  const intersection = new THREE.Vector3();
  function updateOcclusion(focus, position, dt) {
    const direction = position.clone().sub(focus);
    const distance = direction.length();
    occlusionRay.set(focus, direction.normalize());
    for (const building of buildings) {
      const hit = occlusionRay.intersectBox(building.bounds, intersection);
      const target = hit && intersection.distanceTo(focus) < distance ? 0.16 : 1;
      building.opacity += (target - building.opacity) * (1 - Math.exp(-12 * dt));
      if (target === 1 && building.opacity > 0.995) building.opacity = 1;
      if (building.opacity === 1 && !building.meshes) continue;
      if (!building.meshes) {
        building.meshes = [];
        building.group.traverse((object) => {
          if (!object.isMesh) return;
          object.material = object.material.clone();
          object.material.transparent = true;
          building.meshes.push(object);
        });
      }
      for (const object of building.meshes) {
        object.material.opacity = building.opacity;
        object.material.depthWrite = building.opacity > 0.95;
        object.castShadow = building.opacity > 0.95;
      }
    }
  }
  function celebrate(x, z, y=0) {
    particles.forEach((p, i) => {
      p.life = 1 + (i % 8) * 0.1;
      p.object.position.set(x, y+1.8, z);
      p.object.visible = true;
      const angle = i * 2.4;
      p.velocity.set(Math.cos(angle) * (2 + i % 3), 3 + i % 5, Math.sin(angle) * (2 + i % 3));
    });
  }
  function animate(time, dt, state, activeTarget) {
    configure(state.level,state.mode);
    highway.update(state);
    shortcuts.visible=!isHighway(state);
    if(isHighway(state)) {
      sun.position.set(state.x-30,55,state.z+30);
      sun.target.position.set(state.x,0,state.z-70);
    }
    const model=modelFor(state.vehicle),vehicle=vehicleFor(state.vehicle);
    customize(model,state);
    for(const [id,item] of models)item.group.visible=id===state.vehicle;
    model.group.position.set(state.x, state.y + 0.15, state.z);
    model.group.rotation.y = state.heading;
    const speed = Math.hypot(state.vx, state.vz);
    const feel=advancedCourse(state.course)?DRIVING_FEEL[state.vehicle]:null;
    const lean=feel?.lean??(['bike','moto'].includes(state.vehicle) ? .28 : state.vehicle==='roco' ? .2 : .13);
    model.body.rotation.z = -state.turn * Math.min(speed/35,lean) + Math.sin(time * 15) * Math.min(speed / 300, 0.028);
    const floor=isHighway(state)?highwayHeight(state.z,state.level,state.course):0;
    model.body.rotation.x = Math.max(-(feel?.pitch??.09),Math.min(feel?.pitch??.09,-state.acceleration*0.006))
      +(feel&&state.braking?.025:0)+(state.y-floor>0.1?-0.06:0);
    model.body.position.y = -state.suspension + Math.sin(time * 16) * Math.min(speed / 140, 0.05);
    model.wheels.forEach(({wheel,radius}) => { wheel.rotation.x += speed * dt / radius; });
    model.animate?.(state,time);
    const blink = Math.sin(time * 1.15) > 0.996;
    eyes.forEach((eye,i) => {
      eye.scale.y = blink ? 0.12 : state.surprised>0 ? 1.5 : state.happy>0 ? 0.5 : 1;
      eye.scale.x = state.surprised>0 ? 1.3 : 1;
      eye.position.x = (i===0?-0.29:0.29)+state.turn*0.1;
    });
    gasp.visible=state.surprised>0;
    smile.visible=!gasp.visible;
    smile.scale.y=state.happy>0?1.12:1;
    antenna.position.x = -0.54 + Math.sin(time * 7) * speed * 0.009-state.turn*0.1;
    cargo.visible = state.stage === 'delivery';
    cargo.rotation.z=state.turn*0.07;
    const parcel=orderFor(state);
    cargoSigns.forEach(({type,sign})=>{sign.visible=type===parcel.type;});
    shadow.position.set(state.x, floor+0.16, state.z);
    shadow.scale.setScalar(vehicle.radius/.72*(1 + (state.y-floor) * 0.14));
    shadow.material.opacity = Math.max(0.04, 0.14 - (state.y-floor) * 0.04);
    [depotMarker, ...stopMarkers].forEach((item, index) => {
      if(isHighway(state)) {
        item.group.position.set(activeTarget.x,highwayHeight(activeTarget.z,state.level,state.course),activeTarget.z);
      } else if(index===0) {
        const depot=depotFor(state.level);
        item.group.position.set(depot.x,0,depot.z);
      } else {
        const stop=stopForIndex(state.level,index-1);
        item.group.position.set(stop.x,0,stop.z);
      }
      const active = isHighway(state)?index===1:index === 0 ? state.stage === 'pickup' : state.stage === 'delivery' && index - 1 === parcel.stopIndex;
      const done = state.mode!=='arcade'&&index > 0 && LEVELS[state.level].orders.slice(0,state.delivered).some((order)=>order.stop===index-1);
      item.group.visible = (isHighway(state)?index===1:!done) && state.phase !== 'finished';
      item.beam.visible = active;
      item.disc.visible = active;
      item.flag.visible = active;
      item.ring.material.transparent = true;
      item.ring.material.opacity = active ? 0.85 : 0.22;
      item.flag.position.y = 3.25 + Math.sin(time * 2.5) * 0.18;
      item.flag.rotation.y = Math.atan2(camera.position.x - item.group.position.x, camera.position.z - item.group.position.z);
      item.ring.scale.setScalar(active ? 1 + Math.sin(time * 3) * 0.07 : 0.7);
    });
    padVisuals.forEach((pad)=>{
      pad.group.visible=!isHighway(state)&&pad.unlock<=state.level;
      const ready=!state.padCooldowns[pad.id];
      pad.rim.visible=ready;
      pad.disc.material.color.setHex(ready?0x94b888:0x9caa93);
      pad.rim.scale.setScalar(1+Math.sin(time*4)*0.035);
    });
    const actors=actorsAt(state.level,state.elapsed,state.mode);
    neighbors.forEach((model,i)=>{
      const actor=actors[i];
      model.group.visible=Boolean(actor);
      if(!actor) return;
      model.group.position.set(actor.x,0.15,actor.z);
      model.group.rotation.y=actor.heading;
      const near=Math.hypot(actor.x-state.x,actor.z-state.z)<3.5;
      model.limbs.forEach((limb,j)=>{limb.rotation.x=Math.sin(state.elapsed*8+j*Math.PI)*0.45;});
      if(model.tail) model.tail.rotation.z=Math.sin(state.elapsed*14)*0.55;
      if(model.group.userData.arm) model.group.userData.arm.rotation.z=near?-2.4+Math.sin(state.elapsed*9)*0.25:0;
    });
    customers.forEach((model,i)=>{
      model.group.visible=!isHighway(state);
      const stop=stopForIndex(state.level,i);
      model.group.position.set(stop.x+1.5,0.15,stop.z-0.6);
      const last=state.delivered?LEVELS[state.level].orders[(state.delivered-1)%STOPS.length]:null;
      const near=state.stage==='delivery' && parcel.stopIndex===i && Math.hypot(state.x-stop.x,state.z-stop.z)<8;
      const thanks=state.happy>0 && last?.stop===i;
      model.group.visible=!isHighway(state)&&(near||thanks);
      model.group.rotation.y=Math.atan2(state.x-model.group.position.x,state.z-model.group.position.z);
      model.group.userData.arm.rotation.z=-2.4+Math.sin(time*9)*0.3;
    });
    const service=serviceFor(state);
    waitingPassenger.group.visible=service.id==='passenger'&&(state.stage==='pickup'||isHighway(state))&&state.phase!=='finished';
    waitingPassenger.group.position.set(activeTarget.x+2,isHighway(state)?highwayHeight(activeTarget.z,state.level,state.course)+.15:.15,activeTarget.z);
    waitingPassenger.group.rotation.y=Math.atan2(state.x-waitingPassenger.group.position.x,state.z-waitingPassenger.group.position.z);
    waitingPassenger.group.userData.arm.rotation.z=-2.3+Math.sin(time*5)*.2;
    dustClock+=dt;
    if(state.phase==='playing' && speed>3 && state.y-floor<0.2 && dustClock>0.045) {
      dustClock=0;
      const p=dust.find((item)=>item.life<=0);
      if(p) {
        p.life=p.maxLife;
        p.object.position.set(state.x-Math.sin(state.heading)*0.7+(Math.random()-0.5)*0.7,floor+0.3,state.z-Math.cos(state.heading)*0.7+(Math.random()-0.5)*0.7);
        p.object.visible=true;
        p.object.material.color.setHex(state.boosting?0xd5fa76:0xd9ccb0);
      }
    }
    dust.forEach((p)=>{
      if(p.life<=0) return;
      p.life=Math.max(0,p.life-dt);
      p.object.position.y+=dt*0.4;
      p.object.scale.setScalar(1+(1-p.life/p.maxLife)*2);
      p.object.material.opacity=p.life/p.maxLife*(state.drift>0.4?0.5:0.3);
      p.object.visible=p.life>0;
    });
    drops.forEach((drop, i) => {
      const t = (time * 0.8 + i / drops.length) % 1;
      const angle = i * 2.4;
      drop.position.set(Math.cos(angle) * t * 1.1, 2.3 + Math.sin(t * Math.PI) * 0.9 - t * 0.3, Math.sin(angle) * t * 1.1);
    });
    birds.forEach(({ bird, wing, phase }) => {
      const a = time * 0.08 + phase;
      bird.position.set(Math.cos(a) * 22, 16 + Math.sin(a * 2) * 2 + phase, Math.sin(a) * 22);
      bird.rotation.y = -a;
      wing.rotation.z = Math.sin(time * 5 + phase) * 0.2;
    });
    animated.forEach(({ object, phase }) => { object.rotation.z = Math.sin(time * 0.6 + phase) * 0.012; });
    particles.forEach((p) => {
      if (p.life <= 0) return;
      p.life -= dt;
      p.velocity.y -= dt * 8;
      p.object.position.addScaledVector(p.velocity, dt);
      p.object.rotation.x += dt * 5;
      p.object.rotation.z += dt * 3;
      p.object.visible = p.life > 0;
    });
    return new THREE.Vector3(activeTarget.x, 4.5+(isHighway(state)?highwayHeight(activeTarget.z,state.level,state.course):0), activeTarget.z).project(camera);
  }
  let ghost,ghostVehicle;
  const ghostMaterial=new THREE.MeshBasicMaterial({color:0x9fe5f5,transparent:true,opacity:.25,depthWrite:false});
  function showGhost(pose,vehicle='roco') {
    if(!pose) {if(ghost)ghost.visible=false;return;}
    if(!ghost||ghostVehicle!==vehicle) {
      ghost?.removeFromParent();
      ghostVehicle=vehicle;
      ghost=modelFor(vehicle).group.clone(true);
      ghost.traverse((object)=>{
        if(object.isMesh) {object.material=ghostMaterial;object.castShadow=false;object.receiveShadow=false;}
      });
      scene.add(ghost);
    }
    ghost.visible=true;
    ghost.position.set(pose.x,pose.y+.15,pose.z);
    ghost.rotation.y=pose.heading;
  }
  return { scene, renderer, camera, obstacles, robot, animate, celebrate, updateOcclusion, configure,showGhost,preview,setQuality,quality };
}
