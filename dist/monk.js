import { createMonkGarments } from './monk-garments.js';
import * as T from './vendor/three.module.js';
export function createMonk(scene, mesh) {
  const root = new T.Group();
  const torso = new T.Group();
  root.add(torso);
  scene.add(root);
  const robe = '#a34629',
    gold = '#e4ae59',
    cloth = '#432c2d',
    skin = '#dca880';
  const put = (shape, color, x, y, z, sx, sy, sz, parent = torso) =>
    mesh(shape, color, x, y, z, sx, sy, sz, parent);
  const joint = (parent, x, y, z) => {
    const node = new T.Group();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  };
  put('ball', robe, 0, 1.75, 0, 0.46, 0.66, 0.27);
  put('ball', skin, 0, 2.53, -0.04, 0.28, 0.36, 0.27);
  put('ball', skin, 0, 2.43, -0.26, 0.16, 0.14, 0.09);
  for (const side of [-1, 1]) {
    put('ball', skin, side * 0.27, 2.49, -0.04, 0.052, 0.096, 0.055);
    put('ball', '#50322d', side * 0.095, 2.55, -0.285, 0.029, 0.025, 0.022);
  }
  put('cyl', gold, 0, 1.33, 0, 0.42, 0.14, 0.29);
  put('box', '#f5bf6d', 0, 1.83, 0.255, 0.18, 0.81, 0.045).rotation.z = -0.48;
  const scarf = joint(torso, -0.18, 2.09, 0.25);
  put('box', gold, 0, -0.27, 0.04, 0.16, 0.54, 0.055, scarf);
  const legs = [],
    arms = [];
  for (const side of [-1, 1]) {
    const hip = joint(torso, side * 0.22, 1.2, 0);
    const knee = joint(hip, 0, -0.55, 0);
    hip.name = `Monk hip ${side}`;
    knee.name = `Monk knee ${side}`;
    put('ball', robe, 0, -0.22, 0, 0.21, 0.36, 0.23, hip);
    put('cyl', cloth, 0, -0.26, 0, 0.115, 0.54, 0.11, knee);
    put('ball', '#302629', 0, -0.52, -0.11, 0.135, 0.13, 0.23, knee);
    legs.push({
      hip,
      knee,
    });
    const shoulder = joint(torso, side * 0.44, 2.03, 0);
    const elbow = joint(shoulder, 0, -0.38, 0);
    put('ball', robe, 0, -0.14, 0, 0.17, 0.28, 0.17, shoulder);
    put('cyl', cloth, 0, -0.16, 0, 0.087, 0.34, 0.09, elbow);
    put('ball', skin, 0, -0.34, 0, 0.098, 0.11, 0.1, elbow);
    arms.push({
      shoulder,
      elbow,
    });
  }
  const staff = joint(arms[1].elbow, 0, -0.34, 0);
  staff.name = 'Monk staff';
  staff.rotation.z = -0.17;
  put('cyl', '#59392e', 0, 0.07, 0, 0.038, 2.48, 0.038, staff);
  for (const y of [-1.08, -0.16, 1.17])
    put('cyl', gold, 0, y, 0, 0.054, 0.11, 0.054, staff);
  put('ball', '#f6d181', 0, 1.37, 0, 0.112, 0.14, 0.11, staff);
  const swingMaterial = new T.MeshBasicMaterial({
    color: '#ffd18a',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const swingArc = new T.Mesh(
    new T.RingGeometry(1.25, 1.38, 32, 1, 0, Math.PI),
    swingMaterial,
  );
  swingArc.name = 'Staff swing arc';
  swingArc.position.set(0, 1.6, -0.7);
  swingArc.rotation.x = -Math.PI / 2;
  swingArc.visible = false;
  root.add(swingArc);
  const poseGarments = createMonkGarments(torso, mesh);
  return {
    root,
    pose({
      phase = 0,
      speed = 0,
      steering = 0,
      airborne = false,
      jumpProgress = 0.5,
      landing = 0,
      attack = 0,
    } = {}) {
      // Visual pose follows the controller's clock, never wall time or frame count.
      const progress = T.MathUtils.clamp(jumpProgress, 0, 1);
      const reach = T.MathUtils.smoothstep(progress, 0.5, 0.88);
      const flight = airborne
        ? T.MathUtils.smoothstep(progress, 0, 0.12) *
          (1 - T.MathUtils.smoothstep(progress, 0.88, 1))
        : 0;
      const recovery = T.MathUtils.clamp(landing, 0, 1);
      const compression = airborne
        ? Math.max(T.MathUtils.smoothstep(progress, 0.88, 1), recovery)
        : recovery;
      const moving = Math.min(1, speed / 12) * (1 - compression * 0.55);
      const remaining = T.MathUtils.clamp(attack, 0, 1);
      const swing = Math.sin(remaining * Math.PI) ** 2;
      torso.position.y = (1 - flight) *
        (Math.abs(Math.sin(phase)) * 0.065 * moving - compression * 0.18);
      torso.rotation.x = T.MathUtils.lerp(
        -0.13 * moving - compression * 0.16, -0.18 + reach * 0.22, flight);
      poseGarments({ phase, speed, steering, airborne, flight });
      torso.rotation.z = steering * -0.2;
      torso.rotation.y = -0.45 * swing;
      torso.rotation.x -= 0.14 * swing;
      scarf.rotation.x =
        -0.18 - 0.6 * moving + Math.sin(phase * 1.7) * 0.18 * moving;
      scarf.rotation.z = steering * 0.3;
      legs.forEach(({ hip, knee }, i) => {
        const stride = Math.sin(phase + i * Math.PI);
        hip.rotation.x = T.MathUtils.lerp(
          stride * 0.7 * moving + compression * 0.45,
          (0.65 + i * 0.22) * (1 - reach) + 0.12 * reach, flight);
        knee.rotation.x = T.MathUtils.lerp(
          -Math.max(0, -stride) * 0.96 * moving - compression * 0.8,
          -1.12 + reach * 0.82, flight);
        arms[i].shoulder.rotation.x = T.MathUtils.lerp(
          -stride * 0.58 * moving, -0.7 + reach * 0.42, flight);
        arms[i].elbow.rotation.x = -0.48;
      });
      arms[1].shoulder.rotation.y = -1.1 * swing;
      arms[1].shoulder.rotation.x = T.MathUtils.lerp(
        arms[1].shoulder.rotation.x,
        -1.65,
        swing,
      );
      arms[1].elbow.rotation.x += 0.3 * swing;
      arms[0].shoulder.rotation.x = T.MathUtils.lerp(
        arms[0].shoulder.rotation.x,
        -0.8,
        swing * 0.6,
      );
      arms[0].elbow.rotation.x -= 0.35 * swing;
      staff.rotation.x = -0.7 * swing;
      staff.rotation.z = -0.17 + 0.6 * swing;
      swingArc.visible = remaining > 0 && remaining < 1;
      swingArc.rotation.z = (1 - remaining - 0.5) * 0.65;
      swingArc.scale.setScalar(1 + 0.35 * swing);
      swingMaterial.opacity = 0.5 * swing;
    },
  };
}
