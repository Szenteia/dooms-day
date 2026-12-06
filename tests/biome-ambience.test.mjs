import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {AMBIENCE_COUNT,ambienceFade,createBiomeAmbience} from '../dist/biome-ambience.js';

const setup=()=>{const scene=new T.Scene(),effect=createBiomeAmbience(scene);return {scene,effect,mesh:scene.getObjectByName('biome-ambience')};};
const buffer=mesh=>Array.from(mesh.instanceMatrix.array);

test('one instanced mesh provides a fixed 64-particle pool without shadows or depth writes',()=>{
  const {scene,mesh}=setup();
  assert.equal(scene.children.length,1);assert.equal(mesh.isInstancedMesh,true);assert.equal(mesh.count,64);assert.equal(AMBIENCE_COUNT,64);
  assert.equal(mesh.instanceMatrix.usage,T.DynamicDrawUsage);assert.equal(mesh.visible,false);
  assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);assert.equal(mesh.material.depthWrite,false);
  assert.equal(mesh.geometry.attributes.position.count,60);
});

test('all five regions have distinct color/shape and particles keep clear of the runner corridor',()=>{
  const {effect,mesh}=setup(),colors=new Set(),shapes=new Set();
  const matrix=new T.Matrix4(),position=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3();
  for(let biome=0;biome<5;biome++){
    effect.update(biome*420+100,-biome*420-100,.04);assert.equal(mesh.visible,true);
    colors.add(mesh.material.color.getHex());
    for(let i=0;i<AMBIENCE_COUNT;i++){
      mesh.getMatrixAt(i,matrix);matrix.decompose(position,rotation,scale);
      assert(position.toArray().every(Number.isFinite));assert(scale.toArray().every(Number.isFinite));
      assert(Math.abs(position.x)>=7.3&&Math.abs(position.x)<=24.7);
      assert(position.y>=.79&&position.y<=17.81);assert(position.z>=-48.01&&position.z<=12.01);
      assert(scale.x>=0&&scale.x<.2);assert(scale.y>=0&&scale.y<.2);assert(scale.z>=0&&scale.z<.2);
      if(i===0)shapes.add(`${(scale.y/scale.x).toFixed(2)}:${(scale.z/scale.x).toFixed(2)}`);
    }
    assert.equal(mesh.position.z,-biome*420-100);
  }
  assert.equal(colors.size,5);assert(shapes.size>=4); // Snow and lights are both small round motes.
});

test('boundary fade hides the shape switch and repeats after the fifth region',()=>{
  for(let boundary=0;boundary<=2100;boundary+=420){
    assert.equal(ambienceFade(boundary),0);assert.equal(ambienceFade(boundary+10),.5);assert.equal(ambienceFade(boundary+20),1);
    if(boundary>0){assert.equal(ambienceFade(boundary-10),.5);assert.equal(ambienceFade(boundary-20),1);}
  }
  const {effect,mesh}=setup();effect.update(100,-100,0);const color=mesh.material.color.getHex();
  effect.update(420,-420,0);assert.equal(mesh.visible,false);assert.equal(mesh.material.opacity,0);
  effect.update(2200,-2200,0);assert.equal(mesh.material.color.getHex(),color);
});

test('animation reuses buffers across long runs and reset reproduces the initial pose',()=>{
  const {scene,effect,mesh}=setup();const geometry=mesh.geometry,material=mesh.material,array=mesh.instanceMatrix.array;
  effect.update(100,-100,.04);const initial=buffer(mesh);
  effect.update(100,-100,0);assert.deepEqual(buffer(mesh),initial);
  effect.update(100,-100,.04);assert.notDeepEqual(buffer(mesh),initial);
  for(let i=0;i<2500;i++)effect.update(i*24,-i*24,.04);
  assert.equal(mesh.geometry,geometry);assert.equal(mesh.material,material);assert.equal(mesh.instanceMatrix.array,array);
  assert.equal(scene.children.length,1);assert.equal(mesh.count,64);assert(buffer(mesh).every(Number.isFinite));
  effect.hide();assert.equal(mesh.visible,false);
  effect.reset();assert.equal(mesh.visible,false);effect.update(100,-100,.04);assert.deepEqual(buffer(mesh),initial);
});

test('entrypoint advances ambience only during running and reuses it across restarts',async()=>{
  const {readFile}=await import('node:fs/promises');
  const nodes=new Map(),events={};let tick;
  const element=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){},removeEventListener(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture(){return false;},setAttribute(){},hidden:true,style:{},classList:{toggle(){}},click(){return this.onclick?.();}});return nodes.get(id);};
  const originals=new Map();
  const globals={document:{hidden:false,querySelector:element,querySelectorAll:()=>[],addEventListener:(name,fn)=>events[name]=fn},localStorage:{getItem(){},setItem(){}},requestAnimationFrame:fn=>tick=fn,addEventListener(){},innerWidth:1200,innerHeight:800,devicePixelRatio:1};
  for(const [key,value]of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});}
  const moduleURL=new URL('../dist/game.js',import.meta.url),vendorURL=new URL('../dist/vendor/three.module.js',import.meta.url).href;
  const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const renderer=`export * from '${vendorURL}';export class WebGLRenderer {shadowMap={};setPixelRatio(){}setSize(){}render(){}}export class Clock {getDelta(){return .04;}}`;
  const source=(await readFile(moduleURL,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,path)=>`from '${path==='./vendor/three.module.js'?dataURL(renderer):new URL(path,moduleURL).href}'`);
  let game;
  try{
    game=await import(dataURL(source+`\nexport {end};export const particles=scene.getObjectByName('biome-ambience');export const advanceTo=value=>{distance=value;invul=1000;};export const cleanup=()=>clearTimeout(toast.timer);\n//# sourceURL=ambience-integration.js`));
    const mesh=game.particles,geometry=mesh.geometry,material=mesh.material,array=mesh.instanceMatrix.array;
    assert.equal(mesh.visible,false);element('#start').click();tick();assert.equal(mesh.visible,true);const initial=buffer(mesh);
    element('#pause').click();const paused=buffer(mesh),opacity=material.opacity;
    for(let i=0;i<5;i++)tick();assert.deepEqual(buffer(mesh),paused);assert.equal(material.opacity,opacity);
    element('#pause').click();for(let i=0;i<76;i++)tick();assert.notDeepEqual(buffer(mesh),paused);
    element('#book').click();const book=buffer(mesh);tick();assert.deepEqual(buffer(mesh),book);element('#close').click();for(let i=0;i<76;i++)tick();assert.notDeepEqual(buffer(mesh),book);
    const colors=new Set();for(let biome=0;biome<5;biome++){game.advanceTo(biome*420+100);tick();colors.add(material.color.getHex());assert.equal(mesh.visible,true);}
    assert.equal(colors.size,5);
    document.hidden=true;events.visibilitychange();const hidden=buffer(mesh);tick();assert.deepEqual(buffer(mesh),hidden);
    document.hidden=false;events.visibilitychange();element('#pause').click();for(let i=0;i<76;i++)tick();assert.notDeepEqual(buffer(mesh),hidden);
    game.end();tick();assert.equal(mesh.visible,false);
    for(let i=0;i<10;i++){element('#start').click();tick();assert.deepEqual(buffer(mesh),initial);}
    assert.equal(mesh.geometry,geometry);assert.equal(mesh.material,material);assert.equal(mesh.instanceMatrix.array,array);assert.equal(mesh.count,64);
  }finally{
    game?.cleanup();
    for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
