import test from 'node:test';
import assert from 'node:assert/strict';
import {touchesObstacle,touchesObstacleDuringStep,jumpHeight} from '../dist/movement.js';
const bounds=(height=1.25)=>({min:{x:-.1,y:0,z:-.05},max:{x:.1,y:height,z:.05}});
const from=(jumpElapsed=1)=>({x:0,z:.6,jumpElapsed});
const to={x:0,z:-.36};

test('a thin obstacle crossed entirely in a 24 m/s, 40 ms step cannot be tunneled through',()=>{
  const box=bounds();
  assert.equal(touchesObstacle(box,0,.6,0),false);
  assert.equal(touchesObstacle(box,0,-.36,0),false);
  assert.equal(touchesObstacleDuringStep(box,from(),to,.04),true);
});

test('jump clearance uses the parabola during overlap, including takeoff, descent and landing',()=>{
  assert.equal(touchesObstacleDuringStep(bounds(),from(.45),to,.04),false);
  assert.equal(touchesObstacleDuringStep(bounds(2.9),from(.45),to,.04),true);
  // The same step's end is clear in both cases, but an earlier takeoff is needed at entry.
  assert.equal(touchesObstacleDuringStep(bounds(),from(.1),to,.2),true);
  assert.equal(touchesObstacleDuringStep(bounds(),from(.13),to,.2),false);
  // Landing after the object has already been cleared must not create a phantom hit.
  assert(jumpHeight(.85)<1.25);
  assert.equal(touchesObstacleDuringStep(bounds(),{x:0,z:.28,jumpElapsed:.65},{x:0,z:-.68},.2),false);
  assert.equal(touchesObstacleDuringStep(bounds(),from(.82),to,.2),true);
  // Landing halfway through the frame: later overlap happens with feet on the ground.
  assert.equal(touchesObstacleDuringStep(bounds(.02),{x:0,z:.9,jumpElapsed:.98},{x:0,z:-.06},.04),true);
});

test('side misses, tangencies and diagonal time intervals stay non-colliding; stationary overlap remains compatible',()=>{
  assert.equal(touchesObstacleDuringStep(bounds(),{x:3,z:.6,jumpElapsed:1},{x:3,z:-.36},.04),false);
  assert.equal(touchesObstacleDuringStep(bounds(),{x:-2,z:-1,jumpElapsed:1},{x:2,z:3},.04),false);
  const corner={min:{x:-.22,z:-.26},max:{x:.22,z:.26,y:1}};
  assert.equal(touchesObstacleDuringStep(corner,{x:-1,z:0,jumpElapsed:1},{x:0,z:1},.04),false);
  for(const x of [-1,0,1])for(const z of [-1,0,1])for(const elapsed of [0,.2,.5,.8,1]){
    assert.equal(touchesObstacleDuringStep(bounds(),{x,z,jumpElapsed:elapsed},{x,z},0),touchesObstacle(bounds(),x,z,jumpHeight(elapsed)));
  }
});

test('one full movement step agrees with forty smaller steps across 500 reproducible trajectories',()=>{
  let seed=12345;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<500;i++){
    const box=bounds(.1+random()*2.9),a={x:random()*2-1,z:random()*2-1,jumpElapsed:random()},b={x:random()*2-1,z:random()*2-1},dt=.04;
    const full=touchesObstacleDuringStep(box,a,b,dt);let split=false;
    for(let k=0;k<40;k++){
      const t=k/40,u=(k+1)/40;
      const start={x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,jumpElapsed:a.jumpElapsed+dt*t};
      const end={x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u};
      split ||= touchesObstacleDuringStep(box,start,end,dt/40);
    }
    assert.equal(full,split,`trajectory ${i}`);
  }
});

test('real game damages a crossed thin obstacle once, clears low ones while jumping and retains tall collisions',async()=>{
  const {readFile}=await import('node:fs/promises');
  const nodes=new Map();let tick;
  const element=id=>{if(!nodes.has(id))nodes.set(id,{addEventListener(){},removeEventListener(){},setPointerCapture(){},releasePointerCapture(){},hasPointerCapture(){return false;},setAttribute(){},hidden:true,style:{},classList:{toggle(){}},click(){return this.onclick?.();}});return nodes.get(id);};
  const originals=new Map();
  const globals={document:{hidden:false,querySelector:element,querySelectorAll:()=>[],addEventListener(){}},localStorage:{getItem(){},setItem(){}},requestAnimationFrame:fn=>tick=fn,addEventListener(){},innerWidth:1200,innerHeight:800,devicePixelRatio:1};
  for(const [key,value]of Object.entries(globals)){originals.set(key,Object.getOwnPropertyDescriptor(globalThis,key));Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});}
  const moduleURL=new URL('../dist/game.js',import.meta.url),vendorURL=new URL('../dist/vendor/three.module.js',import.meta.url).href;
  const dataURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
  const renderer=`export * from '${vendorURL}';export class WebGLRenderer {shadowMap={};setPixelRatio(){}setSize(){}render(){}}export class Clock {getDelta(){return .04;}}`;
  const source=(await readFile(moduleURL,'utf8')).replace(/from '(\.\/[^']+)'/g,(_,path)=>`from '${path==='./vendor/three.module.js'?dataURL(renderer):new URL(path,moduleURL).href}'`);
  const probe=`\nexport const prepare=(height,elapsed=1)=>{
    distance=2400;speed=24;lane=x=0;jumpController.reset();if(elapsed<1){jumpController.request();jumpController.update(elapsed);}jumpY=jumpController.height;hero.position.set(0,jumpY,-distance);
    // Isolate a thin test obstacle; procedural chunks continue through the real loop.
    nextChunk=100;objects=[];
    const g=new T.Group();scene.add(g);g.position.z=-distance-.48;
    mesh('box','#aa7654',0,height/2,0,.2,height,.02,g);
    const o={g,kind:'rock',x:0,z:g.position.z,bounds:new T.Box3().setFromObject(g),done:false,type:0};objects.push(o);return o;
  };export const snapshot=()=>({hp,shards,state,distance});export const cleanup=()=>clearTimeout(toast.timer);\n//# sourceURL=sweep-integration.js`;
  let game;
  try{
    game=await import(dataURL(source+probe));element('#start').click();
    const thin=game.prepare(1.25);element('#pause').click();tick();assert.equal(thin.done,false);assert.equal(game.snapshot().hp,3);
    element('#pause').click();for(let i=0;i<76;i++)tick();assert.equal(thin.done,true);assert.equal(game.snapshot().hp,2);assert.equal(game.snapshot().shards,0);
    tick();assert.equal(game.snapshot().hp,2);
    element('#start').click();const low=game.prepare(1.25,.45);tick();assert.equal(low.done,false);assert.equal(game.snapshot().hp,3);
    element('#start').click();const tall=game.prepare(2.9,.45);tick();assert.equal(tall.done,true);assert.equal(game.snapshot().hp,2);
    element('#start').click();tick();assert.equal(game.snapshot().hp,3);assert(game.snapshot().distance<1); // No stale previous-run sweep.
  }finally{
    game?.cleanup();
    for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];}
  }
});


test('buffered landing starts a new parabola without phantom ground collisions', async()=>{
  const {createJumpController}=await import('../dist/movement.js');
  const jump=createJumpController();jump.request();jump.update(.98);jump.request();
  const from={x:0,z:0,jumpElapsed:jump.elapsed,jumpRestartAt:jump.nextJumpDelay};
  const to={x:0,z:-1};
  const late={min:{x:-1,y:0,z:-1},max:{x:1,y:.05,z:-.99}};
  assert.equal(touchesObstacleDuringStep(late,from,to,.04),false);
  const landing={min:{x:-1,y:0,z:-.51},max:{x:1,y:.05,z:-.49}};
  assert.equal(touchesObstacleDuringStep(landing,from,to,.04),true);
  jump.update(.04);assert(Math.abs(jump.elapsed-.02)<1e-10);assert(jump.airborne);
});

test('swept gate lintel checks head height including an apex between endpoints',()=>{
  const lintel={min:{x:-3,y:3.25,z:-.7},max:{x:3,y:4.05,z:-.3}};
  const to={x:0,z:-1};
  assert.equal(touchesObstacleDuringStep(lintel,{x:0,z:0,jumpElapsed:1},to,.04,2.9),false);
  assert.equal(touchesObstacleDuringStep(lintel,{x:0,z:0,jumpElapsed:.45},to,.04,2.9),true);
  const high={min:{x:-3,y:5.1,z:-2},max:{x:3,y:6,z:2}};
  assert.equal(touchesObstacleDuringStep(high,{x:0,z:0,jumpElapsed:.4},to,.2,2.9),true);
});
