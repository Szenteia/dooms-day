import { touchesObstacle } from './movement.js';

export const GATE_HERO_HEIGHT = 2.9;
const HALF_WIDTH = .28;

// Three cached primitive meshes retain normal model-part destruction.
export function buildCaveGate(parent, mesh, color) {
  const left=mesh('ball',color,-1.9,1.6,0,.85,2,1.2,parent);
  const right=mesh('ball',color,1.9,1.6,0,.85,2,1.2,parent);
  const lintel=mesh('box',color,0,3.65,0,5.4,.8,2.4,parent);
  left.name='gate-left-pillar';right.name='gate-right-pillar';lintel.name='gate-lintel';
  return [left,right,lintel];
}

// Bounds are captured once after the model's world transform is applied.
export function touchesCaveGate(parts,x,z,feetY) {
  for(const part of parts) {
    if(touchesObstacle(part,x,z,feetY) && feetY+GATE_HERO_HEIGHT>part.min.y) return true;
  }
  return false;
}

export function isGateLaneOpen(parts,x) {
  if(!parts?.length) return false;
  for(const part of parts) {
    if(x+HALF_WIDTH>part.min.x && x-HALF_WIDTH<part.max.x
      && part.max.y>0 && part.min.y<GATE_HERO_HEIGHT) return false;
  }
  return true;
}

// Reserve the gate's approach and exit from procedural foliage. The margin
// includes the cached scenery models' width, not just the runner footprint.
export function reservesGatePassage(placement,gateX,gateZ) {
  return Math.abs(placement.x-gateX)<3.5 && Math.abs(placement.z-gateZ)<10;
}
