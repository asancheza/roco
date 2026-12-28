import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { depotFor, orderFor, circleHitsBox } from '../src/game.js';
import { LEVELS, RAMPS, hazardBoxes } from '../src/levels.js';

const baseURL = process.env.ROCO_URL || 'http://127.0.0.1:5173';
const gameURL = `${baseURL.replace(/\/$/,'')}/play/`;
const screenshotDir = process.env.ROCO_SCREENSHOTS;
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
const held = new Set();
async function keys(next) {
  for (const key of held) if (!next.includes(key)) { await page.keyboard.up(key); held.delete(key); }
  for (const key of next) if (!held.has(key)) { await page.keyboard.down(key); held.add(key); }
}
async function snapshot() { return page.evaluate(() => window.__roco.snapshot()); }
async function capture(name) {
  if (!screenshotDir) return;
  await mkdir(screenshotDir, { recursive: true });
  await page.screenshot({ path: `${screenshotDir}/${name}.png` });
}
function pathTo(state, target, obstacles) {
  const limit=LEVELS[state.level].limit-1;
  const blocked = (x,z) => {
    const nearEndpoint=Math.hypot(x-state.x,z-state.z)<3||Math.hypot(x-target.x,z-target.z)<3;
    return Math.abs(x)>limit||Math.abs(z)>limit||obstacles.some((box)=>circleHitsBox(x,z,box,nearEndpoint?0.72:1.7));
  };
  const clear = (a,b) => {
    const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*5);
    for(let i=1;i<=steps;i++) if(blocked(a.x+(b.x-a.x)*i/steps,a.z+(b.z-a.z)*i/steps)) return false;
    return true;
  };
  const start = {x:Math.round(state.x),z:Math.round(state.z)};
  const queue=[start], previous=new Map([[`${start.x},${start.z}`,null]]);
  let end;
  for(let i=0;i<queue.length;i++) {
    const point=queue[i];
    if(Math.hypot(point.x-target.x,point.z-target.z)<1.3) {end=point;break;}
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]) {
      const next={x:point.x+dx,z:point.z+dz}, id=`${next.x},${next.z}`;
      if(previous.has(id)||!clear(point,next)) continue;
      previous.set(id,point); queue.push(next);
    }
  }
  assert.ok(end,`No navigable path to ${target.name}`);
  const path=[];
  for(let point=end;point;point=previous.get(`${point.x},${point.z}`)) path.unshift(point);
  const simplified=[{x:state.x,z:state.z}];
  for(let i=0;i<path.length-1;) {
    let next=i+1;
    for(let j=next;j<path.length;j++) if(clear(simplified.at(-1),path[j])) next=j;
    simplified.push(path[next]);i=next;
  }
  return simplified.slice(1);
}
async function driveTo(target, obstacles) {
  const route=pathTo(await snapshot(),target,obstacles);
  const yaw=0.58;
  for(const waypoint of route) {
    let arrived=false;
    for(let tick=0;tick<500;tick++) {
      const s=await snapshot();
      assert.equal(s.phase,'playing');
      const dx=waypoint.x-s.x,dz=waypoint.z-s.z;
      if(Math.hypot(dx,dz)<0.65 || Math.hypot(target.x-s.x,target.z-s.z)<2.2) {arrived=true;break;}
      const aimX=dx-s.vx*0.1,aimZ=dz-s.vz*0.1;
      const horizontal=aimX*Math.cos(yaw)-aimZ*Math.sin(yaw);
      const vertical=aimX*Math.sin(yaw)+aimZ*Math.cos(yaw);
      const next=[];
      const threshold=Math.max(Math.abs(horizontal),Math.abs(vertical))*0.42;
      if(horizontal>threshold) next.push('d');
      if(horizontal<-threshold) next.push('a');
      if(vertical>threshold) next.push('s');
      if(vertical<-threshold) next.push('w');
      await keys(next);
      const near=Math.hypot(dx,dz)<3;
      await page.waitForTimeout(near?55:100);
      if(near) {await keys([]);await page.waitForTimeout(65);}
    }
    assert.ok(arrived,`Could not drive to waypoint ${JSON.stringify(waypoint)}: ${JSON.stringify(await snapshot())}`);
    await keys([]);
    await page.waitForTimeout(200);
  }
  await keys([]);
  await page.waitForTimeout(200);
  const s=await snapshot();
  assert.ok(Math.hypot(target.x-s.x,target.z-s.z)<2.8,`Not within interaction range of ${target.name}`);
  await page.keyboard.press('f');
  await page.waitForTimeout(120);
}
try {
  await page.goto(baseURL);
  await page.getByRole('heading',{name:'Small robot. Meet the whole fleet.'}).waitFor();
  assert.equal(await page.locator('.city-card').count(),LEVELS.length);
  assert.equal(await page.locator('img:not([loading="lazy"])').evaluateAll((images)=>images.every((image)=>image.complete&&image.naturalWidth>0)),true);
  await capture('roco-website');
  await page.goto(gameURL);
  await page.waitForFunction(() => window.__roco?.renderer().calls > 0);
  assert.equal(await page.locator('#error').isVisible(),false);
  await capture('roco-intro');
  await page.getByRole('button',{name:'Start my shift'}).click();
  await page.locator('[data-mode="route"]').click();
  assert.equal(await page.locator('.level-card').count(),LEVELS.length);
  await page.locator('[data-level="0"]').click();
  await capture('roco-cities');
  await page.locator('#start-run').click();
  await page.waitForTimeout(500);
  await capture('roco-gameplay');
  const initial=await snapshot();
  await page.keyboard.down('w');
  await page.waitForTimeout(250);
  await page.keyboard.up('w');
  const moving=await snapshot();
  assert.ok(moving.z<initial.z,'W must move the robot');
  await page.keyboard.press('Escape');
  assert.equal((await snapshot()).phase,'paused');
  const pausedTime=(await snapshot()).elapsed;
  await page.waitForTimeout(200);
  assert.equal((await snapshot()).elapsed,pausedTime);
  await page.keyboard.press('Escape');
  assert.equal((await snapshot()).phase,'playing');
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  assert.ok((await snapshot()).y>0,'Space must hop');
  await page.waitForTimeout(650);
  await page.setViewportSize({width:960,height:640});
  const urbanLevels=LEVELS.filter((level)=>!level.highwayOnly);
  for(let level=0;level<urbanLevels.length;level++) {
    if(level>0) await page.locator('#next-level').click();
    assert.equal((await snapshot()).level,level);
    const before=await snapshot();
    const obstacles=[...await page.evaluate(() => window.__roco.obstacles()),...hazardBoxes(level),...RAMPS.map((r)=>({
      minX:r.x-(r.axis==='x'?r.length:r.width)/2,maxX:r.x+(r.axis==='x'?r.length:r.width)/2,
      minZ:r.z-(r.axis==='z'?r.length:r.width)/2,maxZ:r.z+(r.axis==='z'?r.length:r.width)/2,height:r.height,
    }))];
    assert.ok(!obstacles.some((box)=>circleHitsBox(before.x,before.z,box)),`${LEVELS[level].name} spawn blocked`);
    for(let i=0;i<3;i++) {
      await driveTo(depotFor(level),obstacles);
      assert.equal((await snapshot()).stage,'delivery');
      await driveTo(orderFor(await snapshot()).stop,obstacles);
      assert.equal((await snapshot()).delivered,i+1);
      console.log(`${LEVELS[level].name}: delivery ${i+1}/3.`);
    }
    assert.ok((await snapshot()).points>0);
    assert.equal((await snapshot()).phase,'finished');
    assert.ok((await page.evaluate(()=>window.__roco.profile())).records[level]);
    console.log(`${LEVELS[level].name}: all deliveries reached using keyboard controls.`);
    await capture(`roco-city-${level+1}`);
  }
  assert.equal((await snapshot()).phase,'finished');
  await page.getByRole('heading',{name:'Great work, little one.'}).waitFor();
  await capture('roco-finished');
  await page.getByRole('button',{name:'One more run'}).click();
  assert.equal((await snapshot()).delivered,0);
  await page.keyboard.down('d');
  await page.waitForTimeout(150);
  await page.keyboard.up('d');
  assert.ok((await snapshot()).x>urbanLevels.at(-1).spawn.x,'Keyboard must work after restarting');
  await page.setViewportSize({width:390,height:844});
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.touch-controls').isVisible(),true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth>innerWidth),false);
  const before=await snapshot();
  const touchButton=await page.locator('[data-key="KeyW"]').boundingBox();
  await page.mouse.move(touchButton.x+touchButton.width/2,touchButton.y+touchButton.height/2);
  await page.mouse.down();
  await page.waitForTimeout(200);
  await page.mouse.up();
  assert.ok((await snapshot()).z<before.z,'Touch movement must move the robot');
  await capture('roco-mobile');
  await page.keyboard.press('Escape');
  await page.locator('#pause-garage').click();
  await page.locator('#leave-shift').click();
  await page.locator('[data-gear="sport"]').click();
  assert.equal((await page.evaluate(()=>window.__roco.profile())).equipment,'sport');
  await page.reload();
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  const profile=await page.evaluate(()=>window.__roco.profile());
  assert.ok(profile.records.slice(0,urbanLevels.length).every(Boolean));
  assert.equal(profile.equipment,'sport');
  await page.locator('#start').click();
  assert.equal(await page.locator('[data-gear="sport"]').getAttribute('aria-pressed'),'true');
  await page.setViewportSize({width:1440,height:960});
  await capture('roco-records');
  assert.deepEqual(errors,[]);
  console.log('Six complete cities, arcade points, safe spawns, pause, hop, restart, touch controls and persistent records passed.');
} catch (error) {
  await capture('roco-failure');
  throw error;
} finally {
  await browser.close();
}
