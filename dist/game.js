import { createEncounterCue } from './encounter-cue.js';
import { createShrine, occupiesShrineGate } from './shrine.js';
import { createBiomeAtmosphere } from './biome-atmosphere.js';
import { createGamepadControls } from './gamepad-controls.js';
import { createGameAudio } from './game-audio.js';
import { createCompanion, resolveCompanion } from './companion.js';
import {
  attachProgressBackup,
  ProgressBackupError,
} from './progress-backup.js';
import { createBiomeAmbience } from './biome-ambience.js';
import { createGraphicsQuality } from './graphics-quality.js';
import { createAirShards } from './air-shards.js';
import {
  buildCaveGate,
  GATE_HERO_HEIGHT,
  reservesGatePassage,
} from './cave-gates.js';
import { createSkyOmen } from './sky-omen.js';
import * as T from './vendor/three.module.js';
import { createRunCheckpoint } from './progress.js';
import { bindSwipeControls } from './swipe-controls.js';
import { createFootDust } from './foot-dust.js';
import { WATER_LEVEL, createLakeRipples } from './lake-ripples.js';
import { readProgress } from './save.js';
import { createResumeCountdown } from './resume-countdown.js';
import { createSmashChain } from './smash-chain.js';
import { createImpactFeedback } from './impact-feedback.js';
import { createDestruction } from './destruction.js';
import { SPECIES, buildCreature, animateCreature } from './creatures.js';
import {
  BIOME_LENGTH as SPAN,
  planScenery,
  planTrailObstacle,
  buildScenery,
} from './biome-scenery.js';
import { buildFossil } from './fossils.js';
import { RELICS, createRunBlessings } from './relics.js';
import { canMeetCreature, createCreatureRun } from './encounters.js';
import { createRunnerCamera } from './runner-camera.js';
import { findUpcomingObstacle, isJumpWindowOpen } from './obstacle-cue.js';
import { createMonk } from './monk.js';
import {
  ROAD_WIDTH,
  JUMP_DURATION,
  createJumpController,
  LOW_OBSTACLE_HEIGHT,
  TALL_OBSTACLE_HEIGHT,
  isOffRoad,
  targetRunSpeed,
  touchesObstacleDuringStep,
} from './movement.js';
let blessings = createRunBlessings([]);
const jumpController = createJumpController();
const $ = (s) => document.querySelector(s);
const save = readProgress(() => localStorage.getItem('dooms-day-v1'));
const persist = () => {
  try {
    localStorage.setItem('dooms-day-v1', JSON.stringify(save));
  } catch {}
};
let checkpoint = createRunCheckpoint(save, persist);
let renderer;
try {
  renderer = new T.WebGLRenderer({
    canvas: $('#world'),
    antialias: true,
  });
} catch (e) {
  $('#loading').textContent =
    'A 3D játékhoz WebGL szükséges. Engedélyezd a böngésző hardveres gyorsítását, majd töltsd újra az oldalt.';
  throw e;
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
const scene = new T.Scene();
scene.background = new T.Color('#cfa880');
scene.fog = new T.FogExp2('#cfa880', 0.007);
const camera = new T.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 500);
const hemisphere = new T.HemisphereLight('#ffe9c5', '#466575', 2.5);
scene.add(hemisphere);
const sun = new T.DirectionalLight('#ffd9a0', 3);
sun.position.set(-35, 65, -50);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -32,
  right: 32,
  top: 60,
  bottom: -45,
});
scene.add(sun);
scene.add(sun.target);
const updateAtmosphere = createBiomeAtmosphere(scene, hemisphere, sun);
updateAtmosphere(0);
const followRunner = createRunnerCamera(camera);
const reducedMotion = globalThis.matchMedia?.(
  '(prefers-reduced-motion: reduce)',
);
const destruction = createDestruction(scene);
const roofGeometry = new T.CylinderGeometry(0.58, 1, 1, 4)
  .rotateY(Math.PI / 4)
  .scale(Math.SQRT1_2, 1, Math.SQRT1_2);
const footDust = createFootDust(scene);
const lakeRipples = createLakeRipples(scene);
const ambience = createBiomeAmbience(scene);
const airShards = createAirShards(scene);
const chestFrom = {
    x: 0,
    y: 1.5,
    z: 0,
  },
  chestTo = {
    x: 0,
    y: 1.5,
    z: 0,
  };
let gatheredAirShards = 0;
const skyOmen = createSkyOmen(scene);
const mats = new Map(),
  geo = {
    roof: roofGeometry,
    box: new T.BoxGeometry(1, 1, 1),
    ball: new T.IcosahedronGeometry(1, 1),
    cone: new T.ConeGeometry(1, 1, 7),
    cyl: new T.CylinderGeometry(1, 1, 1, 8),
  };
function mat(c) {
  if (!mats.has(c))
    mats.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.85,
      }),
    );
  return mats.get(c);
}
function mesh(
  g,
  c,
  x = 0,
  y = 0,
  z = 0,
  sx = 1,
  sy = 1,
  sz = 1,
  parent = scene,
) {
  const m = new T.Mesh(geo[g], mat(c));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}
const biomes = [
  {
    name: 'Aranyló sivatag',
    ground: '#ce995d',
    rock: '#aa7654',
    tree: '#8a9356',
    sky: '#d6af87',
  },
  {
    name: 'A felhők kapuja',
    ground: '#9c9d92',
    rock: '#777e87',
    tree: '#486e6a',
    sky: '#b7cdd3',
  },
  {
    name: 'Smaragd rétek',
    ground: '#719477',
    rock: '#818d87',
    tree: '#2d7161',
    sky: '#accbba',
  },
  {
    name: 'Ezer tükör vidéke',
    ground: '#638e87',
    rock: '#849d9a',
    tree: '#427a72',
    sky: '#a0ccd1',
  },
  {
    name: 'Az ősi gerinc',
    ground: '#7c8590',
    rock: '#626d7e',
    tree: '#43696b',
    sky: '#b0bccc',
  },
];
let bookOpen = false;
let state = 'menu',
  distance = 0,
  hp = 3,
  shards = 0,
  lane = 0,
  x = 0,
  jumpY = 0,
  speed = 12,
  stridePhase = 0,
  attack = 0,
  cooldown = 0,
  invul = 0,
  nextChunk = 0,
  time = 0,
  biomeIndex = -1,
  creatureRun = createCreatureRun(save.creatures),
  chunks = [],
  objects = [],
  found = 0;
const LENGTH = 32;
const rand = (a, b) => a + Math.random() * (b - a);
const monk = createMonk(scene, mesh);
const hero = monk.root;
const cancelSwipes = bindSwipeControls($('#world'), {
  move,
  jump,
  hit,
  isRunning: () => state === 'run',
});
const resumeCountdown = createResumeCountdown($('#resume-countdown'));
const smashChain = createSmashChain();
const chainStatus = $('#chain-status');
const chainLabel = $('#chain-label');
const chainTime = $('#chain-time');
const impactFeedback = createImpactFeedback(scene, hero, $('#impact-feedback'));
const gamepadHint = $('#gamepad-hint');
const pollGamepad = createGamepadControls({
  move,
  jump,
  hit,
  pause: () => {
    if (
      (state === 'menu' && $('#modal').hidden) ||
      (state === 'over' && !bookOpen)
    )
      start();
    else $('#pause').click();
  },
});
const audio = createGameAudio();
const soundButton = $('#sound');
soundButton.onclick = async () => {
  soundButton.disabled = true;
  try {
    if (audio.enabled) audio.mute();
    else if (!(await audio.enable()))
      toast('A hang ebben a böngészőben nem indítható el.');
    soundButton.textContent = audio.enabled ? 'Hang: be' : 'Hang: ki';
    soundButton.setAttribute('aria-pressed', String(audio.enabled));
    if (document.hidden || state === 'pause' || !$('#modal').hidden)
      audio.stop();
  } finally {
    soundButton.disabled = false;
  }
};
const companion = createCompanion(scene, mesh);
let runCompanionId = null;
const stepFrom = {
    x: 0,
    z: 0,
    jumpElapsed: JUMP_DURATION,
  },
  stepTo = {
    x: 0,
    z: 0,
  };
const graphics = createGraphicsQuality(renderer, {
  scene,
  getCachedMaterials: () => mats.values(),
});
const qualityButton = $('#quality');
function updateQualityButton() {
  const low = graphics.mode === 'low';
  qualityButton.textContent = low ? 'Kímélő' : 'Részletes';
  qualityButton.setAttribute('aria-pressed', String(low));
  qualityButton.title = low
    ? 'Grafika: kímélő. Váltás részletesre.'
    : 'Grafika: részletes. Váltás kímélőre.';
}
qualityButton.onclick = () => {
  graphics.toggle();
  updateQualityButton();
};
qualityButton.onkeydown = (e) => {
  if (e.code === 'Space') e.stopPropagation();
};
updateQualityButton();
const groundStatus = $('#ground-status');
const updateEncounterCue = createEncounterCue(scene, $('#encounter-status'));
const obstacleStatus = $('#obstacle-status');
const obstacleMarker = new T.Group();
const stripeGeometry = new T.PlaneGeometry(1, 0.14);
const stripeMaterial = new T.MeshBasicMaterial({
  color: 0x9ef6da,
  toneMapped: false,
});
for (const z of [0, 0.32]) {
  const stripe = new T.Mesh(stripeGeometry, stripeMaterial);
  stripe.rotation.x = -Math.PI / 2;
  stripe.position.z = z;
  obstacleMarker.add(stripe);
}
obstacleMarker.visible = false;
scene.add(obstacleMarker);
function updateObstacleCue() {
  const cue =
    state === 'run'
      ? findUpcomingObstacle(objects, lane * 3, hero.position.z, speed)
      : null;
  obstacleStatus.hidden = !cue;
  obstacleMarker.visible = !!cue;
  if (!cue) return;
  const { min, max } = cue.bounds;
  obstacleMarker.position.set((min.x + max.x) / 2, 0.09, max.z + 0.24);
  obstacleMarker.scale.x = cue.passUnder ? 1.5 : Math.max(1, max.x - min.x);
  const danger = cue.tall && !cue.passUnder;
  obstacleMarker.children[1].visible = danger;
  stripeMaterial.color.setHex(
    cue.passUnder ? 0x8edfff : danger ? 0xffb45e : 0x9ef6da,
  );
  const ready =
    !cue.tall &&
    !cue.passUnder &&
    !jumpController.airborne &&
    isJumpWindowOpen(cue.bounds, hero.position.z, speed);
  obstacleStatus.classList.toggle('ready', ready);
  const action = cue.passUnder
    ? 'Nyílás · fuss át, ne ugorj'
    : cue.tall
      ? 'Kerüld ki vagy üsd'
      : ready
        ? 'Ugorj most'
        : 'Átugorható';
  const label = action + ' · ' + Math.ceil(cue.distance) + ' m';
  if (obstacleStatus.textContent !== label) obstacleStatus.textContent = label;
  obstacleStatus.classList.toggle('tall', danger);
}
const updateShrine = createShrine(scene, mesh, biomes[0].ground);
const species = SPECIES;
let worldSeed = (Math.random() * 4294967296) >>> 0;
function spawn(kind, xx, zz, b, chunk, scale = 1, rotation = 0) {
  const g = new T.Group();
  g.position.set(xx, 0, zz);
  chunk.add(g);
  let rig = null,
    gateMeshes = null;
  if (['tree', 'bush', 'rock'].includes(kind)) {
    buildScenery(kind, biomes.indexOf(b), g, mesh, b);
  } else if (kind === 'fossil') {
    buildFossil(Math.floor(-zz / SPAN) % 5, g, mesh);
  } else if (kind === 'creature') {
    rig = buildCreature(Math.floor(-zz / SPAN) % 5, g, mesh);
  } else if (kind === 'cave') {
    gateMeshes = buildCaveGate(g, mesh, b.rock);
  } else {
    mesh('ball', b.rock, 0, 0.7, 0, rand(0.6, 1.2), rand(0.6, 1.4), 0.85, g);
  }
  let bounds = null;
  if (kind !== 'creature') {
    g.scale.setScalar(scale);
    g.rotation.y = rotation;
    bounds = new T.Box3().setFromObject(g);
    const tall =
      kind === 'tree' ||
      kind === 'cave' ||
      (kind === 'rock' && b === biomes[4]);
    const top = bounds.max.y;
    if (tall && top < TALL_OBSTACLE_HEIGHT)
      g.scale.y *= TALL_OBSTACLE_HEIGHT / top;
    if (!tall && top > LOW_OBSTACLE_HEIGHT)
      g.scale.y *= LOW_OBSTACLE_HEIGHT / top;
    bounds.setFromObject(g);
  }
  const collisionParts = gateMeshes
    ? gateMeshes.map((part) => new T.Box3().setFromObject(part))
    : null;
  const object = {
    g,
    rig,
    kind,
    z: zz,
    x: xx,
    bounds,
    collisionParts,
    done: false,
    type: Math.floor(-zz / SPAN) % 5,
  };
  objects.push(object);
  return object;
}
function chunk(n) {
  let z = -n * LENGTH,
    bi = Math.floor((n * LENGTH) / SPAN) % 5,
    b = biomes[bi];
  const g = new T.Group();
  scene.add(g);
  chunks.push({
    g,
    z,
  });
  mesh('box', b.ground, 0, -0.5, z - 16, 90, 1, 32, g);
  mesh(
    'box',
    bi === 3 ? '#d5bf8e' : '#d7b98b',
    0,
    0.015,
    z - 16,
    ROAD_WIDTH,
    0.08,
    32,
    g,
  );
  if (bi === 3)
    for (let s of [-1, 1])
      mesh(
        'box',
        '#559fa9',
        s * 22,
        WATER_LEVEL - 0.02,
        z - 16,
        27,
        0.04,
        32,
        g,
      );
  for (let i = 0; i < 6; i++) {
    let s = i % 2 ? 1 : -1;
    mesh(
      'cone',
      b.rock,
      s * rand(24, 65),
      rand(2, 8),
      z - rand(0, 32),
      rand(8, 19),
      rand(20, 55),
      rand(8, 15),
      g,
    );
  }
  const plan = planTrailObstacle(n, worldSeed);
  for (const p of planScenery(n, worldSeed)) {
    if (occupiesShrineGate(p.x, p.z)) continue;
    if (plan?.kind === 'cave' && reservesGatePassage(p, plan.x, plan.z))
      continue;
    spawn(p.kind, p.x, p.z, biomes[p.biome], g, p.scale, p.rotation);
  }
  if (plan) {
    const obstacle = spawn(plan.kind, plan.x, plan.z, biomes[plan.biome], g);
    if (
      obstacle.kind === 'rock' &&
      obstacle.bounds.max.y <= LOW_OBSTACLE_HEIGHT + 0.01
    )
      airShards.addArc(
        obstacle.x,
        obstacle.z,
        Math.min(24, 12 + -obstacle.z / 200),
      );
  }
  if (n % 4 === 2)
    spawn('creature', [-5, 5][Math.floor(n / 4) % 2], z - 8, b, g);
}
function toast(t) {
  $('#toast').textContent = t;
  $('#toast').style.opacity = 1;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($('#toast').style.opacity = 0), 3000);
}
function burst(o) {
  o.done = true;
  o.g.visible = false;
  shards += blessings.destructionReward(o.kind) + smashChain.smash();
  destruction.shatter(o.g, o.kind);
  audio.play('smash');
  if (o.kind === 'fossil') {
    const id = o.type;
    if (!save.fossils.includes(id)) {
      save.fossils.push(id);
      persist();
      audio.play('fossil');
      toast('✦ ' + RELICS[id].name + ' · áldás a következő körtől');
    }
    hp = Math.min(blessings.maxHealth, hp + 1);
  }
  checkpoint(distance, shards);
}
function hit() {
  if (state !== 'run' || cooldown > 0) return;
  attack = 0.45;
  audio.play('hit');
  cooldown = blessings.hitCooldown;
  for (const o of objects)
    if (
      !o.done &&
      o.kind !== 'creature' &&
      Math.abs(o.x - x) < 3.5 &&
      o.z < hero.position.z + 2 &&
      o.z > hero.position.z - blessings.hitReach
    )
      burst(o);
}
function move(d) {
  if (state === 'run') lane = T.MathUtils.clamp(lane + d, -2, 2);
}
function jump() {
  if (state !== 'run') return;
  const wasAirborne = jumpController.airborne;
  jumpController.request();
  if (!wasAirborne) audio.play('jump');
}
function book() {
  cancelSwipes();
  bookOpen = true;
  audio.stop();
  const was = state;
  if (state === 'run' || state === 'resume') pause();
  $('#modal').hidden = false;
  $('#modal').innerHTML =
    '<small>AZ UTAZÁS NYOMAI</small><h2>A felfedezések könyve</h2><p>Rekord: ' +
    save.best +
    ' m · ' +
    save.runs +
    ' utazás · ' +
    save.shards +
    ' szilánk</p>' +
    species
      .map(
        (s, i) =>
          '<div class="entry">' +
          (save.creatures.includes(i) ? s : 'Ismeretlen lény') +
          '<span>' +
          (creatureRun.discoveries.has(i) && state !== 'over'
            ? 'Következő körben'
            : save.creatures.includes(i)
              ? 'Feloldva'
              : '?') +
          '</span></div>',
      )
      .join('') +
    '<h3>Ősi áldások</h3>' +
    RELICS.map(
      (r, id) =>
        '<div class="entry"><b>' +
        (save.fossils.includes(id) ? r.name : 'Ismeretlen fosszília') +
        '</b><p>' +
        (save.fossils.includes(id)
          ? r.effect
          : 'Keresd a tájak fosszíliaköveiben.') +
        '</p><small>' +
        (blessings.active.includes(id)
          ? id === 1 && blessings.shieldCharges === 0
            ? 'Ebben a körben elhasználva'
            : 'Ebben a körben aktív'
          : save.fossils.includes(id)
            ? 'A következő körtől aktív'
            : 'Még nem találtad meg') +
        '</small></div>',
    ).join('');
  $('#modal').innerHTML +=
    '<h3>Az utazás biztonsági mentése</h3><p>A mentett rekordokat és felfedezéseket fájlba mentheted. Visszatöltéskor megőrizzük a jobb eredményeket és egyesítjük a felfedezéseket. Visszaállítás csak két futás között lehetséges.</p><div class="backup-actions"><button id="backup-download">Mentés letöltése</button><button id="backup-restore">Mentés visszatöltése</button></div><input id="backup-file" type="file" accept="application/json,.json" hidden><p id="backup-status" role="status" aria-live="polite"></p>';
  const choice = resolveCompanion(save.companion, save.creatures);
  $('#modal').innerHTML +=
    '<h3>Lénytárs</h3><p>Válassz kísérőt a következő utazáshoz. A mostani kör kísérője: ' +
    (runCompanionId === null ? 'nincs' : species[runCompanionId]) +
    '.</p><label for="companion-select">Következő kör</label><select id="companion-select"><option value="none">Kísérő nélkül</option>' +
    save.creatures
      .map((id) => '<option value="' + id + '">' + species[id] + '</option>')
      .join('') +
    '</select><p id="companion-choice" class="hint"></p><button id="close">Vissza</button>';
  const select = $('#companion-select');
  select.value = choice === null ? 'none' : String(choice);
  const updateChoice = () => {
    $('#companion-choice').textContent = save.creatures.length
      ? 'A választás az új kör indításakor lép életbe.'
      : 'Találkozz egy lénnyel, hogy a következő körben elkísérhessen.';
  };
  select.onchange = () => {
    const id = select.value === 'none' ? null : Number(select.value);
    if (id === null || save.creatures.includes(id)) {
      save.companion = id;
      persist();
      updateChoice();
    }
  };
  updateChoice();
  attachProgressBackup({
    getProgress: () => save,
    canRestore: () => state === 'menu' || state === 'over',
    commit: (progress) => {
      const next = {
        ...save,
        ...progress,
      };
      try {
        localStorage.setItem('dooms-day-v1', JSON.stringify(next));
      } catch {
        throw new ProgressBackupError(
          'A böngésző nem tudta elmenteni a fejlődést. Az eddigi mentés változatlan.',
        );
      }
      Object.assign(save, next);
    },
    refresh: () => {
      if (!$('#modal').hidden) book();
    },
  });
  $('#close').onclick = () => {
    bookOpen = false;
    $('#modal').hidden = true;
    if (was === 'run' || was === 'resume') resume();
  };
}
function pause() {
  cancelSwipes();
  audio.stop();
  state = 'pause';
  resumeCountdown.clear();
  $('#pause').textContent = '▶';
}
function resume() {
  state = 'resume';
  resumeCountdown.start();
  $('#pause').textContent = 'Ⅱ';
}
function start() {
  checkpoint = createRunCheckpoint(save, persist);
  cancelSwipes();
  footDust.clear();
  lakeRipples.clear();
  resumeCountdown.clear();
  $('#pause').textContent = 'Ⅱ';
  smashChain.clear();
  impactFeedback.clear();
  bookOpen = false;
  audio.stop();
  audio.play('start');
  runCompanionId = resolveCompanion(save.companion, save.creatures);
  companion.begin(runCompanionId);
  ambience.reset();
  airShards.clear();
  gatheredAirShards = 0;
  skyOmen.reset();
  worldSeed = (Math.random() * 4294967296) >>> 0;
  blessings = createRunBlessings(save.fossils);
  for (const c of chunks) scene.remove(c.g);
  destruction.clear();
  chunks = [];
  objects = [];
  distance = 0;
  hp = blessings.maxHealth;
  shards = 0;
  lane = x = jumpY = attack = cooldown = invul = stridePhase = 0;
  jumpController.reset();
  speed = 12;
  groundStatus.hidden = true;
  nextChunk = 0;
  biomeIndex = -1;
  creatureRun = createCreatureRun(save.creatures);
  found = 0;
  hero.visible = true;
  state = 'run';
  $('#menu').hidden = true;
  $('#modal').hidden = true;
  save.runs++;
  persist();
  toast(
    blessings.active.length
      ? 'Aktív áldások: ' +
          blessings.active.map((id) => RELICS[id].name).join(' · ')
      : 'Alacsony kő: ugorj · kapunyílás: fuss át · pillér: kerüld ki vagy üss',
  );
}
function end() {
  cancelSwipes();
  resumeCountdown.clear();
  impactFeedback.clear();
  bookOpen = false;
  audio.stop();
  audio.play('over');
  companion.hide();
  ambience.hide();
  airShards.hide();
  state = 'over';
  checkpoint(distance, shards, true);
  $('#modal').hidden = false;
  $('#modal').innerHTML =
    '<small>AZ UTAZÁS MEGMARAD BENNED</small><h2>Visszatérés a szentélybe</h2><p>' +
    Math.floor(distance) +
    ' méter · ' +
    shards +
    ' szilánk · ' +
    creatureRun.discoveries.size +
    ' új lény</p><p>Ugrással gyűjtött emlékszilánk: ' +
    gatheredAirShards +
    '</p><p>A felfedezett lények a következő körben már segítenek. Fosszíliáid és rekordod megmaradnak.</p><button class="primary" id="again">Új utazás →</button>';
  $('#again').onclick = start;
}
$('#start').onclick = start;
$('#collection').onclick = book;
$('#book').onclick = book;
$('#pause').onclick = () => {
  audio.stop();
  cancelSwipes();
  if (state === 'run' || state === 'resume') pause();
  else if (state === 'pause' && $('#modal').hidden) resume();
};
addEventListener('keydown', (e) => {
  if (['Space', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (['KeyA', 'ArrowLeft'].includes(e.code)) move(-1);
  if (['KeyD', 'ArrowRight'].includes(e.code)) move(1);
  if (e.code === 'Space') jump();
  if (['KeyJ', 'KeyK'].includes(e.code)) hit();
  if (e.code === 'Escape') $('#pause').click();
});
document.querySelectorAll('[data-action]').forEach(
  (b) =>
    (b.onpointerdown = (e) => {
      e.preventDefault();
      ({
        left: () => move(-1),
        right: () => move(1),
        jump,
        hit,
      })[b.dataset.action]();
    }),
);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) audio.stop();
  pollGamepad(false);
  if (
    document.hidden &&
    (state === 'run' || state === 'pause' || state === 'resume')
  )
    checkpoint(distance, shards, true);
  if (document.hidden && (state === 'run' || state === 'resume')) pause();
});
addEventListener('pagehide', () => {
  if (state === 'run' || state === 'pause' || state === 'resume')
    checkpoint(distance, shards, true);
});
addEventListener('resize', () => {
  graphics.refresh();
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});
renderer.setSize(innerWidth, innerHeight);
for (let i = 0; i < 10; i++) chunk(nextChunk++);
$('#loading').hidden = true;
const clock = new T.Clock();
function frame() {
  requestAnimationFrame(frame);
  let dt = Math.min(clock.getDelta(), 0.04);
  if (state === 'resume' && resumeCountdown.update(dt)) state = 'run';
  gamepadHint.hidden = !pollGamepad(!document.hidden);
  if (state === 'run') {
    time += dt;
    stepFrom.x = x;
    stepFrom.z = -distance;
    stepFrom.jumpElapsed = jumpController.elapsed;
    stepFrom.jumpRestartAt = jumpController.nextJumpDelay;
    chestFrom.x = x;
    chestFrom.y = jumpY + 1.5;
    chestFrom.z = -distance;
    x = T.MathUtils.damp(x, lane * 3, 10, dt);
    const offRoad = isOffRoad(x);
    speed = T.MathUtils.damp(speed, targetRunSpeed(distance, x), 14, dt);
    groundStatus.hidden = !offRoad;
    distance += dt * speed;
    updateAtmosphere(distance);
    checkpoint(distance, shards);
    hero.position.z = -distance;
    while (nextChunk * LENGTH < distance + 270) chunk(nextChunk++);
    for (let i = chunks.length - 1; i >= 0; i--)
      if (chunks[i].z > hero.position.z + 70) {
        scene.remove(chunks[i].g);
        chunks.splice(i, 1);
      }
    objects = objects.filter((o) => o.z < hero.position.z + 70);
    hero.position.x = x;
    jumpController.update(dt);
    if (stepFrom.jumpRestartAt <= dt) audio.play('jump');
    jumpY = jumpController.height;
    hero.position.y = jumpY;
    footDust.update(
      dt,
      x,
      hero.position.z,
      !jumpController.airborne,
      offRoad,
      offRoad ? biomes[Math.floor(distance / SPAN) % 5].ground : '#d7b98b',
    );
    stepTo.x = x;
    stepTo.z = hero.position.z;
    chestTo.x = x;
    chestTo.y = jumpY + 1.5;
    chestTo.z = hero.position.z;
    const airReward = airShards.update(chestFrom, chestTo, dt);
    if (airReward) {
      shards += airReward;
      gatheredAirShards += airReward;
      checkpoint(distance, shards);
      toast('✦ +' + airReward + ' emlékszilánk az ugrásért');
    }
    attack = Math.max(0, attack - dt);
    cooldown -= dt;
    smashChain.update(dt);
    invul -= dt;
    stridePhase += dt * speed * 1.25;
    companion.update(x, hero.position.z, stridePhase / 3, dt);
    monk.pose({
      phase: stridePhase,
      speed,
      steering: T.MathUtils.clamp((lane * 3 - x) / 3, -1, 1),
      airborne: jumpController.airborne,
      jumpProgress: jumpController.elapsed / JUMP_DURATION,
      landing: jumpController.landing,
      attack: attack / 0.45,
    });
    hero.visible = invul <= 0 || Math.floor(time * 16) % 2 === 0;
    for (const o of objects) {
      if (o.rig) animateCreature(o.rig, time, o.z * 0.1);
      if (o.done) continue;
      let dz = o.z - hero.position.z;
      if (o.kind === 'creature') {
        if (!o.hinted && dz >= -24 && dz < -5) {
          o.hinted = true;
          const side = o.x < 0 ? 'balra' : 'jobbra';
          toast('Lény az ösvény mellett · húzódj ' + side);
        }
        if (canMeetCreature(x, hero.position.z, o.x, o.z)) {
          o.done = true;
          const result = creatureRun.meet(o.type);
          if (result === 'discovered') {
            audio.play('discovery');
            save.creatures.push(o.type);
            persist();
            toast(
              'Új felfedezés · ' +
                species[o.type] +
                ' · következő körben feloldva',
            );
          } else if (result === 'blessing') {
            audio.play('blessing');
            shards += 5;
            hp = Math.min(blessings.maxHealth, hp + 1);
            checkpoint(distance, shards);
            toast(species[o.type] + ' áldása · +1 életerő');
          }
        }
      } else if (
        o.collisionParts
          ? o.collisionParts.some((part) =>
              touchesObstacleDuringStep(
                part,
                stepFrom,
                stepTo,
                dt,
                GATE_HERO_HEIGHT,
              ),
            )
          : touchesObstacleDuringStep(o.bounds, stepFrom, stepTo, dt)
      ) {
        o.done = true;
        destruction.shatter(o.g, o.kind);
        if (invul <= 0) {
          const protectedHit = blessings.absorbHit();
          impactFeedback.trigger(protectedHit);
          if (!protectedHit) {
            hp--;
            smashChain.clear();
          }
          audio.play(protectedHit ? 'shield' : 'damage');
          invul = 1.5;
          toast(
            protectedHit
              ? '✦ A magaslat oltalma kivédte az ütközést!'
              : o.kind === 'cave'
                ? 'Barlangkapu · a nyíláson fuss át ugrás nélkül, vagy üss J-vel.'
                : o.bounds.max.y > LOW_OBSTACLE_HEIGHT + 0.01
                  ? 'Magas akadály · kerüld ki vagy üss J-vel.'
                  : 'Alacsony akadály · ugorj korábban vagy üss J-vel.',
          );
          if (hp <= 0) {
            end();
            break;
          }
        }
      }
    }
    let bi = Math.floor(distance / SPAN) % 5;
    if (bi !== biomeIndex) {
      biomeIndex = bi;
      $('#biome').textContent = biomes[bi].name;
      $('#chapter').textContent = [
        'I · AZ ÉBREDÉS',
        'II · A MAGASLAT',
        'III · ÚJJÁSZÜLETÉS',
        'IV · VÍZTÜKÖR',
        'V · AZ ŐSI GERINC',
      ][bi];
      if (distance > 10) toast(biomes[bi].name);
    }
    $('#distance').textContent = Math.floor(distance) + ' m';
    $('#shards').textContent = shards;
    $('#health').textContent = '● '.repeat(Math.max(0, hp));
    $('#progress').style.width = ((distance % SPAN) / SPAN) * 100 + '%';
  }
  if (state === 'menu' || state === 'run') updateShrine(dt, distance);
  if (state === 'run') {
    destruction.update(dt);
    skyOmen.update(distance, dt);
    lakeRipples.update(dt, distance);
    impactFeedback.update(dt);
    ambience.update(distance, hero.position.z, dt);
  }
  updateObstacleCue();
  chainStatus.hidden = state !== 'run' || smashChain.count < 2;
  if (!chainStatus.hidden) {
    const label =
      'Rombolási lánc ' +
      smashChain.count +
      ' · +' +
      smashChain.bonus +
      ' szilánk';
    if (chainLabel.textContent !== label) chainLabel.textContent = label;
    chainTime.style.width = smashChain.progress * 100 + '%';
  }
  updateEncounterCue(
    objects,
    x,
    hero.position.z,
    save.creatures,
    creatureRun.discoveries,
    state === 'run',
  );
  const z = hero.position.z;
  if (state === 'menu') {
    hero.position.set(2, 0, 0);
    monk.pose();
    camera.position.set(16, 9, 25);
    camera.lookAt(0, 2, -23);
  } else if (state === 'run') {
    followRunner({
      x,
      z,
      jumpHeight: jumpY,
      speed,
      dt,
      reducedMotion: reducedMotion?.matches,
    });
  }
  skyOmen.place(camera);
  sun.position.set(x - 35, 65, z - 50);
  sun.target.position.set(x, 0, z - 30);
  renderer.render(scene, camera);
}
frame();
