import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {createSkyOmen,omenProgress} from '../dist/sky-omen.js';
const setup=()=>{const scene=new T.Scene(),omen=createSkyOmen(scene);return {scene,omen,root:scene.getObjectByName('sky-omen')};};
const appearance=root=>root.children.map(n=>({position:n.position.toArray(),quaternion:n.quaternion.toArray(),scale:n.scale.toArray(),color:n.material.color.getHex(),opacity:n.material.opacity}));

test('prophecy coverage progresses over five regions and saturates without ending the run',()=>{
  assert.equal(omenProgress(0),0);assert.equal(omenProgress(420),.2);assert.equal(omenProgress(1050),.5);assert.equal(omenProgress(2100),1);assert.equal(omenProgress(50000),1);
  for(const value of [-1,NaN,Infinity,undefined])assert.equal(omenProgress(value),0);
  const {omen,root}=setup(),shadow=root.getObjectByName('omen-shadow'),sun=root.getObjectByName('omen-sun');
  const startColor=sun.material.color.getHex();let last=shadow.position.x;
  for(let distance=0;distance<=2100;distance+=100){omen.update(distance,0);assert(shadow.position.x<=last);last=shadow.position.x;}
  assert.notEqual(sun.material.color.getHex(),startColor);omen.update(2100,0);assert.equal(shadow.position.x,2);omen.update(50000,0);assert.equal(shadow.position.x,2);
});

test('three unlit meshes preserve world depth testing without lights, shadows, fog or depth writes',()=>{
  const {scene,root}=setup();assert.equal(scene.children.length,1);assert.equal(root.children.length,3);
  for(const mesh of root.children){assert.equal(mesh.isMesh,true);assert.equal(mesh.material.isMeshBasicMaterial,true);assert.equal(mesh.material.depthTest,true);assert.equal(mesh.material.depthWrite,false);assert.equal(mesh.material.fog,false);assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);}
  assert(root.getObjectByName('omen-shadow').position.z>root.getObjectByName('omen-sun').position.z);
  assert.equal(root.getObjectByName('omen-corona').material.transparent,true);
});

test('visuals reuse assets across long animation and reset to the original appearance',()=>{
  const {scene,omen,root}=setup(),initial=appearance(root),nodes=[...root.children],geometries=nodes.map(n=>n.geometry),materials=nodes.map(n=>n.material);
  omen.update(0,0);assert.deepEqual(appearance(root),initial);
  omen.update(0,.04);assert.notDeepEqual(appearance(root),initial);
  for(let i=0;i<5000;i++)omen.update(i*10,.04);
  assert.deepEqual(root.children,nodes);assert.deepEqual(nodes.map(n=>n.geometry),geometries);assert.deepEqual(nodes.map(n=>n.material),materials);assert.equal(scene.children.length,1);
  assert(appearance(root).flatMap(n=>[...n.position,...n.quaternion,...n.scale,n.opacity]).every(Number.isFinite));
  omen.reset();assert.deepEqual(appearance(root),initial);
});

test('complete disc geometry projects inside desktop and portrait menu/run viewports',()=>{
  const {omen,root}=setup();const point=new T.Vector3();
  for(const aspect of [16/9,390/844,320/900])for(const menu of [false,true])for(const distance of [0,2100]){
    const camera=new T.PerspectiveCamera(52,aspect,.1,500);
    if(menu){camera.position.set(16,9,25);camera.lookAt(0,2,-23);}else{camera.position.set(0,6.8,12);camera.lookAt(0,1.7,-15);}
    omen.update(distance,0);omen.place(camera);root.updateWorldMatrix(true,true);
    for(const mesh of root.children){const p=mesh.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).project(camera);
        assert(Math.abs(point.x)<1&&Math.abs(point.y)<1&&Math.abs(point.z)<1,`clipped ${aspect} ${menu} ${mesh.name}`);
      }
    }
  }
});

test('game freezes omen animation in pause/book/game over and reuses it on restart',async()=>{
  const {readFile}=await import('node:fs/promises');
  const nodes=new Map();let tick;
  const element=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){},removeEventListener(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture(){return false;},setAttribute(){},hidden:true,style:{},classList:{toggle(){}},click(){return this.onclick?.();}});return nodes.get(id);};
  const originals=new Map();
  const globals={document:{hidden:false,querySelector:element,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem(){},setItem(){}},requestAnimationFrame:fn=>tick=fn,addEventListener(){},innerWidth:1200,innerHeight:800,devicePixelRatio:1};
  for(const [key,value]of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});}
  const moduleURL=new URL('../dist/game.js',import.meta.url),vendorURL=new URL('../dist/vendor/three.module.js',import.meta.url).href;
  const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const stub=`export * from '${vendorURL}';export class WebGLRenderer {shadowMap={};setPixelRatio(){}setSize(){}render(){}}export class Clock {getDelta(){return .04;}}`;
  const source=(await readFile(moduleURL,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,path)=>`from '${path==='./vendor/three.module.js'?dataURL(stub):new URL(path,moduleURL).href}'`);
  const probe=`\nexport {end};export const omenRoot=scene.getObjectByName('sky-omen');export const advanceTo=value=>{distance=value;invul=1000;};export const cleanup=()=>clearTimeout(toast.timer);\n//# sourceURL=omen-integration.js`;
  let game;
  try{
    game=await import(dataURL(source+probe));const root=game.omenRoot,meshes=[...root.children];
    const menu=appearance(root);tick();assert.deepEqual(appearance(root),menu);
    element('#start').click();tick();const initial=appearance(root);
    element('#pause').click();for(let i=0;i<5;i++)tick();assert.deepEqual(appearance(root),initial);
    element('#pause').click();for(let i=0;i<76;i++)tick();assert.notDeepEqual(appearance(root),initial);
    element('#book').click();const book=appearance(root);tick();assert.deepEqual(appearance(root),book);element('#close').click();for(let i=0;i<76;i++)tick();
    game.advanceTo(2100);tick();assert.equal(root.getObjectByName('omen-shadow').position.x,2);
    game.end();const over=appearance(root);tick();assert.deepEqual(appearance(root),over);
    element('#start').click();tick();assert.deepEqual(appearance(root),initial);assert.deepEqual(root.children,meshes);
  }finally{
    game?.cleanup();
    for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
