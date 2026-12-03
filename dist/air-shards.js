import * as T from './vendor/three.module.js';

export const AIR_SHARD_CAPACITY = 72;
const RADIUS = .7;
// Test the player's chest segment, so fast frames cannot skip a small pickup.
export function crossesAirShard(from, to, x, y, z) {
  const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z;
  const length=dx*dx+dy*dy+dz*dz;
  const t=length ? Math.max(0,Math.min(1,((x-from.x)*dx+(y-from.y)*dy+(z-from.z)*dz)/length)) : 0;
  const ex=from.x+dx*t-x,ey=from.y+dy*t-y,ez=from.z+dz*t-z;
  return ex*ex+ey*ey+ez*ez <= RADIUS*RADIUS;
}

export function createAirShards(scene) {
  const geometry=new T.OctahedronGeometry(.22,0);
  const material=new T.MeshStandardMaterial({color:'#ffd575',emissive:'#ce8d35',emissiveIntensity:.75,metalness:.3,roughness:.3});
  const mesh=new T.InstancedMesh(geometry,material,AIR_SHARD_CAPACITY);
  mesh.name='air-shards';mesh.frustumCulled=false;mesh.visible=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
  const active=new Uint8Array(AIR_SHARD_CAPACITY);
  const xs=new Float64Array(AIR_SHARD_CAPACITY),ys=new Float64Array(AIR_SHARD_CAPACITY),zs=new Float64Array(AIR_SHARD_CAPACITY);
  const dummy=new T.Object3D();
  let count=0,cursor=0,elapsed=0;
  return {
    get count(){return count;},
    clear(){active.fill(0);count=cursor=elapsed=0;mesh.visible=false;},
    hide(){mesh.visible=false;},
    addArc(x,z,speed){
      if(AIR_SHARD_CAPACITY-count<3)return false;
      const spacing=Math.max(4,Math.min(8,speed/3));
      for(let j=-1;j<=1;j++){
        while(active[cursor])cursor=(cursor+1)%AIR_SHARD_CAPACITY;
        active[cursor]=1;xs[cursor]=x;ys[cursor]=j===0?3.5:2.8;zs[cursor]=z-j*spacing;
        count++;cursor=(cursor+1)%AIR_SHARD_CAPACITY;
      }
      return true;
    },
    update(from,to,dt){
      elapsed+=Math.max(0,Math.min(.04,dt));
      let gained=0;
      for(let i=0;i<AIR_SHARD_CAPACITY;i++){
        const y=ys[i]+Math.sin(elapsed*3+i*.7)*.08;
        if(active[i]){
          if(zs[i]>to.z+70){active[i]=0;count--;}
          else if(crossesAirShard(from,to,xs[i],y,zs[i])){active[i]=0;count--;gained++;}
        }
        dummy.position.set(xs[i],y,zs[i]);dummy.rotation.set(.2,elapsed*2+i*.4,.15);
        dummy.scale.setScalar(active[i]?1:0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;mesh.visible=count>0;
      return gained;
    }
  };
}
