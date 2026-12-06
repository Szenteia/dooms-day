import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('combined systems stream through two world cycles, pause safely and restart without losing banked rewards',async()=>{
  const nodes=new Map(),events={},saved=new Map();let tick;
  const element=id=>{
    if(!nodes.has(id))nodes.set(id,{hidden:true,style:{},classList:{toggle(){}},addEventListener(){},removeEventListener(){},setAttribute(){},click(){return this.onclick?.();}});
    return nodes.get(id);
  };
  const globals={document:{hidden:false,querySelector:element,querySelectorAll:()=>[],addEventListener:(name,fn)=>events[name]=fn},localStorage:{getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)},requestAnimationFrame:fn=>tick=fn,addEventListener(){},innerWidth:390,innerHeight:844,devicePixelRatio:2};
  const originals=new Map();
  for(const [key,value]of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});}
  const url=new URL('../dist/game.js',import.meta.url),vendor=new URL('../dist/vendor/three.module.js',import.meta.url).href;
  const data=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const renderer=`export * from '${vendor}';export class WebGLRenderer {shadowMap={};setPixelRatio(){}setSize(){}render(){}}export class Clock {getDelta(){return .04;}}`;
  const source=(await readFile(url,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,path)=>`from '${path==='./vendor/three.module.js'?data(renderer):new URL(path,url).href}'`);
  const probe=`\nexport {jump,move,hit,end,scene,camera,hero};
    export const protect=()=>invul=10000;
    export const snapshot=()=>({state,distance,hp,shards,phase:stridePhase,biome:biomeIndex,chunks:chunks.length,objects:objects.length,air:airShards.count});
    export const cleanup=()=>clearTimeout(toast.timer);\n//# sourceURL=combined-run.js`;
  let game;
  try{
    game=await import(data(source+probe));element('#start').click();game.protect();
    const biomes=new Set();
    for(let i=0;i<6500;i++){
      if(i%90===0)game.jump();if(i%18===0)game.hit();
      tick();const s=game.snapshot();biomes.add(s.biome);
      assert.equal(s.state,'run');assert(s.chunks<=13);assert(s.objects<=190);assert(s.air<=72);
      if(i%250===0){
        game.scene.traverse(n=>assert([...n.position.toArray(),...n.scale.toArray(),...n.quaternion.toArray()].every(Number.isFinite),n.name));
        assert(game.camera.position.toArray().every(Number.isFinite));
      }
    }
    assert.equal(biomes.size,5);assert(game.snapshot().distance>4200);
    const before=game.snapshot();element('#book').click();const paused=game.snapshot();
    assert.equal(paused.state,'pause');assert.equal(element('#backup-restore').disabled,true);
    for(let i=0;i<20;i++){game.jump();game.hit();tick();}assert.deepEqual(game.snapshot(),paused);
    element('#close').click();assert.equal(game.snapshot().state,'resume');
    for(let i=0;i<30;i++)tick();assert.equal(game.snapshot().distance,before.distance);
    document.hidden=true;events.visibilitychange();tick();assert.equal(game.snapshot().state,'pause');
    document.hidden=false;element('#pause').click();for(let i=0;i<76;i++)tick();assert(game.snapshot().distance>before.distance);
    game.end();const banked=JSON.parse(saved.get('dooms-day-v1'));assert.equal(banked.shards,game.snapshot().shards);
    assert(banked.best>=4200);element('#start').click();tick();
    assert.equal(game.snapshot().shards,0);assert(game.snapshot().distance<1);assert.equal(JSON.parse(saved.get('dooms-day-v1')).shards,banked.shards);
    assert.equal(game.snapshot().biome,0);assert.equal(game.hero.visible,true);
  }finally{
    game?.cleanup();for(const [key,d]of originals){if(d)Object.defineProperty(globalThis,key,d);else delete globalThis[key];}
  }
});
