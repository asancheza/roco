import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium} from '@playwright/test';
import {VEHICLES,serviceFor} from '../src/fleet.js';
import {targetFor} from '../src/game.js';
import {highwayX,highwayHeight,highwayStop} from '../src/highway.js';

const base=(process.env.ROCO_URL||'http://127.0.0.1:5173').replace(/\/$/,'');
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]});
const page=await browser.newPage({viewport:{width:1440,height:960}});
const errors=[],held=new Set();
page.on('pageerror',(error)=>errors.push(error.message));
page.on('console',(message)=>{if(message.type()==='error')errors.push(message.text());});
const snapshot=()=>page.evaluate(()=>window.__roco.snapshot());
async function keys(next=[]) {
  for(const key of held)if(!next.includes(key)){await page.keyboard.up(key);held.delete(key);}
  for(const key of next)if(!held.has(key)){await page.keyboard.down(key);held.add(key);}
}
async function capture(name) {
  if(!process.env.ROCO_SCREENSHOTS)return;
  await mkdir(process.env.ROCO_SCREENSHOTS,{recursive:true});
  await page.screenshot({path:`${process.env.ROCO_SCREENSHOTS}/${name}.png`});
}
async function start(id,city='miami',mode='arcade') {
  await keys();
  await page.goto(`${base}/play/?city=${city}&vehicle=${id}`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  assert.match(await page.locator('#intro h1').innerText(),/The world/);
  assert.equal(await page.locator('#sound').getAttribute('aria-label'),'Enable sound');
  assert.equal((await snapshot()).vehicle,id,'Fleet landing link must select its vehicle');
  await page.locator('#start').click();
  assert.equal(await page.locator('#garage-title').innerText(),'Where to today?');
  assert.equal(await page.locator('.vehicle-card').count(),VEHICLES.length);
  await page.waitForFunction(()=>[...document.querySelectorAll('.vehicle-card img')].every((image)=>image.complete&&image.naturalWidth>0));
  await page.locator(`[data-vehicle="${id}"]`).click();
  await page.locator(`[data-mode="${mode}"]`).click();
  await page.locator('#start-run').click();
  assert.equal((await snapshot()).vehicle,id);
  assert.match(await page.locator('#equipment-name').innerText(),new RegExp(VEHICLES.find((vehicle)=>vehicle.id===id).name));
}
async function exit(number,level=5) {
  const target=highwayStop(number,level);
  for(let tick=0;tick<650;tick++) {
    const state=await snapshot();
    if(state.delivered>number){await keys();return state;}
    assert.equal(state.phase,'playing','Clock expired before arriving at an exit');
    assert.equal(state.highwayExit,number,'Driver missed the service exit');
    const progress=Math.max(0,Math.min(1,(target.z+100-state.z)/40));
    const offset=state.z>target.z+60?progress*14:14+20*Math.sin(Math.max(0,Math.min(1,(state.z-target.z+60)/120))*Math.PI);
    const error=highwayX(state.z,level)+target.side*offset-state.x;
    await keys(['w','Shift',...(error>1?['d']:error<-1?['a']:[])]);
    await page.waitForTimeout(70);
  }
  assert.fail('Automatic service not completed');
}
try {
  for(const vehicle of VEHICLES.filter((vehicle)=>vehicle.id!=='robotaxi')) {
    await start(vehicle.id);
    await keys(['w','Shift']);
    await page.waitForFunction(()=>window.__roco.snapshot().flows>0);
    await keys();
    await capture(`fleet-${vehicle.id}`);
    const state=await exit(0),service=serviceFor(state);
    assert.equal(state.collisions,0);
    assert.ok(state.timeEarned>=10&&state.timeEarned<=25);
    assert.equal(state.stage,'delivery');
    assert.equal(state.queuedParcel,null);
    assert.equal(await page.locator('#run-service-label').innerText(),service.plural.toUpperCase());
    assert.equal(await page.locator('#cargo-label').innerText(),service.cargo?.metric??'PIZZA TEMPERATURE');
    console.log(`${vehicle.name}: actual keyboard driving, Speed Flow and automatic ${service.name.toLowerCase()} passed.`);
  }
  await page.waitForFunction(()=>window.__roco.snapshot().phase==='finished',null,{timeout:160000});
  await page.locator('#finish').waitFor();
  assert.match(await page.locator('#finish-title').innerText(),/Time up!/);
  assert.match(await page.locator('#unlock-message').innerText(),/1 move/);
  let profile=await page.evaluate(()=>window.__roco.profile());
  assert.equal(profile.fleet.truck.arcadeRecords[5].delivered,1);
  assert.ok(profile.fleet.truck.ghosts[5].length>2);
  assert.equal(profile.arcadeRecords[5],null);
  await page.goto(`${base}/play/?city=miami`);
  await page.waitForFunction(()=>window.__roco?.renderer().calls>0);
  assert.equal((await snapshot()).vehicle,'truck','Chosen vehicle must survive reload without a query');
  await page.locator('#start').click();await page.locator('#start-run').click();
  await page.waitForFunction(()=>document.getElementById('ghost-status').textContent.includes('YOUR BEST'));
  await capture('fleet-truck-ghost');
  console.log('Truck timeout, per-vehicle record, chosen fleet model and ghost survive reload.');

  await start('car','norway','route');
  for(let number=0;number<3;number++)await exit(number,8);
  profile=await page.evaluate(()=>window.__roco.profile());
  assert.equal((await snapshot()).phase,'finished');
  assert.match(await page.locator('#finish-title').innerText(),/Great work/);
  assert.equal((await snapshot()).timeLeft,90);
  assert.ok(profile.fleet.car.records[8]);
  assert.equal(profile.records[8],null);
  await capture('fleet-taxi-route-finished');
  console.log('Elevated taxi free route completes three passenger trips and stores its own record.');

  for(const id of ['car','truck']) {
    await start(id,'madrid');
    assert.equal((await snapshot()).stage,'pickup');
    for(let tick=0;tick<220;tick++) {
      const state=await snapshot();
      if(state.stage==='delivery')break;
      const target=targetFor(state),dx=target.x-state.x,dz=target.z-state.z;
      if(Math.hypot(dx,dz)<3.6)await page.keyboard.press('f');
      const aimX=dx-state.vx*.2,aimZ=dz-state.vz*.2;
      const x=aimX*Math.cos(.58)-aimZ*Math.sin(.58),z=aimX*Math.sin(.58)+aimZ*Math.cos(.58);
      const threshold=Math.max(Math.abs(x),Math.abs(z))*.42;
      await keys([...(x>threshold?['d']:x<-threshold?['a']:[]),...(z>threshold?['s']:z<-threshold?['w']:[])]);
      await page.waitForTimeout(75);
    }
    await keys();
    assert.equal((await snapshot()).stage,'delivery');
    assert.equal((await snapshot()).queuedParcel,null);
    assert.equal(await page.locator('#double-order').isVisible(),false);
    assert.match(await page.locator('#cargo-label').innerText(),id==='car'?/PASSENGER COMFORT/:/FURNITURE CONDITION/);
    await capture(`fleet-madrid-${id}`);
  }
  await page.setViewportSize({width:390,height:844});
  await start('bike','iceland');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  const before=await snapshot(),button=await page.locator('[data-key="KeyW"]').boundingBox();
  await page.mouse.move(button.x+button.width/2,button.y+button.height/2);
  await page.mouse.down();await page.waitForTimeout(350);await page.mouse.up();
  const after=await snapshot();
  assert.ok(after.z<before.z);
  assert.ok(Math.abs(after.y-highwayHeight(after.z,11))<.1);
  const objective=await page.locator('.objective-card').boundingBox();
  assert.ok(objective.x+objective.width<=390/2-12,'Mobile objective must not cover the vehicle in the center lane');
  await capture('fleet-mobile-bike');
  await page.keyboard.press('Escape');
  assert.match(await page.locator('#pause-panel').innerText(),/Your shift is paused/);
  assert.equal(await page.locator('#pause').getAttribute('aria-label'),'Resume game');
  await page.locator('#pause-garage').click();
  await page.locator('#leave-shift').click();
  await capture('fleet-mobile-garage');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);

  for(const width of [1440,390]) {
    await page.setViewportSize({width,height:960});
    await page.goto(base);
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    assert.match(await page.locator('h1').innerText(),/Small robot/);
    for(const image of await page.locator('img').all())await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>[...document.images].every((image)=>image.complete&&image.naturalWidth>0));
    assert.equal(await page.locator('.fleet-card').count(),VEHICLES.length);
    assert.equal(await page.locator('.city-card').count(),12);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.locator('#fleet').scrollIntoViewIfNeeded();await capture(`fleet-home-${width}`);
  }
  assert.deepEqual(errors,[]);
  console.log('Urban passenger/furniture pickup, mobile fleet touch driving and both responsive fleet homes passed.');
}catch(error) {
  console.error('Fleet smoke state:',await snapshot().catch(()=>null));
  await capture('fleet-failure');
  throw error;
}finally{await browser.close();}
