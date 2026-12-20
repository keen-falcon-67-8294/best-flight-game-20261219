// Screenshot scenes behind ?shot=flight|title|landing|results. Each stages a
// real moment of the game — the plane placed on approach to a ring or the
// strip with a believable score and instruments — then the normal renderer
// paints it. Same seed, same frame.

import { SCREEN_CLEAR, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { terrainHeight } from './world.js';

function placeBeforeRing(world, ringIndex, distance, altOffset, bank) {
  const { state } = world;
  const ring = state.rings[ringIndex];
  const p = state.plane;
  p.x = ring.x - Math.sin(ring.heading) * distance;
  p.z = ring.z - Math.cos(ring.heading) * distance;
  p.alt = ring.alt + altOffset;
  p.heading = ring.heading;
  p.speed = 57;
  p.throttle = 0.74;
  p.pitch = 0.08;
  p.bank = bank;
  p.vSpeed = 2.1;
  p.fuel = 78;
  p.hull = 100;
  p.propAngle = 0.7;
  state.ringIndex = ringIndex;
  for (let i = 0; i < ringIndex; i += 1) state.rings[i].taken = true;
}

export function stageShot(name, world) {
  const { state } = world;
  if (name === 'title') {
    world.startStage(0, false);
    placeBeforeRing(world, 0, 620, 26, -0.18);
    state.score = 0;
    return { screen: SCREEN_TITLE, best: 12480, time: 4.2 };
  }
  if (name === 'landing') {
    world.startStage(2, false);
    // All rings flown, on final approach over the threshold lights.
    state.ringIndex = state.rings.length;
    state.rings.forEach((ring) => { ring.taken = true; });
    const strip = state.strip;
    const p = state.plane;
    p.x = strip.x - Math.sin(strip.heading) * 560;
    p.z = strip.z - Math.cos(strip.heading) * 560;
    p.alt = strip.alt + 74;
    p.heading = strip.heading + 0.04;
    p.speed = 39;
    p.throttle = 0.3;
    p.pitch = -0.16;
    p.bank = 0.07;
    p.vSpeed = -4.2;
    p.fuel = 34;
    p.hull = 88;
    p.propAngle = 2.1;
    state.score = 9640;
    state.ringsFlown = state.rings.length;
    state.streak = 5;
    state.time = 168;
    state.message = 'All rings flown — bring her home to the strip';
    state.messageTime = 3;
    return { screen: SCREEN_PLAY, best: 12480, time: 7.6 };
  }
  if (name === 'results') {
    world.startStage(1, false);
    placeBeforeRing(world, 2, 540, 18, 0.22);
    state.score = 14875;
    state.ringsFlown = 13;
    state.ringsMissed = 1;
    state.bestStreak = 7;
    state.landings = 2;
    state.totalTime = 402;
    state.outcome = 'landed';
    return { screen: SCREEN_OVER, best: 14875, time: 9.3 };
  }
  if (name === 'clear') {
    world.startStage(0, false);
    placeBeforeRing(world, 3, 520, 14, 0.16);
    state.score = 5210;
    state.ringsFlown = 6;
    state.bestStreak = 6;
    return { screen: SCREEN_CLEAR, best: 12480, time: 5.5 };
  }
  // Default 'flight': the cover — banked toward a big amber ring over the
  // river bend, village and fields below, instruments lit.
  world.startStage(0, false);
  placeBeforeRing(world, 1, 335, 16, 0.34);
  const p = state.plane;
  p.alt = Math.max(p.alt, terrainHeight(p.x, p.z) + 150);
  state.score = 1875;
  state.ringsFlown = 1;
  state.streak = 1;
  state.time = 47;
  state.message = 'Through the ring +475';
  state.messageTime = 2.6;
  return { screen: SCREEN_PLAY, best: 12480, time: 6.4 };
}
