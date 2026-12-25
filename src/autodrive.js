import {highwayX,highwayYaw,highwayStop,isHighway} from './highway.js';

export function canAutodrive(state) {
  return state.vehicle==='robotaxi'&&!state.course&&isHighway(state);
}
export function setAutodrive(state,enabled) {
  if(enabled&&!canAutodrive(state))throw new Error('Autodrive is only available for the AI taxi on classic highways.');
  state.autoDriving=enabled;
  if(enabled)state.assisted=true;
}
export function autodriveInput(state) {
  if(!canAutodrive(state)||!state.autoDriving)throw new Error('Autodrive is not active.');
  const stop=highwayStop(state.highwayExit,state.level),approach=state.z-stop.z;
  const yaw=highwayYaw(state.z,state.level);
  const lateral=state.vx*Math.cos(yaw)-state.vz*Math.sin(yaw);
  const exit=approach<105&&approach>-12;
  const z=exit?stop.z:state.z-8;
  const x=exit?stop.x:highwayX(z,state.level);
  const error=(x-state.x)*Math.cos(yaw)-(z-state.z)*Math.sin(yaw)-lateral*.18;
  const side=Math.abs(error)<.7?0:Math.sign(error);
  const forward=!exit||approach>65||Math.abs(error)<13;
  const drive=forward?-1:0;
  return {x:side*Math.cos(yaw)+drive*Math.sin(yaw),z:-side*Math.sin(yaw)+drive*Math.cos(yaw),
    boost:!exit,hop:false,brake:false};
}
