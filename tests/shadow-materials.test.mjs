import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createGraphicsQuality,invalidateShadowMaterials} from '../dist/graphics-quality.js';

function setup(){
  const scene=new T.Scene(),geometry=new T.BoxGeometry(1,1,1);
  const shared=new T.MeshStandardMaterial(),basic=new T.MeshBasicMaterial(),hidden=new T.MeshStandardMaterial(),cachedOnly=new T.MeshStandardMaterial();
  scene.add(new T.Mesh(geometry,shared));scene.add(new T.Mesh(geometry,[shared,basic]));
  const group=new T.Group();group.visible=false;group.add(new T.Mesh(geometry,hidden));scene.add(group);
  const cache=new Map([['shared',shared],['unused-biome',cachedOnly]]);
  return {scene,geometry,cache,materials:[shared,basic,hidden,cachedOnly]};
}

test('invalidate shared, hidden, multi-material and cache-only materials once without disposing assets',()=>{
  const {scene,geometry,cache,materials}=setup();
  let disposals=0;geometry.addEventListener('dispose',()=>disposals++);
  for(const material of materials)material.addEventListener('dispose',()=>disposals++);
  const before=materials.map(m=>m.version);
  invalidateShadowMaterials(scene,cache.values());
  assert.deepEqual(materials.map(m=>m.version),before.map(v=>v+1));
  assert.equal(disposals,0);assert.equal(scene.children.length,3);assert.equal(scene.children[0].geometry,geometry);
});

test('both shadow-toggle directions advance real Three.js material versions; density-only changes do not',()=>{
  const {scene,cache,materials}=setup();let dpr=2;
  const renderer={shadowMap:{enabled:true},setPixelRatio(value){this.ratio=value;}};
  const quality=createGraphicsQuality(renderer,{scene,getCachedMaterials:()=>cache.values(),read:()=>null,write(){},getDpr:()=>dpr});
  assert.deepEqual(materials.map(m=>m.version),[0,0,0,0]);
  quality.toggle();assert.equal(renderer.shadowMap.enabled,false);assert.deepEqual(materials.map(m=>m.version),[1,1,1,1]);
  quality.toggle();assert.equal(renderer.shadowMap.enabled,true);assert.deepEqual(materials.map(m=>m.version),[2,2,2,2]);
  dpr=.8;quality.refresh();quality.refresh();assert.equal(renderer.ratio,.8);assert.deepEqual(materials.map(m=>m.version),[2,2,2,2]);
  // A new cached material introduced later must also participate in the next toggle.
  const later=new T.MeshStandardMaterial();cache.set('later',later);quality.toggle();assert.equal(later.version,1);
});

test('game wiring invalidates visible and previously cached off-scene materials when the header toggles',async()=>{
  const {readFile}=await import('node:fs/promises');
  const nodes=new Map();let tick;
  const element=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){},removeEventListener(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture(){return false;},setAttribute(){},hidden:true,attributes:{},style:{},classList:{toggle(){}},click(){return this.onclick?.();},setAttribute(name,value){this.attributes[name]=value;}});return nodes.get(id);};
  const originals=new Map();
  const globals={document:{hidden:false,querySelector:element,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem(){},setItem(){}},requestAnimationFrame:fn=>tick=fn,addEventListener(){},innerWidth:1200,innerHeight:800,devicePixelRatio:2};
  for(const [key,value]of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});}
  const moduleURL=new URL('../dist/game.js',import.meta.url),vendorURL=new URL('../dist/vendor/three.module.js',import.meta.url).href;
  const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const stub=`export * from '${vendorURL}';export class WebGLRenderer {shadowMap={};setPixelRatio(value){this.ratio=value;}setSize(){}render(){}}export class Clock {getDelta(){return .04;}}`;
  const source=(await readFile(moduleURL,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,path)=>`from '${path==='./vendor/three.module.js'?dataURL(stub):new URL(path,moduleURL).href}'`);
  const probe=`\nexport {renderer};export const materials=()=>{const set=new Set(mats.values());scene.traverse(node=>{if(node.material)set.add(node.material);});return [...set];};export const addUnused=()=>{const m=new T.MeshStandardMaterial();mats.set('off-scene-test',m);return m;};export const snapshot=()=>({state,distance,hp,shards,runs:save.runs});export const cleanup=()=>clearTimeout(toast.timer);\n//# sourceURL=shadow-integration.js`;
  let game;
  try{
    game=await import(dataURL(source+probe));tick();
    const unused=game.addUnused(),materials=game.materials(),versions=materials.map(m=>m.version);
    const menu=game.snapshot();element('#quality').click();
    assert.equal(game.renderer.shadowMap.enabled,false);assert.deepEqual(game.snapshot(),menu);
    assert.deepEqual(materials.map(m=>m.version),versions.map(v=>v+1));assert.equal(unused.version,1);
    tick();element('#quality').click();assert.equal(game.renderer.shadowMap.enabled,true);
    assert.deepEqual(materials.map(m=>m.version),versions.map(v=>v+2));assert.equal(unused.version,2);
    element('#start').click();tick();const run=game.snapshot();element('#quality').click();assert.deepEqual(game.snapshot(),run);
  }finally{
    game?.cleanup();
    for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
