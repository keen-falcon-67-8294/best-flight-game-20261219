// The valley and the sortie: terrain height, the ring course, the landing strip,
// and the flight model that moves the Kestrel through them.
//
// Coordinates: x east, z north, alt metres above datum. Heading is radians,
// 0 = north, growing clockwise (east is PI/2), like a compass.

import { PLANE, SCORE, STAGES, WORLD } from './config.js';
import { cellHash } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_RING = 1;
export const EVENT_RING_MISS = 2;
export const EVENT_LANDED = 4;
export const EVENT_CRASHED = 8;
export const EVENT_STALL = 16;
export const EVENT_FUEL_EMPTY = 32;
export const EVENT_STAGE_CLEAR = 64;

/**
 * Ground height at a point. A broad valley floor with rolling hills that rise
 * toward the edges, flattened near the river line so the water sits in a bed.
 */
export function terrainHeight(x, z) {
  const edge = Math.max(Math.abs(x), Math.abs(z)) / (WORLD.size / 2);
  const rim = Math.max(0, edge - 0.55) ** 2 * 900;
  const roll =
    Math.sin(x * 0.00042 + 1.7) * Math.cos(z * 0.00037 - 0.6) * 46 +
    Math.sin(x * 0.0016 - z * 0.0011) * 14 +
    Math.cos(z * 0.0023 + x * 0.0009) * 7;
  const riverDist = Math.abs(x - riverCentreX(z));
  const bed = Math.min(1, riverDist / 260);
  return 18 + rim + roll * (0.25 + 0.75 * bed) - (1 - bed) * 10;
}

/** The river snakes north through the valley; its centre line x for a given z. */
export function riverCentreX(z) {
  return Math.sin(z * 0.00055) * 900 + Math.sin(z * 0.0017 + 2.1) * 260;
}

/** Compass heading in degrees, 0-359. */
export function headingDegrees(heading) {
  const deg = (heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

/** Shortest signed turn from one heading to another, radians in [-PI, PI]. */
export function turnTo(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Build one sortie: a chain of rings wandering over the valley, then a strip
 * to land on. Ring altitudes vary so the pilot climbs and descends between them.
 */
function buildCourse(rng, stageIndex) {
  const stage = STAGES[Math.min(stageIndex, STAGES.length - 1)];
  const rings = [];
  let x = 0;
  let z = 0;
  let heading = rng.range(-0.4, 0.4);
  for (let i = 0; i < stage.rings; i += 1) {
    heading += rng.range(-0.85, 0.85);
    // Steer back toward the middle when the chain nears the rim hills.
    const dist = Math.hypot(x, z);
    if (dist > WORLD.size * 0.3) {
      const home = Math.atan2(-x, -z);
      heading += turnTo(heading, home) * 0.75;
    }
    const leg = WORLD.ringSpacing * rng.range(0.85, 1.2);
    x += Math.sin(heading) * leg;
    z += Math.cos(heading) * leg;
    const ground = terrainHeight(x, z);
    const alt = clamp(ground + rng.range(95, 300), 120, PLANE.ceiling - 90);
    rings.push({
      x, z, alt,
      radius: stage.ringRadius * rng.range(0.92, 1.08),
      heading,
      taken: false,
      missed: false,
    });
  }
  // The strip sits a leg beyond the last ring, aligned with the final approach.
  const stripHeading = heading + rng.range(-0.3, 0.3);
  let sx = x + Math.sin(stripHeading) * 1500;
  const sz = z + Math.cos(stripHeading) * 1500;
  // Keep the strip on dry land, clear of the river bed.
  const riverOff = sx - riverCentreX(sz);
  if (Math.abs(riverOff) < 520) sx += (riverOff >= 0 ? 1 : -1) * (520 - Math.abs(riverOff));
  // The strip is graded flat at the highest ground along its length.
  let stripAlt = 0;
  for (let along = -310; along <= 310; along += 62) {
    stripAlt = Math.max(
      stripAlt,
      terrainHeight(sx + Math.sin(stripHeading) * along, sz + Math.cos(stripHeading) * along),
    );
  }
  const strip = {
    x: sx,
    z: sz,
    heading: stripHeading,
    length: 620,
    width: 46,
    alt: stripAlt + 1.5,
  };
  return { rings, strip };
}

export function createWorld(rng) {
  const state = {
    stageIndex: 0,
    stage: STAGES[0],
    rings: [],
    strip: null,
    ringIndex: 0,          // next ring to fly; == rings.length means "go land"
    plane: null,
    score: 0,
    ringsFlown: 0,
    ringsMissed: 0,
    bestStreak: 0,
    streak: 0,
    time: 0,               // sortie clock
    totalTime: 0,
    message: '',
    messageTime: 0,
    lastRingQuality: 0,    // 0..1, how central the last ring was
    outcome: '',           // '', 'landed', 'crashed', 'fuel'
    rolling: false,        // touched down, rolling out on the strip
    touchdownSoftness: 0,
    landings: 0,
    windDir: 0,
  };

  function freshPlane() {
    return {
      x: 0,
      z: -1400,
      alt: PLANE.startAlt,
      heading: 0,
      speed: PLANE.startSpeed,
      throttle: 0.62,
      pitch: 0,            // -1 dive .. 1 climb (stick)
      bank: 0,             // radians
      vSpeed: 0,
      fuel: state.stage.fuel,
      hull: 100,
      stalled: false,
      propAngle: 0,
      groundRoll: false,
    };
  }

  function startStage(index, keepScore) {
    state.stageIndex = index;
    state.stage = STAGES[Math.min(index, STAGES.length - 1)];
    const course = buildCourse(rng, index);
    state.rings = course.rings;
    state.strip = course.strip;
    state.ringIndex = 0;
    state.plane = freshPlane();
    state.time = 0;
    state.outcome = '';
    state.rolling = false;
    state.message = '';
    state.messageTime = 0;
    state.windDir = rng.range(0, Math.PI * 2);
    if (!keepScore) {
      state.score = 0;
      state.ringsFlown = 0;
      state.ringsMissed = 0;
      state.bestStreak = 0;
      state.streak = 0;
      state.totalTime = 0;
      state.landings = 0;
    }
  }

  function say(text) {
    state.message = text;
    state.messageTime = 3.2;
  }

  /** The current objective: next ring, or the strip once rings are done. */
  function objective() {
    if (state.ringIndex < state.rings.length) {
      const ring = state.rings[state.ringIndex];
      return { kind: 'ring', x: ring.x, z: ring.z, alt: ring.alt, radius: ring.radius };
    }
    return { kind: 'strip', x: state.strip.x, z: state.strip.z, alt: state.strip.alt, radius: 0 };
  }

  function distanceToObjective() {
    const o = objective();
    const p = state.plane;
    return Math.hypot(o.x - p.x, o.z - p.z);
  }

  /**
   * Advance the flight by dt. input: { pitch, roll, throttleDelta } each -1..1
   * (throttleDelta is a rate). Returns an EVENT_* bitmask.
   */
  function step(dt, input) {
    const p = state.plane;
    if (state.outcome) return EVENT_NONE;
    if (state.rolling) return rollOut(dt);
    let events = EVENT_NONE;
    state.time += dt;
    state.totalTime += dt;
    if (state.messageTime > 0) state.messageTime -= dt;

    // Throttle lever and engine.
    p.throttle = clamp(p.throttle + input.throttleDelta * PLANE.throttleRate * dt, 0, 1);
    if (p.fuel <= 0) p.throttle = 0;
    const thrust = p.throttle * PLANE.accel;
    const gravityAlongPath = -p.pitch * 9.5; // climbing bleeds speed, diving gains it
    p.speed += (thrust - PLANE.drag * p.speed * p.speed + gravityAlongPath) * dt;
    p.speed = clamp(p.speed, 6, PLANE.maxSpeed + 18);

    // Fuel burn follows the throttle.
    if (p.fuel > 0) {
      p.fuel = Math.max(0, p.fuel - dt * (0.11 + p.throttle * 0.33));
      if (p.fuel === 0) {
        events |= EVENT_FUEL_EMPTY;
        say('Tank dry — glide her home!');
      }
    }

    // Stick: pitch and bank ease toward what the pilot asks for.
    const pitchTarget = clamp(input.pitch, -1, 1);
    p.pitch += clamp(pitchTarget - p.pitch, -PLANE.pitchRate * dt, PLANE.pitchRate * dt);
    const bankTarget = clamp(input.roll, -1, 1) * PLANE.maxBank;
    p.bank += clamp(bankTarget - p.bank, -PLANE.rollRate * dt, PLANE.rollRate * dt);

    // Stall: too slow and the nose drops whatever the stick says.
    const wasStalled = p.stalled;
    p.stalled = p.speed < PLANE.minSpeed;
    if (p.stalled && !wasStalled) events |= EVENT_STALL;

    const liftFactor = clamp(p.speed / PLANE.cruiseSpeed, 0.35, 1.25);
    let vSpeed = p.pitch * PLANE.climbRate * liftFactor;
    if (p.stalled) vSpeed = -17;
    // A banked wing lifts less; steep turns sink unless the pilot pulls.
    vSpeed -= Math.abs(Math.sin(p.bank)) * 5.5;
    p.vSpeed = vSpeed;
    p.alt += vSpeed * dt;
    if (p.alt > PLANE.ceiling) p.alt = PLANE.ceiling;

    // Heading follows bank; stronger at speed, gentler when slow.
    p.heading += Math.sin(p.bank) * PLANE.turnRate * clamp(p.speed / PLANE.cruiseSpeed, 0.5, 1.3) * dt;

    // Move over the ground, plus the stage crosswind pushing sideways.
    const wind = state.stage.wind;
    const wx = Math.sin(state.windDir) * wind;
    const wz = Math.cos(state.windDir) * wind;
    p.x += (Math.sin(p.heading) * p.speed + wx) * dt;
    p.z += (Math.cos(p.heading) * p.speed + wz) * dt;
    p.propAngle += dt * (6 + p.throttle * 46);

    events |= checkRing();
    events |= checkGround(dt);
    return events;
  }

  /** Rolling out after touchdown: brakes on, wings level, then score it. */
  function rollOut(dt) {
    const p = state.plane;
    state.time += dt;
    state.totalTime += dt;
    p.alt = state.strip.alt;
    p.vSpeed = 0;
    p.bank += (0 - p.bank) * Math.min(1, dt * 3);
    p.pitch += (0 - p.pitch) * Math.min(1, dt * 3);
    p.speed = Math.max(0, p.speed - 17 * dt);
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    p.propAngle += dt * (6 + p.throttle * 20);
    p.throttle = Math.max(0, p.throttle - dt * 0.8);
    if (p.speed > 3) return EVENT_NONE;
    state.rolling = false;
    state.outcome = 'landed';
    state.landings += 1;
    const bonus =
      SCORE.landingBase +
      Math.round(SCORE.landingGentle * state.touchdownSoftness) +
      Math.round(p.fuel * SCORE.fuelLeft) +
      Math.round(p.hull * SCORE.hullLeft) +
      Math.max(0, Math.round(state.stage.timeBonus - state.time * 4));
    state.score += bonus;
    say(`Down safe. Sortie bonus +${bonus}`);
    return EVENT_LANDED | EVENT_STAGE_CLEAR;
  }

  function checkRing() {
    if (state.ringIndex >= state.rings.length) return EVENT_NONE;
    const ring = state.rings[state.ringIndex];
    const p = state.plane;
    const dx = p.x - ring.x;
    const dz = p.z - ring.z;
    const dist = Math.hypot(dx, dz);
    const altOff = p.alt - ring.alt;
    // Threading the ring: close to its centre line in plan and height.
    if (dist < ring.radius * 0.55 && Math.abs(altOff) < ring.radius * 0.8) {
      const quality = clamp(1 - Math.hypot(dist, altOff) / ring.radius, 0, 1);
      ring.taken = true;
      state.ringIndex += 1;
      state.ringsFlown += 1;
      state.streak += 1;
      state.bestStreak = Math.max(state.bestStreak, state.streak);
      state.lastRingQuality = quality;
      const points = Math.round(SCORE.ringBase + SCORE.ringCentre * quality + state.streak * 25);
      state.score += points;
      say(quality > 0.72 ? `Dead centre! +${points}` : `Through the ring +${points}`);
      if (state.ringIndex >= state.rings.length) say('All rings flown — bring her home to the strip');
      return EVENT_RING;
    }
    // Flew well past it without threading: count the miss and move on, so one
    // bad line never ends a sortie — but the streak and the points are gone.
    const along = dx * Math.sin(ring.heading) + dz * Math.cos(ring.heading);
    if (along > ring.radius * 3.2 && dist > ring.radius * 2.4) {
      ring.missed = true;
      state.ringIndex += 1;
      state.ringsMissed += 1;
      state.streak = 0;
      say('Missed that ring — next one');
      if (state.ringIndex >= state.rings.length) say('Rings done — bring her home to the strip');
      return EVENT_RING_MISS;
    }
    return EVENT_NONE;
  }

  function checkGround(dt) {
    const p = state.plane;
    const ground = terrainHeight(p.x, p.z);
    const strip = state.strip;
    // Where are we relative to the strip, in strip coordinates?
    const dx = p.x - strip.x;
    const dz = p.z - strip.z;
    const alongStrip = dx * Math.sin(strip.heading) + dz * Math.cos(strip.heading);
    const acrossStrip = dx * Math.cos(strip.heading) - dz * Math.sin(strip.heading);
    const onStrip =
      Math.abs(alongStrip) < strip.length / 2 && Math.abs(acrossStrip) < strip.width / 2;
    const surface = onStrip ? strip.alt : ground;

    if (p.alt > surface + 1.2) {
      p.groundRoll = false;
      return EVENT_NONE;
    }

    const headingOff = Math.abs(turnTo(p.heading, strip.heading));
    const ringsDone = state.ringIndex >= state.rings.length;
    const gentle = p.vSpeed > -6.5 && p.speed < 46 && Math.abs(p.bank) < 0.35;

    if (onStrip && ringsDone && headingOff < 0.55 && gentle) {
      // A proper touchdown: hand over to the roll-out, which scores it.
      p.alt = surface;
      p.groundRoll = true;
      state.rolling = true;
      state.touchdownSoftness = clamp(1 - Math.abs(p.vSpeed) / 6.5, 0, 1);
      say('Touchdown — rolling out');
      return EVENT_NONE;
    }

    if (onStrip && !ringsDone && gentle && headingOff < 0.6) {
      // Touching down early is not a landing; bounce her back into the air.
      p.alt = surface + 2;
      p.pitch = Math.max(p.pitch, 0.25);
      p.hull = Math.max(0, p.hull - 6);
      say('Not yet — the rings come first!');
      return EVENT_NONE;
    }

    // Anything else at ground level is a prang. A slow, flat arrival in a
    // field bends the aeroplane; a fast or steep one ends the sortie.
    const survivable = p.vSpeed > -11 && p.speed < 58 && Math.abs(p.bank) < 0.6;
    if (survivable && p.hull > 30) {
      p.alt = surface + 3;
      p.speed = Math.max(PLANE.minSpeed + 4, p.speed * 0.72);
      p.pitch = 0.3;
      p.hull -= 34;
      state.streak = 0;
      say('Heavy bounce! Hull bent — climb away');
      return EVENT_NONE;
    }
    p.alt = surface;
    state.outcome = p.fuel <= 0 && p.speed < 30 ? 'fuel' : 'crashed';
    p.hull = 0;
    return EVENT_CRASHED;
  }

  /** Scenery anchors near a point, deterministic per cell: trees, houses, barns. */
  function sceneryNear(cx, cz, radius) {
    const cell = 260;
    const items = [];
    const x0 = Math.floor((cx - radius) / cell);
    const x1 = Math.floor((cx + radius) / cell);
    const z0 = Math.floor((cz - radius) / cell);
    const z1 = Math.floor((cz + radius) / cell);
    for (let gx = x0; gx <= x1; gx += 1) {
      for (let gz = z0; gz <= z1; gz += 1) {
        const h = cellHash(gx, gz, 7);
        if (h < 0.34) continue;
        const x = (gx + cellHash(gx, gz, 11)) * cell;
        const z = (gz + cellHash(gx, gz, 13)) * cell;
        if (Math.abs(x - riverCentreX(z)) < 130) continue; // keep the river clear
        const kind = h > 0.93 ? 'barn' : h > 0.86 ? 'house' : 'trees';
        items.push({ x, z, kind, seed: cellHash(gx, gz, 17), alt: terrainHeight(x, z) });
      }
    }
    return items;
  }

  startStage(0, false);
  return { state, step, startStage, objective, distanceToObjective, sceneryNear, say };
}
