import test from 'node:test';
import assert from 'node:assert/strict';
import {createGraphicsQuality,GRAPHICS_STORAGE_KEY} from '../dist/graphics-quality.js';
const renderer=()=>({ratio:0,ratios:[],width:800,height:600,shadowMap:{enabled:true},setPixelRatio(value){this.ratio=value;this.ratios.push(value);}});

test('detailed default preserves the old ratio cap and low preference disables shadow rendering',()=>{
  assert.equal(GRAPHICS_STORAGE_KEY,'dooms-day-graphics-v1');
  for(const saved of [null,'high','unknown','low']){
    const r=renderer();let writes=0;
    const quality=createGraphicsQuality(r,{read:()=>saved,write:()=>writes++,getDpr:()=>3});
    const low=saved==='low';assert.equal(quality.mode,low?'low':'high');assert.equal(r.ratio,low?1:1.6);assert.equal(r.shadowMap.enabled,!low);assert.equal(writes,0);
  }
});

test('switching modes applies immediately and restores detailed shadows without changing logical size',()=>{
  const r=renderer(),saved=[];
  const quality=createGraphicsQuality(r,{read:()=>null,write:mode=>saved.push(mode),getDpr:()=>2});
  r.shadowMap.needsUpdate=false;
  assert.equal(quality.toggle(),'low');assert.equal(r.ratio,1);assert.equal(r.shadowMap.enabled,false);assert.equal(r.shadowMap.needsUpdate,true);
  r.shadowMap.needsUpdate=false;
  assert.equal(quality.toggle(),'high');assert.equal(r.ratio,1.6);assert.equal(r.shadowMap.enabled,true);assert.equal(r.shadowMap.needsUpdate,true);
  assert.deepEqual(saved,['low','high']);assert.equal(r.width,800);assert.equal(r.height,600);
  for(let i=0;i<100;i++)quality.toggle();assert.equal(quality.mode,'high');assert.equal(r.ratio,1.6);
});

test('refresh adapts to changed display density without redundant resize calls or storage writes',()=>{
  const r=renderer();let dpr=1,writes=0;
  const quality=createGraphicsQuality(r,{read:()=>null,write:()=>writes++,getDpr:()=>dpr});
  quality.refresh();assert.deepEqual(r.ratios,[1]);dpr=2;quality.refresh();assert.deepEqual(r.ratios,[1,1.6]);
  quality.toggle();assert.equal(r.ratio,1);dpr=.8;quality.refresh();assert.equal(r.ratio,.8);quality.refresh();
  assert.deepEqual(r.ratios,[1,1.6,1,.8]);assert.equal(writes,1);
});

test('invalid display ratios safely fall back to one',()=>{
  for(const dpr of [undefined,NaN,Infinity,-1,0,'2']){
    const r=renderer(),quality=createGraphicsQuality(r,{read:()=>null,write(){},getDpr:()=>dpr});
    assert.equal(r.ratio,1);quality.toggle();assert.equal(r.ratio,1);
  }
});

test('blocked storage keeps a working session-only preference',()=>{
  const r=renderer(),quality=createGraphicsQuality(r,{read:()=>{throw Error('blocked');},write:()=>{throw Error('quota');},getDpr:()=>2});
  assert.equal(quality.mode,'high');assert.doesNotThrow(()=>quality.toggle());assert.equal(quality.mode,'low');assert.equal(r.shadowMap.enabled,false);
});

test('game entrypoint restores and toggles quality without resetting run, pause or progression',async()=>{
  const {readFile}=await import('node:fs/promises');
  const nodes=new Map(),events={},saved=new Map([[GRAPHICS_STORAGE_KEY,'low']]);let tick;
  const element=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){},removeEventListener(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture(){return false;},setAttribute(){},hidden:true,attributes:{},style:{},classList:{toggle(){}},click(){return this.onclick?.();},setAttribute(name,value){this.attributes[name]=value;}});return nodes.get(id);};
  const originals=new Map();
  const globals={document:{hidden:false,querySelector:element,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)},requestAnimationFrame:fn=>tick=fn,addEventListener:(name,fn)=>events[name]=fn,innerWidth:1200,innerHeight:800,devicePixelRatio:3};
  for(const [key,value]of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});}
  const moduleURL=new URL('../dist/game.js',import.meta.url),vendorURL=new URL('../dist/vendor/three.module.js',import.meta.url).href;
  const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const stub=`export * from '${vendorURL}';export class WebGLRenderer {shadowMap={};setPixelRatio(value){this.ratio=value;}setSize(w,h){this.width=w;this.height=h;}render(){}}export class Clock {getDelta(){return .04;}}`;
  const source=(await readFile(moduleURL,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,path)=>`from '${path==='./vendor/three.module.js'?dataURL(stub):new URL(path,moduleURL).href}'`);
  const probe=`\nexport {renderer};export const snapshot=()=>({state,distance,hp,shards,jumpElapsed:jumpController.elapsed,runs:save.runs});export const cleanup=()=>clearTimeout(toast.timer);\n//# sourceURL=graphics-integration.js`;
  let game,reloaded;
  try{
    game=await import(dataURL(source+probe));const button=element('#quality');
    assert.equal(button.textContent,'Kímélő');assert.equal(button.attributes['aria-pressed'],'true');assert.equal(game.renderer.ratio,1);assert.equal(game.renderer.shadowMap.enabled,false);
    element('#start').click();tick();const run=game.snapshot(),progress=saved.get('dooms-day-v1');
    button.click();assert.deepEqual(game.snapshot(),run);assert.equal(saved.get('dooms-day-v1'),progress);
    assert.equal(game.renderer.ratio,1.6);assert.equal(game.renderer.shadowMap.enabled,true);assert.equal(saved.get(GRAPHICS_STORAGE_KEY),'high');assert.equal(button.attributes['aria-pressed'],'false');
    element('#pause').click();const pause=game.snapshot();button.click();assert.deepEqual(game.snapshot(),pause);tick();assert.deepEqual(game.snapshot(),pause);
    let stopped=false;button.onkeydown({code:'Space',stopPropagation(){stopped=true;}});assert.equal(stopped,true);
    globalThis.devicePixelRatio=.8;events.resize();assert.equal(game.renderer.ratio,.8);assert.equal(game.renderer.width,1200);assert.equal(game.renderer.height,800);
    game.cleanup();reloaded=await import(dataURL(source+probe+'\n// reload'));
    assert.equal(element('#quality').textContent,'Kímélő');assert.equal(reloaded.renderer.ratio,.8);assert.equal(reloaded.renderer.shadowMap.enabled,false);
  }finally{
    game?.cleanup();reloaded?.cleanup();
    for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});
