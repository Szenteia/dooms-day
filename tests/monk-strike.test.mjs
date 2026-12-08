import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Mesh, MeshBasicMaterial, Scene } from '../dist/vendor/three.module.js';
import { createMonk } from '../dist/monk.js';
import { createJumpController, jumpHeight, JUMP_DURATION } from '../dist/movement.js';

function monk() {
  const geometry = new BoxGeometry();
  const material = new MeshBasicMaterial();
  return createMonk(new Scene(), (_shape, _color, x, y, z, sx, sy, sz, parent) => {
    const part = new Mesh(geometry, material);
    part.position.set(x, y, z);
    part.scale.set(sx, sy, sz);
    parent.add(part);
    return part;
  });
}

function poseSnapshot(root) {
  const snapshot = [];
  root.traverse(node => {
    if (node.name !== 'Staff swing arc') snapshot.push(...node.rotation.toArray().slice(0, 3));
  });
  return snapshot;
}

test('a strike twists the body and staff, then blends back into running without a snap', () => {
  const { root, pose } = monk();
  const staff = root.getObjectByName('Monk staff');
  const torso = root.children[0];
  const run = {phase: 1.2, speed: 18, steering: .4};
  pose(run);
  const baseline = poseSnapshot(root);
  pose({...run, attack: .5});
  assert.ok(torso.rotation.y < -.4);
  assert.ok(staff.rotation.x < -.6);
  assert.ok(Math.abs(torso.rotation.z + .08) < 1e-10);
  pose({...run, attack: .001});
  const ending = poseSnapshot(root);
  assert.ok(ending.every((angle, i) => Math.abs(angle - baseline[i]) < .0001));
  pose(run);
  assert.deepEqual(poseSnapshot(root), baseline);
  assert.equal(root.getObjectByName('Staff swing arc').visible, false);
});

test('the swing reuses one arc and pose sampling is stable during jumps and pause', () => {
  const { root, pose } = monk();
  const arc = root.getObjectByName('Staff swing arc');
  const geometry = arc.geometry;
  const material = arc.material;
  const jump = {phase: 2, speed: 12, airborne: true, attack: .5};
  pose(jump);
  const snapshot = poseSnapshot(root);
  root.updateMatrixWorld(true);
  const boundsBefore = arc.matrixWorld.toArray();
  pose(jump);
  assert.deepEqual(poseSnapshot(root), snapshot);
  root.updateMatrixWorld(true);
  assert.deepEqual(arc.matrixWorld.toArray(), boundsBefore);
  assert.equal(arc.material.opacity, .5);
  for (let i = 0; i < 1000; i++) pose({...jump, attack: (i % 100) / 100});
  assert.equal(arc.geometry, geometry);
  assert.equal(arc.material, material);
  assert.equal(root.children.filter(node => node.name === 'Staff swing arc').length, 1);
  pose({ ...jump, attack: 0 });
  const airborne = poseSnapshot(root);
  pose({ ...jump, attack: 1 });
  assert.ok(poseSnapshot(root).every((angle, i) => Math.abs(angle - airborne[i]) < 1e-10));
});

test('jump pose tucks on ascent and extends both legs before touchdown', () => {
  const { root, pose } = monk();
  const input = {phase: 1.2, speed: 18, airborne: true};
  pose({...input, jumpProgress: .3});
  const ascent = [-1, 1].map(side => root.getObjectByName(`Monk knee ${side}`).rotation.x);
  pose({...input, jumpProgress: .85});
  for (const [i, side] of [-1, 1].entries()) {
    assert.ok(root.getObjectByName(`Monk knee ${side}`).rotation.x > ascent[i] + .7);
    assert.ok(root.getObjectByName(`Monk hip ${side}`).rotation.x < .2);
  }
});

test('takeoff and touchdown match the ground pose without a joint snap', () => {
  const {root, pose} = monk();
  const input = {phase: 2, speed: 22, steering: -.5, attack: .4};
  for (const [progress, landing] of [[0, 0], [1, 1]]) {
    pose({...input, landing});
    const grounded = poseSnapshot(root);
    const groundY = root.children[0].position.y;
    pose({...input, airborne: true, jumpProgress: progress});
    assert.deepEqual(poseSnapshot(root), grounded);
    assert.equal(root.children[0].position.y, groundY);
  }
});

test('jump pose is repeatable and finite across off-road speeds and chained jumps', () => {
  const {root, pose} = monk();
  const meshes = [];
  root.traverse(node => { if(node.isMesh) meshes.push(node); });
  for (const speed of [0, 5.4, 12, 24]) {
    for (let frame = 0; frame <= 200; frame++) {
      const input = {phase: frame * .1, speed, airborne: true,
        jumpProgress: (frame % 101) / 100, attack: .5, steering: .8};
      pose(input);
      const snapshot = poseSnapshot(root);
      assert.ok(snapshot.every(Number.isFinite));
      pose(input);
      assert.deepEqual(poseSnapshot(root), snapshot);
    }
  }
  const after = [];
  root.traverse(node => { if(node.isMesh) after.push(node); });
  assert.deepEqual(after, meshes);
});

test('controller-driven buffered landings preserve the whole rig through takeoff', () => {
  for (const queued of [false, true]) {
    for (const speed of [5.4, 12, 24]) {
      const controller = createJumpController();
      const {root, pose} = monk();
      const sample = () => {
        pose({phase: 2, speed, attack: .4, airborne: controller.airborne,
          jumpProgress: controller.elapsed / JUMP_DURATION, landing: controller.landing});
        return [root.children[0].position.y, ...poseSnapshot(root)];
      };
      controller.request();
      controller.update(.9);
      if (queued) controller.request();
      controller.update(.099);
      const before = sample();
      controller.update(.002);
      assert.equal(controller.airborne, queued);
      assert.ok(Math.abs(controller.height - jumpHeight(queued ? .001 : 1)) < 1e-10);
      const after = sample();
      assert.ok(Math.abs(after[0] - before[0]) < .01, 'torso must not pop up');
      assert.ok(after.every((v, i) => Math.abs(v - before[i]) < .02), 'joints must not snap');
      // Pausing provides no delta; the controller and rendered rig remain identical.
      controller.update(0);
      assert.deepEqual(sample(), after);
      controller.update(1);
      assert.equal(controller.airborne, false);
      assert.equal(controller.height, 0);
      controller.reset();
      assert.equal(controller.landing, 0);
    }
  }
});

test('a manual jump during touchdown recovery keeps compression and then releases it', () => {
  const controller = createJumpController();
  const {root, pose} = monk();
  const sample = () => {
    pose({phase: 2, speed: 12, airborne: controller.airborne,
      jumpProgress: controller.elapsed / JUMP_DURATION, landing: controller.landing});
    return [root.children[0].position.y, ...poseSnapshot(root)];
  };
  controller.request();
  controller.update(1.02);
  const before = sample();
  const recovery = controller.landing;
  assert.ok(recovery > .8);
  controller.request();
  assert.equal(controller.landing, recovery);
  assert.deepEqual(sample(), before);
  controller.update(.22);
  assert.equal(controller.landing, 0);
  assert.equal(controller.airborne, true);
  controller.reset();
  controller.request();
  assert.equal(controller.landing, 0, 'a fresh run has no stale compression');
});
