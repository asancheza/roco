export const HIGHWAY_WIDTH=28;
export const HIGHWAY_EXIT_SPACING=420;
export function highwayX(z) {
  return Math.sin(z/180)*22+Math.sin(z/470)*18;
}
export function highwayYaw(z) {
  return Math.atan(Math.cos(z/180)*22/180+Math.cos(z/470)*18/470);
}
export function highwayStop(index) {
  const z=-180-index*HIGHWAY_EXIT_SPACING;
  const side=index%2===0?1:-1;
  return {x:highwayX(z)+side*34,z,side,name:`Salida ${String(index+1).padStart(2,'0')} · ${['South Beach','Art Deco','Ocean Drive'][index%3]}`};
}
export function isHighway(state) {
  return state.level===5&&state.mode==='arcade';
}
