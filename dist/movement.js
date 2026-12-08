export const RUNNER_HALF_DEPTH = 0.24;
export const ROAD_WIDTH = 9;
export const PLAYER_HALF_WIDTH = 0.28;
export const PLAYER_HALF_DEPTH = 0.24;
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
  return (
    x + 0.28 > bounds.min.x &&
    x - 0.28 < bounds.max.x &&
    z + RUNNER_HALF_DEPTH > bounds.min.z &&
    z - RUNNER_HALF_DEPTH < bounds.max.z &&
    feetY < bounds.max.y
  );
}
// A late airborne press may launch the next jump on landing, once only.
export function createJumpController() {
  const bufferDuration = 0.15;
  const landingDuration = 0.22;
  let elapsed = JUMP_DURATION;
  let bufferedFor = 0;
  let landingAge = landingDuration;
  return {
    request() {
      if (elapsed >= JUMP_DURATION) {
        elapsed = 0;
        // Keep any touchdown recovery when jumping again immediately.
      } else {
        bufferedFor = bufferDuration;
      }
    },
    update(dt) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      const untilLanding = JUMP_DURATION - elapsed;
      landingAge = Math.min(landingDuration, landingAge + dt);
      if (elapsed < JUMP_DURATION && dt >= untilLanding) {
        const remaining = dt - untilLanding;
        if (bufferedFor > 0 && bufferedFor >= untilLanding) {
          elapsed = Math.min(JUMP_DURATION, remaining);
          // A queued jump still touches down: carry compression into takeoff.
          landingAge = Math.min(landingDuration, remaining);
        } else {
          elapsed = JUMP_DURATION;
          landingAge = Math.min(landingDuration, remaining);
        }
        bufferedFor = 0;
      } else {
        elapsed = Math.min(JUMP_DURATION, elapsed + dt);
        bufferedFor = Math.max(0, bufferedFor - dt);
      }
    },
    reset() {
      elapsed = JUMP_DURATION;
      bufferedFor = 0;
      landingAge = landingDuration;
    },
    get elapsed() {
      return elapsed;
    },
    get nextJumpDelay() {
      const delay = JUMP_DURATION - elapsed;
      return elapsed < JUMP_DURATION && bufferedFor > 0 && bufferedFor >= delay
        ? delay
        : Infinity;
    },
    get height() {
      return jumpHeight(elapsed);
    },
    get airborne() {
      return elapsed < JUMP_DURATION;
    },
    get landing() {
      const recovery = 1 - landingAge / landingDuration;
      return recovery * recovery;
    },
  };
}
function stepJumpHeight(from, time) {
  const restart = from.jumpRestartAt ?? Infinity;
  return jumpHeight(time >= restart ? time - restart : from.jumpElapsed + time);
}

// Sweep the horizontal footprint, then evaluate the real jump parabola only
// during horizontal overlap. Reuses caller-owned step records; no allocations.
export function touchesObstacleDuringStep(
  bounds,
  from,
  to,
  dt,
  bodyHeight = Infinity,
) {
  let enter = 0,
    exit = 1;
  for (let axis = 0; axis < 2; axis++) {
    const start = axis === 0 ? from.x : from.z;
    const delta = (axis === 0 ? to.x : to.z) - start;
    const radius = axis === 0 ? PLAYER_HALF_WIDTH : PLAYER_HALF_DEPTH;
    const min = (axis === 0 ? bounds.min.x : bounds.min.z) - radius;
    const max = (axis === 0 ? bounds.max.x : bounds.max.z) + radius;
    if (delta === 0) {
      if (start <= min || start >= max) return false;
    } else {
      const a = (min - start) / delta,
        b = (max - start) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter >= exit) return false;
    }
  }
  // Jump height is continuous, including a buffered restart at ground level.
  const duration = Math.max(0, dt);
  const start = duration * enter,
    end = duration * exit;
  const restart = from.jumpRestartAt ?? Infinity;
  let low = Math.min(stepJumpHeight(from, start), stepJumpHeight(from, end));
  let high = Math.max(stepJumpHeight(from, start), stepJumpHeight(from, end));
  if (restart >= start && restart <= end) low = 0;
  const firstPeak = JUMP_DURATION / 2 - from.jumpElapsed;
  const nextPeak = restart + JUMP_DURATION / 2;
  if (firstPeak >= start && firstPeak <= end)
    high = Math.max(high, stepJumpHeight(from, firstPeak));
  if (nextPeak >= start && nextPeak <= end)
    high = Math.max(high, stepJumpHeight(from, nextPeak));
  return low < bounds.max.y && high + bodyHeight > bounds.min.y;
}
