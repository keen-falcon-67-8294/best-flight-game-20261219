// The valley from the chase camera: sky and sun, rim hills, a patchwork of
// fields with the river running through, villages and tree clumps, the rings
// and the landing strip — all projected from the plane's heading and height.

import { PALETTE, WORLD } from './config.js';
import { cellHash } from './random.js';
import { riverCentreX, terrainHeight, turnTo } from './world.js';
import { drawPlane, drawPlaneShadow } from './plane.js';
import { drawHud, drawScreen } from './hud.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_HELP = 'help';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_OVER = 'over';

const FIELD_COLOURS = [PALETTE.fieldA, PALETTE.fieldB, PALETTE.fieldC, PALETTE.fieldD, '#8fae4e', '#b5a55e', '#c2a15a', '#77984b', '#a3905a', '#5f8a4c'];

function parseColour(colour) {
  if (colour.startsWith('#')) {
    const n = parseInt(colour.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  return colour.match(/\d+/g).map(Number);
}

function mix(colourA, colourB, t) {
  const [ar, ag, ab] = parseColour(colourA);
  const [br, bg, bb] = parseColour(colourB);
  const a = (ar << 16) | (ag << 8) | ab;
  const b = (br << 16) | (bg << 8) | bb;
  const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t);
  const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t);
  const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas, world) {
  const ctx = canvas.getContext('2d');
  let width = 1280;
  let height = 800;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  /** Camera projection for the current frame. */
  function makeCamera(state) {
    const p = state.plane;
    const focal = height * 1.12;
    const horizon = height * 0.44 + p.pitch * height * 0.16;
    const camAlt = p.alt + 16;
    const sinH = Math.sin(p.heading);
    const cosH = Math.cos(p.heading);
    return {
      focal,
      horizon,
      cx: width / 2,
      project(x, z, alt) {
        const dx = x - p.x;
        const dz = z - p.z;
        const forward = dx * sinH + dz * cosH;
        if (forward < 6) return null;
        const right = dx * cosH - dz * sinH;
        return {
          x: width / 2 + (right / forward) * focal,
          y: horizon - ((alt - camAlt) / forward) * focal,
          forward,
          scale: focal / forward,
        };
      },
      // World point from camera-space forward/right offsets, on the terrain.
      groundPoint(forward, right) {
        const x = p.x + sinH * forward + cosH * right;
        const z = p.z + cosH * forward - sinH * right;
        return { x, z, alt: terrainHeight(x, z) };
      },
    };
  }

  function drawSky(state, cam) {
    const dusk = state.stage.dusk;
    const grad = ctx.createLinearGradient(0, 0, 0, cam.horizon + height * 0.2);
    grad.addColorStop(0, mix(PALETTE.skyTop, '#2b3a6e', dusk));
    grad.addColorStop(0.55, mix(PALETTE.skyMid, '#7a6aa8', dusk));
    grad.addColorStop(1, mix(PALETTE.skyLow, '#f08a4b', dusk));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Sun low in the west; it swings across the sky as the pilot turns.
    const sunBearing = -Math.PI / 2 + 0.5;
    const rel = turnTo(state.plane.heading, sunBearing);
    if (Math.abs(rel) < 1.25) {
      const sx = width / 2 + Math.tan(rel) * cam.focal;
      const sy = cam.horizon - height * (0.3 - dusk * 0.17);
      const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, height * 0.42);
      glow.addColorStop(0, 'rgba(255,236,180,0.85)');
      glow.addColorStop(0.25, 'rgba(255,214,140,0.32)');
      glow.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = PALETTE.sun;
      ctx.beginPath();
      ctx.arc(sx, sy, height * 0.038, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant rim hills, two silhouettes that parallax with heading.
    drawRidge(state, cam, 0.055, mix(PALETTE.hillFar, '#4a4a78', dusk), 1.9);
    drawRidge(state, cam, 0.1, mix(PALETTE.hillNear, '#3d4a55', dusk), 3.7);
  }

  function drawRidge(state, cam, amp, colour, seed) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-4, cam.horizon + 2);
    const steps = 48;
    for (let i = 0; i <= steps; i += 1) {
      const frac = i / steps;
      const bearing = state.plane.heading + (frac - 0.5) * 1.9;
      const h =
        Math.sin(bearing * 3.1 + seed) * 0.55 +
        Math.sin(bearing * 7.3 + seed * 2.2) * 0.3 +
        Math.sin(bearing * 15.7 + seed * 4.1) * 0.15;
      const y = cam.horizon - height * amp * (0.55 + Math.max(0, h));
      ctx.lineTo(frac * (width + 8) - 4, y);
    }
    ctx.lineTo(width + 4, cam.horizon + 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawTerrain(state, cam) {
    // Ground base below the horizon first, so gaps at the edges never show sky.
    const base = ctx.createLinearGradient(0, cam.horizon, 0, height);
    base.addColorStop(0, mix('#8aa860', '#5d5a72', state.stage.dusk * 0.7));
    base.addColorStop(1, mix('#5f7f42', '#3e4450', state.stage.dusk * 0.7));
    ctx.fillStyle = base;
    ctx.fillRect(0, cam.horizon, width, height - cam.horizon);

    // A mesh of terrain quads in camera space, far rows first. Each quad takes
    // a field colour from its world cell, or river blue near the water line.
    const forwards = [26, 48, 78, 118, 170, 238, 324, 432, 566, 732, 940, 1200, 1530, 1950, 2480, 3160, 4000];
    const rights = [-2.1, -1.55, -1.12, -0.8, -0.55, -0.36, -0.2, -0.07, 0.07, 0.2, 0.36, 0.55, 0.8, 1.12, 1.55, 2.1];
    const rows = forwards.map((forward) =>
      rights.map((r) => {
        const right = r * forward;
        const gp = cam.groundPoint(forward, right);
        const pt = cam.project(gp.x, gp.z, gp.alt);
        return { ...gp, sx: pt.x, sy: pt.y, forward };
      }),
    );
    const fogColour = mix(PALETTE.skyLow, '#e08a5a', state.stage.dusk);
    for (let i = rows.length - 2; i >= 0; i -= 1) {
      for (let j = 0; j < rights.length - 1; j += 1) {
        const a = rows[i][j];
        const b = rows[i][j + 1];
        const c = rows[i + 1][j + 1];
        const d = rows[i + 1][j];
        const midX = (a.x + c.x) / 2;
        const midZ = (a.z + c.z) / 2;
        const cellX = Math.floor(midX / 310);
        const cellZ = Math.floor(midZ / 310);
        let colour = FIELD_COLOURS[Math.floor(cellHash(cellX, cellZ, 3) * FIELD_COLOURS.length)];
        const riverOff = Math.abs(midX - riverCentreX(midZ));
        if (riverOff < 105) colour = PALETTE.river;
        else if (riverOff < 165) colour = '#7d9c62';
        const shade = Math.min(0.22, Math.max(0, (c.alt - a.alt) / 260));
        colour = mix(colour, '#42582f', shade);
        const fog = Math.min(0.82, (a.forward / WORLD.viewDistance) ** 1.6);
        ctx.fillStyle = mix(colour, fogColour, fog * 0.85);
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.lineTo(c.sx, c.sy);
        ctx.lineTo(d.sx, d.sy);
        ctx.closePath();
        ctx.fill();
      }
    }
    drawRiver(state, cam);
    drawRoad(state, cam);
  }

  function drawRiver(state, cam) {
    // The river as a blue ribbon following its centre line, with pale banks.
    const p = state.plane;
    ctx.lineCap = 'round';
    for (const [widthM, colour] of [[168, 'rgba(214,226,196,0.75)'], [140, PALETTE.river], [80, '#57a8c9']]) {
      ctx.strokeStyle = colour;
      let prev = null;
      for (let z = Math.floor((p.z - 2800) / 180) * 180; z < p.z + 4400; z += 180) {
        const x = riverCentreX(z);
        const pt = cam.project(x, z, terrainHeight(x, z) + 2);
        if (pt && prev && pt.forward < WORLD.viewDistance && pt.forward > 55 && prev.forward > 55
          && Math.hypot(pt.x - prev.x, pt.y - prev.y) < width * 0.9) {
          ctx.lineWidth = Math.min(height * 0.42, Math.max(1, widthM * pt.scale));
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(pt.x, pt.y);
          ctx.stroke();
        }
        prev = pt;
      }
    }
  }

  function drawRoad(state, cam) {
    // A pale road shadowing the river, drawn as tapering segments.
    const p = state.plane;
    ctx.strokeStyle = 'rgba(216,204,178,0.75)';
    ctx.lineCap = 'round';
    let prev = null;
    for (let z = Math.floor((p.z - 2600) / 220) * 220; z < p.z + 4200; z += 220) {
      const x = riverCentreX(z) + 520;
      const pt = cam.project(x, z, terrainHeight(x, z) + 1.5);
      if (pt && prev && pt.forward < WORLD.viewDistance && pt.forward > 40 && prev.forward > 40
        && Math.hypot(pt.x - prev.x, pt.y - prev.y) < width * 0.9) {
        ctx.lineWidth = Math.min(90, Math.max(1, 13 * pt.scale));
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      }
      prev = pt;
    }
  }

  function drawScenery(state, cam) {
    const p = state.plane;
    const items = world.sceneryNear(p.x, p.z, 2400)
      .map((item) => ({ item, pt: cam.project(item.x, item.z, item.alt) }))
      .filter((entry) => entry.pt && entry.pt.forward < 2600 && entry.pt.x > -160 && entry.pt.x < width + 160)
      .sort((a, b) => b.pt.forward - a.pt.forward);
    for (const { item, pt } of items) {
      if (item.kind === 'trees') drawTrees(pt, item.seed);
      else drawBuilding(pt, item);
    }
  }

  function drawTrees(pt, seed) {
    const s = pt.scale;
    const count = 3 + Math.floor(seed * 4);
    for (let i = 0; i < count; i += 1) {
      const off = (cellHash(i, Math.floor(seed * 997), 5) - 0.5) * 90 * s;
      const h = (26 + cellHash(i, Math.floor(seed * 613), 9) * 22) * s;
      const x = pt.x + off;
      const y = pt.y + (cellHash(i, 31, 2) - 0.5) * 14 * s;
      ctx.fillStyle = '#5a4630';
      ctx.fillRect(x - 1.6 * s, y - h * 0.42, 3.2 * s, h * 0.42);
      const greens = ['#3f6b35', '#4d7d3c', '#5c8a44', '#6d9448'];
      ctx.fillStyle = greens[Math.floor(cellHash(i, 77, 4) * greens.length)];
      for (let blob = 0; blob < 3; blob += 1) {
        ctx.beginPath();
        ctx.arc(
          x + (blob - 1) * h * 0.2,
          y - h * (0.55 + blob * 0.16),
          h * (0.34 - blob * 0.05),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
  }

  function drawBuilding(pt, item) {
    const s = pt.scale;
    const w = (item.kind === 'barn' ? 52 : 38) * s;
    const h = (item.kind === 'barn' ? 30 : 24) * s;
    if (w < 2) return;
    const x = pt.x - w / 2;
    const y = pt.y - h;
    ctx.fillStyle = item.kind === 'barn' ? '#9c4a38' : '#efe3c8';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = item.kind === 'barn' ? '#6e3a30' : '#8a5a3c';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.08, y);
    ctx.lineTo(pt.x, y - h * 0.62);
    ctx.lineTo(x + w * 1.08, y);
    ctx.closePath();
    ctx.fill();
    // Lit windows, brighter as dusk falls.
    ctx.fillStyle = 'rgba(255,214,130,0.95)';
    const cols = Math.max(1, Math.floor(w / (13 * s)));
    for (let i = 0; i < cols; i += 1) {
      ctx.fillRect(x + w * 0.14 + i * w * 0.26, y + h * 0.34, Math.max(1, 5 * s), Math.max(1, 6 * s));
    }
    ctx.fillStyle = 'rgba(23,36,46,0.65)';
    ctx.fillRect(pt.x - 3.4 * s, pt.y - 13 * s, 6.8 * s, 13 * s);
  }

  function drawStrip(state, cam, time) {
    const strip = state.strip;
    const sinH = Math.sin(strip.heading);
    const cosH = Math.cos(strip.heading);
    const corner = (along, across) =>
      cam.project(
        strip.x + sinH * along + cosH * across,
        strip.z + cosH * along - sinH * across,
        strip.alt,
      );
    const c1 = corner(-strip.length / 2, -strip.width / 2);
    const c2 = corner(-strip.length / 2, strip.width / 2);
    const c3 = corner(strip.length / 2, strip.width / 2);
    const c4 = corner(strip.length / 2, -strip.width / 2);
    if (!c1 || !c2 || !c3 || !c4) return;
    const active = state.ringIndex >= state.rings.length;

    ctx.fillStyle = active ? '#4b5058' : '#5a5e63';
    ctx.beginPath();
    ctx.moveTo(c1.x, c1.y);
    ctx.lineTo(c2.x, c2.y);
    ctx.lineTo(c3.x, c3.y);
    ctx.lineTo(c4.x, c4.y);
    ctx.closePath();
    ctx.fill();

    // Threshold piano keys and centreline dashes, in strip space.
    ctx.fillStyle = '#f4ecd8';
    for (let i = -2; i <= 2; i += 1) {
      const a = corner(-strip.length / 2 + 8, i * 8 - 2.4);
      const b = corner(-strip.length / 2 + 46, i * 8 - 2.4);
      const c = corner(-strip.length / 2 + 46, i * 8 + 2.4);
      const d = corner(-strip.length / 2 + 8, i * 8 + 2.4);
      if (a && b && c && d) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    for (let along = -strip.length / 2 + 90; along < strip.length / 2 - 40; along += 84) {
      const a = corner(along, -1.6);
      const b = corner(along + 42, -1.6);
      const c = corner(along + 42, 1.6);
      const d = corner(along, 1.6);
      if (a && b && c && d) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(c.x, c.y);
        ctx.lineTo(d.x, d.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Edge lights: amber, pulsing gently when the strip is the objective.
    for (let along = -strip.length / 2; along <= strip.length / 2; along += 78) {
      for (const side of [-1, 1]) {
        const pt = corner(along, side * (strip.width / 2 + 3));
        if (!pt) continue;
        const r = Math.max(1.2, 2.6 * pt.scale * 0.32);
        const pulse = active ? 0.65 + Math.sin(time * 3.4 + along * 0.02) * 0.35 : 0.5;
        const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 4);
        g.addColorStop(0, `rgba(255,196,92,${0.75 * pulse})`);
        g.addColorStop(1, 'rgba(255,196,92,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd98a';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // A little windsock by the threshold, streaming with the stage wind.
    const sockBase = corner(-strip.length / 2 + 30, strip.width / 2 + 26);
    if (sockBase && sockBase.forward < 1600) {
      const s = sockBase.scale;
      ctx.strokeStyle = '#e8e0cc';
      ctx.lineWidth = Math.max(1, 2.4 * s * 0.3);
      ctx.beginPath();
      ctx.moveTo(sockBase.x, sockBase.y);
      ctx.lineTo(sockBase.x, sockBase.y - 34 * s * 0.42);
      ctx.stroke();
      const wave = Math.sin(time * 6) * 3 * s * 0.3;
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath();
      ctx.moveTo(sockBase.x, sockBase.y - 34 * s * 0.42);
      ctx.lineTo(sockBase.x + (16 + state.stage.wind * 2.4) * s * 0.42, sockBase.y - 30 * s * 0.42 + wave);
      ctx.lineTo(sockBase.x, sockBase.y - 26 * s * 0.42);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawRings(state, cam, time) {
    const drawn = [];
    for (let i = state.rings.length - 1; i >= state.ringIndex; i -= 1) {
      const ring = state.rings[i];
      const pt = cam.project(ring.x, ring.z, ring.alt);
      if (!pt || pt.forward > WORLD.viewDistance) continue;
      drawn.push({ ring, pt, next: i === state.ringIndex });
    }
    drawn.sort((a, b) => b.pt.forward - a.pt.forward);
    for (const { ring, pt, next } of drawn) {
      const r = Math.max(3, ring.radius * pt.scale);
      if (pt.x < -r * 1.4 || pt.x > width + r * 1.4 || pt.y < -r * 1.4 || pt.y > height + r) continue;
      const pulse = next ? 1 + Math.sin(time * 3.2) * 0.035 : 1;
      const rr = r * pulse;
      ctx.save();
      if (next) {
        ctx.shadowColor = 'rgba(255,176,64,0.9)';
        ctx.shadowBlur = Math.min(34, rr * 0.35);
      }
      // Hoop: outer amber band, cream inner band, teal pennants.
      ctx.lineWidth = Math.max(2, rr * 0.085);
      ctx.strokeStyle = next ? PALETTE.amber : 'rgba(29,122,111,0.55)';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, rr, rr * 0.94, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.2, rr * 0.04);
      ctx.strokeStyle = next ? '#fff3d0' : 'rgba(253,246,227,0.5)';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, rr * 0.93, rr * 0.875, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      if (next && rr > 26) {
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2 + time * 0.25;
          const px = pt.x + Math.cos(a) * rr;
          const py = pt.y + Math.sin(a) * rr * 0.94;
          const flutter = Math.sin(time * 7 + i * 1.7) * rr * 0.03;
          ctx.fillStyle = i % 2 ? PALETTE.teal : PALETTE.ember;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + Math.cos(a) * rr * 0.16, py + Math.sin(a) * rr * 0.16 + flutter);
          ctx.lineTo(px - Math.sin(a) * rr * 0.07, py + Math.cos(a) * rr * 0.07);
          ctx.closePath();
          ctx.fill();
        }
        // Centre chevrons pointing the way through.
        ctx.strokeStyle = 'rgba(255,243,208,0.85)';
        ctx.lineWidth = Math.max(2, rr * 0.045);
        for (const off of [-0.34, 0, 0.34]) {
          ctx.beginPath();
          ctx.moveTo(pt.x - rr * 0.16, pt.y + rr * off - rr * 0.09);
          ctx.lineTo(pt.x, pt.y + rr * off + rr * 0.05);
          ctx.lineTo(pt.x + rr * 0.16, pt.y + rr * off - rr * 0.09);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawClouds(state, cam, time) {
    const p = state.plane;
    const cell = 1500;
    const items = [];
    for (let gx = Math.floor((p.x - 4500) / cell); gx <= Math.floor((p.x + 4500) / cell); gx += 1) {
      for (let gz = Math.floor((p.z - 4500) / cell); gz <= Math.floor((p.z + 4500) / cell); gz += 1) {
        const h = cellHash(gx, gz, 23);
        if (h < 0.45) continue;
        const x = (gx + cellHash(gx, gz, 29)) * cell + Math.sin(time * 0.01 + h * 9) * 40;
        const z = (gz + cellHash(gx, gz, 31)) * cell;
        const alt = 470 + h * 130;
        const pt = cam.project(x, z, alt);
        if (pt && pt.forward > 520 && pt.forward < 4600) items.push({ pt, seed: h });
      }
    }
    items.sort((a, b) => b.pt.forward - a.pt.forward);
    for (const { pt, seed } of items) {
      const w = 340 * pt.scale;
      if (w < 8 || pt.x < -w || pt.x > width + w) continue;
      const dusk = state.stage.dusk;
      ctx.fillStyle = `rgba(${Math.round(255 - dusk * 60)},${Math.round(250 - dusk * 70)},${Math.round(240 - dusk * 40)},0.82)`;
      for (let i = 0; i < 5; i += 1) {
        const off = (i - 2) * w * 0.24;
        const r = w * (0.2 - Math.abs(i - 2) * 0.035) * (0.85 + cellHash(i, Math.floor(seed * 991), 3) * 0.3);
        ctx.beginPath();
        ctx.ellipse(pt.x + off, pt.y + Math.abs(i - 2) * w * 0.03, r, r * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = `rgba(240,180,140,${0.1 + dusk * 0.22})`;
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + w * 0.07, w * 0.42, w * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(state, screen, best, time) {
    const cam = makeCamera(state);
    const p = state.plane;
    drawSky(state, cam);
    drawTerrain(state, cam);
    drawStrip(state, cam, time);
    drawScenery(state, cam);
    drawRings(state, cam, time);
    drawClouds(state, cam, time);

    // The Kestrel, centre frame, with her ground shadow.
    const groundAlt = terrainHeight(p.x, p.z);
    const shadowPt = cam.project(p.x, p.z, groundAlt);
    if (shadowPt) {
      const heightAbove = Math.max(0, p.alt - groundAlt);
      const alpha = Math.max(0, 0.34 - heightAbove / 900);
      drawPlaneShadow(ctx, width / 2, shadowPt.y, Math.min(190, 60 + heightAbove * 0.16), alpha);
    }
    const planeScale = Math.min(width, height) / 980;
    drawPlane(
      ctx,
      width / 2,
      height * 0.615,
      planeScale,
      p.bank,
      p.pitch,
      p.propAngle,
      time,
      p.throttle,
    );

    // Gentle vignette so the instruments sit in a cockpit-dark frame.
    const vig = ctx.createRadialGradient(width / 2, height * 0.52, height * 0.42, width / 2, height * 0.52, height * 0.98);
    vig.addColorStop(0, 'rgba(10,18,24,0)');
    vig.addColorStop(1, 'rgba(10,18,24,0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_HELP) {
      drawHud(ctx, state, world, width, height, time);
    }
    if (screen !== SCREEN_PLAY) {
      drawScreen(ctx, state, screen, best, width, height, time);
    }
  }

  return { draw, resize };
}
