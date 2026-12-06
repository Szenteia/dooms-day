import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {buildCaveGate,touchesCaveGate,isGateLaneOpen,GATE_HERO_HEIGHT,reservesGatePassage} from '../dist/cave-gates.js';
import {touchesObstacle} from '../dist/movement.js';
import {findUpcomingObstacle} from '../dist/obstacle-cue.js';
import {createDestruction} from '../dist/destruction.js';

function setup(scale=1){
  const scene=new T.Scene(),group=new T.Group();scene.add(group);group.position.set(3,0,-80);group.scale.setScalar(scale);
  const geometry={ball:new T.IcosahedronGeometry(1,1),box:new T.BoxGeometry(1,1,1)},material=new T.MeshStandardMaterial({color:'#777e87'});
  const mesh=(shape,color,x,y,z,sx,sy,sz,parent)=>{const m=new T.Mesh(geometry[shape],material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;};
  const nodes=buildCaveGate(group,mesh,'#777e87'),bounds=new T.Box3().setFromObject(group),parts=nodes.map(n=>new T.Box3().setFromObject(n));
  return {scene,group,geometry,material,nodes,bounds,parts};
}

test('three cached model parts form a wide opening with joined pillars and lintel',()=>{
  const {group,nodes,parts,geometry,material}=setup();
  assert.equal(group.children.length,3);assert.equal(nodes.length,3);
  assert(nodes.every(n=>Object.values(geometry).includes(n.geometry)&&n.material===material));
  const [left,right,lintel]=parts;
  assert(right.min.x-left.max.x>2);assert(lintel.min.y>GATE_HERO_HEIGHT);
  assert(left.max.y>=lintel.min.y&&right.max.y>=lintel.min.y); // No floating lintel gap.
  assert(left.min.y<=.055&&right.min.y<=.055); // Pillars meet the trail.
});

test('the opening is safe on foot while pillars and overhead jumping still collide',()=>{
  const {parts,bounds}=setup();
  assert.equal(touchesObstacle(bounds,3,-80,0),true); // Old whole-model bounds produce the phantom hit.
  assert.equal(touchesCaveGate(parts,3,-80,0),false);
  assert.equal(touchesCaveGate(parts,1.1,-80,0),true);assert.equal(touchesCaveGate(parts,4.9,-80,0),true);
  assert.equal(touchesCaveGate(parts,3,-80,1),true);assert.equal(touchesCaveGate(parts,3,-80,2.25),true);
  assert.equal(touchesCaveGate(parts,3,-80,4.1),false);
  assert.equal(touchesCaveGate(parts,3,-76,0),false);assert.equal(touchesCaveGate(parts,3,-84,0),false);
  assert.equal(isGateLaneOpen(parts,3),true);assert.equal(isGateLaneOpen(parts,1.1),false);
});

test('cue matches the actual opening and scaled world-space collision bounds',()=>{
  assert.equal(reservesGatePassage({x:3.1,z:-77.3},3,-80),true);assert.equal(reservesGatePassage({x:-5,z:-77.3},3,-80),false);assert.equal(reservesGatePassage({x:3,z:-100},3,-80),false);
  const {parts,bounds}=setup();const object={kind:'cave',collisionParts:parts,bounds};
  assert.equal(findUpcomingObstacle([object],3,-65,12).passUnder,true);
  assert.equal(findUpcomingObstacle([object],1.1,-65,12).passUnder,false);
  const small=setup(.8);assert.equal(isGateLaneOpen(small.parts,3),false);assert.equal(touchesCaveGate(small.parts,3,-80,0),true);
  assert.equal(findUpcomingObstacle([{kind:'cave',bounds:small.bounds,collisionParts:small.parts}],3,-65,12).passUnder,false);
});

test('destruction still scatters all three original gate parts and keeps shared assets',()=>{
  const {scene,group,geometry,material}=setup();let disposed=0;
  for(const g of Object.values(geometry))g.addEventListener('dispose',()=>disposed++);material.addEventListener('dispose',()=>disposed++);
  const destruction=createDestruction(scene,{random:()=>.5});destruction.shatter(group,'cave');
  assert.equal(group.visible,false);assert.equal(destruction.count,3);
  for(const node of scene.children.filter(n=>n.isMesh)){assert(Object.values(geometry).includes(node.geometry));assert.equal(node.material,material);}
  destruction.clear();assert.equal(disposed,0);assert.equal(destruction.count,0);
});

test('real first gate permits a ground run, blocks jumping and remains smashable',async()=>{
  const {readFile}=await import('node:fs/promises');
  const nodes=new Map(),keys={};let tick;
  const element=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){},removeEventListener(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture(){return false;},setAttribute(){},hidden:true,style:{},classList:{toggle(){}},click(){return this.onclick?.();}});return nodes.get(id);};
  const originals=new Map();
  const globals={document:{hidden:false,querySelector:element,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem(){},setItem(){}},requestAnimationFrame:fn=>tick=fn,addEventListener:(name,fn)=>keys[name]=fn,innerWidth:1200,innerHeight:800,devicePixelRatio:1};
  for(const [key,value]of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});}
  const moduleURL=new URL('../dist/game.js',import.meta.url),vendorURL=new URL('../dist/vendor/three.module.js',import.meta.url).href;
  const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const stub=`export * from '${vendorURL}';export class WebGLRenderer {shadowMap={};setPixelRatio(){}setSize(){}render(){}}export class Clock {getDelta(){return .04;}}`;
  const source=(await readFile(moduleURL,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,path)=>`from '${path==='./vendor/three.module.js'?dataURL(stub):new URL(path,moduleURL).href}'`);
  const probe=`\nexport const gate=()=>objects.find(o=>o.kind==='cave'&&o.z===-80);export const snapshot=()=>({state,distance,hp,shards,fragments:destruction.count});export const cleanup=()=>clearTimeout(toast.timer);\n//# sourceURL=cave-integration.js`;
  let game;const originalRandom=Math.random;Math.random=()=>.5;
  try{
    game=await import(dataURL(source+probe));
    const key=code=>keys.keydown({code,preventDefault(){}});
    const begin=()=>{element('#start').click();key('KeyD');};
    const advance=distance=>{let frames=0;while(game.snapshot().distance<distance){tick();if(++frames>1000)throw Error('run stalled');}};
    begin();advance(65);assert.match(element('#obstacle-status').textContent,/Nyílás/);
    const gate=game.gate();assert.equal(gate.collisionParts.length,3);advance(86);assert.equal(game.snapshot().hp,3);assert.equal(game.snapshot().shards,0);assert.equal(gate.done,false);
    begin();advance(75);key('Space');advance(86);assert.equal(game.snapshot().hp,2);assert.equal(game.gate().done,true);
    begin();advance(72);const target=game.gate();key('KeyJ');assert.equal(target.done,true);assert.equal(target.g.visible,false);assert.equal(game.snapshot().fragments,3);assert(game.snapshot().shards>0);
    advance(86);assert.equal(game.snapshot().hp,3);
  }finally{
    game?.cleanup();Math.random=originalRandom;
    for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
