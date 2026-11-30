export const ROAD_WIDTH = 9;
export const PLAYER_HALF_WIDTH = .28;
export const PLAYER_HALF_DEPTH = .24;
export const OFF_ROAD_FACTOR = 0.45;
export const JUMP_DURATION = 1;
export const JUMP_PEAK = 2.25;
export const LOW_OBSTACLE_HEIGHT = 1.25;
export const TALL_OBSTACLE_HEIGHT = 2.9;

export function isOffRoad(x) {
  return Math.abs(x) > ROAD_WIDTH / 2;
}

export function targetRunSpeed(distance, x) {
  const speed = Math.min(24, 12 + distance / 200);
  return isOffRoad(x) ? speed * OFF_ROAD_FACTOR : speed;
}

export function jumpHeight(elapsed) {
  const progress = elapsed / JUMP_DURATION;
  if (progress <= 0 || progress >= 1) return 0;
  return 4 * JUMP_PEAK * progress * (1 - progress);
}

export function touchesObstacle(bounds, x, z, feetY) {
  return x + PLAYER_HALF_WIDTH > bounds.min.x && x - PLAYER_HALF_WIDTH < bounds.max.x
    && z + PLAYER_HALF_DEPTH > bounds.min.z && z - PLAYER_HALF_DEPTH < bounds.max.z
    && feetY < bounds.max.y;
}

// Sweep the horizontal footprint, then evaluate the real jump parabola only
// during horizontal overlap. Reuses caller-owned step records; no allocations.
export function touchesObstacleDuringStep(bounds, from, to, dt) {
  let enter = 0, exit = 1;
  for (let axis = 0; axis < 2; axis++) {
    const start = axis === 0 ? from.x : from.z;
    const delta = (axis === 0 ? to.x : to.z) - start;
    const radius = axis === 0 ? PLAYER_HALF_WIDTH : PLAYER_HALF_DEPTH;
    const min = (axis === 0 ? bounds.min.x : bounds.min.z) - radius;
    const max = (axis === 0 ? bounds.max.x : bounds.max.z) + radius;
    if (delta === 0) {
      if (start <= min || start >= max) return false;
    } else {
      const a = (min - start) / delta, b = (max - start) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter >= exit) return false;
    }
  }
  // A concave jump reaches its minimum at an overlap interval endpoint.
  // jumpHeight also handles the grounded remainder after landing mid-step.
  const duration = Math.max(0, dt);
  const feetAtEntry = jumpHeight(from.jumpElapsed + duration * enter);
  const feetAtExit = jumpHeight(from.jumpElapsed + duration * exit);
  return Math.min(feetAtEntry, feetAtExit) < bounds.max.y;
}
