import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {jumpHeight} from '../dist/movement.js';
import {AIR_SHARD_CAPACITY,createAirShards,crossesAirShard} from '../dist/air-shards.js';
const setup=()=>{const scene=new T.Scene(),pickups=createAirShards(scene);return {scene,pickups,mesh:scene.getObjectByName('air-shards')};};
const stationary={x:0,y:1.5,z:0};

test('swept chest collection catches fast crossings but rejects the wrong lane and grounded passes',()=>{
  assert.equal(crossesAirShard({x:0,y:3,z:1},{x:0,y:3,z:-1},0,3,0),true);
  assert.equal(crossesAirShard({x:2,y:3,z:1},{x:2,y:3,z:-1},0,3,0),false);
  assert.equal(crossesAirShard({x:0,y:1.5,z:1},{x:0,y:1.5,z:-1},0,2.8,0),false);
  assert.equal(crossesAirShard(stationary,stationary,0,1.5,0),true);
});

test('an arc is airborne, has speed-scaled spacing and rewards a timed jump exactly once',()=>{
  const {pickups,mesh}=setup();pickups.addArc(0,-48,12);assert.equal(pickups.count,3);
  assert.equal(pickups.update(stationary,stationary,0),0);
  const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
  const zs=[];for(let i=0;i<3;i++){mesh.getMatrixAt(i,m);m.decompose(p,q,s);assert(p.y>2.7);zs.push(p.z);}
  assert.deepEqual(zs,[-44,-48,-52]);
  assert.equal(pickups.update({x:0,y:1.5,z:-40},{x:0,y:1.5,z:-56},.04),0);
  let previous={x:0,y:1.5,z:-42.2},gained=0;
  for(let i=1;i<=25;i++){
    const elapsed=i*.04,next={x:0,y:1.5+jumpHeight(elapsed),z:-42.2-12*elapsed};
    gained+=pickups.update(previous,next,.04);previous=next;
  }
  assert.equal(gained,3);assert.equal(pickups.count,0);assert.equal(mesh.visible,false);
  assert.equal(pickups.update({x:0,y:3,z:-40},{x:0,y:3,z:-56},.04),0);
  pickups.clear();pickups.addArc(0,-48,24);pickups.update(stationary,stationary,0);
  const fast=[];for(let i=0;i<3;i++){mesh.getMatrixAt(i,m);m.decompose(p,q,s);fast.push(p.z);}assert.deepEqual(fast,[-40,-48,-56]);
  previous={x:0,y:1.5,z:-36.4};gained=0;
  for(let i=1;i<=25;i++){
    const elapsed=i*.04,next={x:0,y:1.5+jumpHeight(elapsed),z:-36.4-24*elapsed};
    gained+=pickups.update(previous,next,.04);previous=next;
  }
  assert.equal(gained,3);assert.equal(pickups.count,0);
});

test('pool stays bounded, skips a full-pool arc and reuses released slots and GPU assets',()=>{
  const {scene,pickups,mesh}=setup(),geometry=mesh.geometry,material=mesh.material,array=mesh.instanceMatrix.array;
  assert.equal(AIR_SHARD_CAPACITY,72);assert.equal(mesh.count,72);assert.equal(scene.children.length,1);
  for(let i=0;i<24;i++)assert.equal(pickups.addArc(0,-48-i*32,12),true);
  assert.equal(pickups.count,72);assert.equal(pickups.addArc(0,-1000,12),false);assert.equal(pickups.count,72);
  assert.equal(pickups.update({x:0,y:1.5,z:-10000},{x:0,y:1.5,z:-10000},.04),0);assert.equal(pickups.count,0);
  for(let i=0;i<500;i++){pickups.addArc(0,-48,12);pickups.update(stationary,stationary,.04);pickups.clear();}
  assert.equal(mesh.geometry,geometry);assert.equal(mesh.material,material);assert.equal(mesh.instanceMatrix.array,array);assert.equal(scene.children.length,1);
  assert.equal(mesh.instanceMatrix.usage,T.DynamicDrawUsage);assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);
});

test('zero-time posing is stable and clearing resets animation and collection state',()=>{
  const {pickups,mesh}=setup();pickups.addArc(0,-48,12);pickups.update(stationary,stationary,0);
  const initial=Array.from(mesh.instanceMatrix.array);pickups.update(stationary,stationary,0);assert.deepEqual(Array.from(mesh.instanceMatrix.array),initial);
  pickups.update(stationary,stationary,.04);assert.notDeepEqual(Array.from(mesh.instanceMatrix.array),initial);
  pickups.hide();assert.equal(mesh.visible,false);pickups.clear();assert.equal(pickups.count,0);
  pickups.addArc(0,-48,12);pickups.update(stationary,stationary,0);assert.deepEqual(Array.from(mesh.instanceMatrix.array),initial);
});

test('real first obstacle rewards jumping, freezes in pause/book and banks collected shards at game over',async()=>{
  const {readFile}=await import('node:fs/promises');
  const nodes=new Map(),keys={};let tick,stored;
  const element=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){},removeEventListener(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture(){return false;},setAttribute(){},hidden:true,style:{},classList:{toggle(){}},click(){return this.onclick?.();}});return nodes.get(id);};
  const originals=new Map();
  const globals={document:{hidden:false,querySelector:element,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem(){return stored;},setItem(key,value){assert.equal(key,'dooms-day-v1');stored=value;}},requestAnimationFrame:fn=>tick=fn,addEventListener:(name,fn)=>keys[name]=fn,innerWidth:1200,innerHeight:800,devicePixelRatio:1};
  for(const [key,value]of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});}
  const moduleURL=new URL('../dist/game.js',import.meta.url),vendorURL=new URL('../dist/vendor/three.module.js',import.meta.url).href;
  const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const stub=`export * from '${vendorURL}';export class WebGLRenderer {shadowMap={};setPixelRatio(){}setSize(){}render(){}}export class Clock {getDelta(){return .04;}}`;
  const source=(await readFile(moduleURL,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,path)=>`from '${path==='./vendor/three.module.js'?dataURL(stub):new URL(path,moduleURL).href}'`);
  const probe=`\nexport {end};export const pickupMesh=scene.getObjectByName('air-shards');export const snapshot=()=>({state,distance,hp,shards,air:gatheredAirShards,count:airShards.count});export const cleanup=()=>clearTimeout(toast.timer);\n//# sourceURL=air-shards-integration.js`;
  let game;
  try{
    game=await import(dataURL(source+probe));assert.equal(game.pickupMesh.visible,false);
    const advance=distance=>{let frames=0;while(game.snapshot().distance<distance){tick();if(++frames>1000)throw Error('run stalled');}};
    element('#start').click();tick();const paused=Array.from(game.pickupMesh.instanceMatrix.array);
    element('#pause').click();for(let i=0;i<5;i++)tick();assert.deepEqual(Array.from(game.pickupMesh.instanceMatrix.array),paused);
    element('#pause').click();advance(56);assert.equal(game.snapshot().air,0);assert.equal(game.snapshot().shards,0);assert.equal(game.snapshot().hp,2);
    element('#start').click();advance(42);keys.keydown({code:'Space',preventDefault(){}});advance(56);
    assert.equal(game.snapshot().air,3);assert.equal(game.snapshot().shards,3);assert.equal(game.snapshot().hp,3);assert.equal(JSON.parse(stored).shards,3); // Banked immediately, before game over.
    advance(60);assert.equal(game.snapshot().air,3);
    element('#book').click();const book=Array.from(game.pickupMesh.instanceMatrix.array);tick();assert.deepEqual(Array.from(game.pickupMesh.instanceMatrix.array),book);element('#close').click();
    game.end();assert.equal(JSON.parse(stored).shards,3);assert.equal(game.pickupMesh.visible,false);assert.match(element('#modal').innerHTML,/Ugrással gyűjtött emlékszilánk: 3/);
    element('#start').click();assert.equal(game.snapshot().air,0);assert.equal(game.snapshot().shards,0);tick();assert(game.snapshot().count<=72);
  }finally{
    game?.cleanup();
    for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
