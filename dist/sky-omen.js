import * as T from './vendor/three.module.js';
import { BIOME_LENGTH } from './biome-scenery.js';

// A cosmetic prophecy landmark: coverage stops increasing after five regions.
export function omenProgress(distance) {
  return Math.max(0,Math.min(1,Number.isFinite(distance)?distance/(BIOME_LENGTH*5):0));
}

export function createSkyOmen(scene) {
  const root=new T.Group();root.name='sky-omen';scene.add(root);
  const make=(geometry,color,order,z,transparent=false)=>{
    const material=new T.MeshBasicMaterial({color,fog:false,toneMapped:false,depthWrite:false,transparent});
    const node=new T.Mesh(geometry,material);node.renderOrder=order;node.position.z=z;root.add(node);return node;
  };
  const sun=make(new T.CircleGeometry(9.5,64),'#ffd38b',1,0);
  const shadow=make(new T.CircleGeometry(9.8,64),'#191a2d',2,.06);
  const corona=make(new T.RingGeometry(10.3,11.3,64),'#bd9cff',3,.09,true);
  sun.name='omen-sun';shadow.name='omen-shadow';corona.name='omen-corona';
  const gold=new T.Color('#ffd38b'),ember=new T.Color('#f09773');
  let elapsed=0;
  function update(distance,dt) {
    elapsed+=Math.max(0,Math.min(.04,dt));
    const progress=omenProgress(distance);
    shadow.position.x=14-progress*12;
    sun.material.color.copy(gold).lerp(ember,progress);
    corona.material.opacity=(.2+progress*.3)*(1+Math.sin(elapsed*1.4)*.08);
    corona.rotation.z=elapsed*.04;
    corona.scale.setScalar(1+Math.sin(elapsed*.9)*.015);
  }
  update(0,0);
  return {
    update,
    reset(){elapsed=0;update(0,0);},
    place(camera){
      // Fixed angular size in the sky; world depth still lets nearer mountains
      // occlude it. Keep the discs inside narrow portrait viewports as well.
      camera.updateWorldMatrix(true,false);
      root.position.set(-18,75,-220).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(root.quaternion);
    }
  };
}
