export const GRAPHICS_STORAGE_KEY = 'dooms-day-graphics-v1';

// Change only rendering cost, never world generation, movement or progression.
export function createGraphicsQuality(renderer, {
  read = () => globalThis.localStorage.getItem(GRAPHICS_STORAGE_KEY),
  write = value => globalThis.localStorage.setItem(GRAPHICS_STORAGE_KEY,value),
  getDpr = () => globalThis.devicePixelRatio
} = {}) {
  let mode = 'high', appliedRatio;
  try { if (read() === 'low') mode = 'low'; } catch { /* Session-only fallback. */ }
  function apply() {
    const dpr = getDpr();
    const ratio = Number.isFinite(dpr) && dpr > 0 ? Math.min(dpr,mode === 'low' ? 1 : 1.6) : 1;
    if (ratio !== appliedRatio) { renderer.setPixelRatio(ratio);appliedRatio=ratio; }
    const shadows = mode === 'high';
    if (renderer.shadowMap.enabled !== shadows) {
      renderer.shadowMap.enabled = shadows;
      renderer.shadowMap.needsUpdate = true;
    }
  }
  apply();
  return {
    get mode() { return mode; },
    refresh: apply,
    toggle() {
      mode = mode === 'high' ? 'low' : 'high';
      apply();
      try { write(mode); } catch { /* Keep the chosen mode for this session. */ }
      return mode;
    }
  };
}
