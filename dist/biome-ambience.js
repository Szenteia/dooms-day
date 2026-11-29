import * as T from './vendor/three.module.js';
import { BIOME_LENGTH, biomeAt } from './biome-scenery.js';

export const AMBIENCE_COUNT = 64;
const profiles = [
  {color:'#ffd398',x:.065,y:.045,z:.045,height:7,fall:-.1,drift:1.3,opacity:.5}, // desert dust
  {color:'#f1f8ff',x:.09,y:.09,z:.09,height:17,fall:1.2,drift:.7,opacity:.8}, // alpine snow
  {color:'#ffd1be',x:.14,y:.035,z:.08,height:10,fall:.3,drift:.8,opacity:.7}, // meadow petals
  {color:'#b4ffe2',x:.065,y:.065,z:.065,height:5,fall:-.08,drift:.2,opacity:.85}, // lake lights
  {color:'#dbceff',x:.055,y:.15,z:.055,height:12,fall:.13,drift:.5,opacity:.65} // crystal motes
];
const wrap = (value,range) => ((value % range) + range) % range;
export function ambienceFade(distance) {
  const progress = wrap(Math.max(0,distance), BIOME_LENGTH);
  return Math.max(0,Math.min(1,progress / 20,(BIOME_LENGTH - progress) / 20));
}

// One instanced draw, shared geometry/material, fixed storage and no frame-time model allocation.
export function createBiomeAmbience(scene) {
  const geometry = new T.IcosahedronGeometry(1,0);
  const material = new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,toneMapped:false});
  const mesh = new T.InstancedMesh(geometry,material,AMBIENCE_COUNT);
  mesh.name = 'biome-ambience';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const dummy = new T.Object3D();
  const seeds = new Float32Array(AMBIENCE_COUNT * 4);
  let seed = 0x6d2b79f5;
  for (let i=0;i<seeds.length;i++) {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  let elapsed = 0, mode = -1;
  return {
    reset() { elapsed=0;mode=-1;material.opacity=0;mesh.visible=false; },
    hide() { mesh.visible=false; },
    update(distance,heroZ,dt) {
      elapsed += Math.max(0,Math.min(.04,dt));
      const next = biomeAt(distance), profile = profiles[next];
      if (next !== mode) { material.color.set(profile.color);mode=next; }
      material.opacity = profile.opacity * ambienceFade(distance);
      mesh.position.z = heroZ;
      for (let i=0;i<AMBIENCE_COUNT;i++) {
        const a=seeds[i*4], b=seeds[i*4+1], c=seeds[i*4+2], d=seeds[i*4+3];
        const phase=elapsed * (.4+d) + a * Math.PI * 2;
        const z=-48 + wrap(c * 60 + elapsed * profile.drift,60);
        const edge=Math.max(0,Math.min(1,(z+48)/4,(12-z)/4));
        const size=(.7+d*.6)*edge;
        dummy.position.set((i%2?1:-1)*(8+a*16+Math.sin(phase)*.6),
          .8+wrap(b*profile.height-elapsed*profile.fall*(.7+c*.6),profile.height),z);
        dummy.rotation.set(phase*.6,phase,phase*.4);
        dummy.scale.set(profile.x*size,profile.y*size,profile.z*size);
        dummy.updateMatrix();
        mesh.setMatrixAt(i,dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
      mesh.visible=material.opacity>0;
    }
  };
}
