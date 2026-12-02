export const GRAPHICS_STORAGE_KEY = 'dooms-day-graphics-v1';

// Shared and hidden materials still have cached shader programs. Include the
// game's material cache so an off-screen biome also recompiles when reused.
export function invalidateShadowMaterials(scene, cachedMaterials = []) {
  const materials = new Set();
  const collect = value => {
    if (Array.isArray(value)) {
      for (const material of value) if (material?.isMaterial) materials.add(material);
    } else if (value?.isMaterial) materials.add(value);
  };
  scene?.traverse(node => collect(node.material));
  for (const material of cachedMaterials) collect(material);
  for (const material of materials) material.needsUpdate = true;
}

// Change only rendering cost, never world generation, movement or progression.
export function createGraphicsQuality(renderer, {
  scene,
  getCachedMaterials = () => [],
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
      invalidateShadowMaterials(scene,getCachedMaterials());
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
