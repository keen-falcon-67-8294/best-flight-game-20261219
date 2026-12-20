// Instruments and screens: the lit panel along the bottom (airspeed, horizon,
// altimeter, fuel, hull, throttle), compass and speed/altitude tapes, the
// objective marker, and the title / pause / help / results cards.

import { PALETTE, STAGES } from './config.js';
import { headingDegrees, terrainHeight, turnTo } from './world.js';

const FONT = 'Georgia, "Times New Roman", serif';
const SANS = '"Trebuchet MS", Verdana, sans-serif';

function panel(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
}

function gaugeFace(ctx, cx, cy, r, label) {
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.45);
  glow.addColorStop(0, 'rgba(255,217,138,0.28)');
  glow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d151b';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  const face = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.15, cx, cy, r);
  face.addColorStop(0, '#fffaf0');
  face.addColorStop(1, PALETTE.gaugeFace);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `700 ${Math.max(9, r * 0.21)}px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r * 0.62);
}

function needle(ctx, cx, cy, r, angle, colour = PALETTE.ember) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * r * 0.18, cy - Math.sin(angle) * r * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * r * 0.82, cy + Math.sin(angle) * r * 0.82);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.11, 0, Math.PI * 2);
  ctx.fill();
}

function dialTicks(ctx, cx, cy, r, count, startAngle, sweep, labels) {
  ctx.fillStyle = PALETTE.ink;
  ctx.strokeStyle = 'rgba(23,36,46,0.75)';
  for (let i = 0; i <= count; i += 1) {
    const a = startAngle + (i / count) * sweep;
    const major = i % 2 === 0;
    ctx.lineWidth = major ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * (major ? 0.78 : 0.85), cy + Math.sin(a) * r * (major ? 0.78 : 0.85));
    ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
    ctx.stroke();
    if (labels && labels[i] !== undefined) {
      ctx.font = `700 ${r * 0.24}px ${SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labels[i], cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
    }
  }
  ctx.textBaseline = 'alphabetic';
}

function drawCompass(ctx, state, width) {
  const w = Math.min(520, width * 0.44);
  const x = width / 2 - w / 2;
  const y = 14;
  panel(ctx, x, y, w, 44, 10, 'rgba(16,26,33,0.72)', 'rgba(201,168,106,0.65)');
  const heading = headingDegrees(state.plane.heading);
  const pxPerDeg = w / 110;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 6, y + 4, w - 12, 36);
  ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const deg = Math.round((heading + d) / 5) * 5;
    const offset = ((deg - heading + 540) % 360) - 180;
    const sx = width / 2 + offset * pxPerDeg;
    const norm = ((deg % 360) + 360) % 360;
    const cardinal = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[norm];
    ctx.strokeStyle = 'rgba(253,246,227,0.8)';
    ctx.lineWidth = cardinal ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, y + 30);
    ctx.lineTo(sx, y + (cardinal ? 20 : 25));
    ctx.stroke();
    if (cardinal || norm % 30 === 0) {
      ctx.fillStyle = cardinal === 'N' ? PALETTE.amber : PALETTE.cream;
      ctx.font = `700 ${cardinal ? 17 : 13}px ${SANS}`;
      ctx.fillText(cardinal || String(norm / 10), sx, y + 17);
    }
  }
  ctx.restore();
  // Lubber line and digital heading.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 7, y + 44);
  ctx.lineTo(width / 2 + 7, y + 44);
  ctx.lineTo(width / 2, y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.font = `700 15px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')}°`, width / 2, y + 62);
}

function drawTape(ctx, x, y, h, value, step, label, unit, dangerBelow) {
  const w = 74;
  panel(ctx, x, y, w, h, 10, 'rgba(16,26,33,0.68)', 'rgba(201,168,106,0.55)');
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 4, y + 6, w - 8, h - 12);
  ctx.clip();
  const pxPerUnit = h / (step * 6);
  const first = Math.floor((value - step * 3.4) / step) * step;
  ctx.textAlign = 'center';
  for (let v = first; v < value + step * 3.6; v += step) {
    if (v < 0) continue;
    const sy = y + h / 2 - (v - value) * pxPerUnit;
    const major = Math.round(v / step) % 2 === 0;
    ctx.strokeStyle = dangerBelow !== null && v < dangerBelow ? '#ff7a5c' : 'rgba(253,246,227,0.75)';
    ctx.lineWidth = major ? 2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(x + w - 16, sy);
    ctx.lineTo(x + w - (major ? 30 : 23), sy);
    ctx.stroke();
    if (major) {
      ctx.fillStyle = PALETTE.cream;
      ctx.font = `600 13px ${SANS}`;
      ctx.fillText(String(Math.round(v)), x + 24, sy + 4.5);
    }
  }
  ctx.restore();
  // Current value window.
  panel(ctx, x + 6, y + h / 2 - 17, w - 12, 34, 7, 'rgba(242,163,60,0.92)', null);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `800 19px ${SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(value)), x + w / 2, y + h / 2 + 7);
  ctx.fillStyle = 'rgba(253,246,227,0.9)';
  ctx.font = `700 11px ${SANS}`;
  ctx.fillText(`${label} ${unit}`, x + w / 2, y - 8);
}

function drawObjective(ctx, state, world, width, time) {
  const objective = world.objective();
  const p = state.plane;
  const bearing = Math.atan2(objective.x - p.x, objective.z - p.z);
  const rel = turnTo(p.heading, bearing);
  const dist = world.distanceToObjective();
  const cx = width / 2;
  const cy = 112;
  // Direction arrow: points where to turn, up means straight ahead.
  ctx.save();
  ctx.translate(cx - 118, cy);
  ctx.rotate(rel);
  ctx.fillStyle = objective.kind === 'ring' ? PALETTE.amber : '#7ee2a8';
  ctx.strokeStyle = 'rgba(16,26,33,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 10);
  ctx.lineTo(0, 4);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  const label = objective.kind === 'ring'
    ? `RING ${state.ringIndex + 1} OF ${state.rings.length}`
    : 'LAND ON THE STRIP';
  const distText = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
  const altDiff = Math.round(objective.alt - p.alt);
  const altText = objective.kind === 'ring'
    ? `  ${altDiff >= 0 ? '▲' : '▼'} ${Math.abs(altDiff)} m`
    : '';
  panel(ctx, cx - 92, cy - 21, 252, 42, 10, 'rgba(16,26,33,0.66)', 'rgba(201,168,106,0.5)');
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `800 16px ${SANS}`;
  ctx.fillText(label, cx - 78, cy - 1);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 15px ${SANS}`;
  ctx.fillText(`${distText}${altText}`, cx - 78, cy + 17);
  void time;
}

function drawPanel(ctx, state, width, height) {
  const p = state.plane;
  const panelH = Math.min(138, height * 0.19);
  const y = height - panelH;
  const grad = ctx.createLinearGradient(0, y, 0, height);
  grad.addColorStop(0, '#2c3e4a');
  grad.addColorStop(0.14, PALETTE.panel);
  grad.addColorStop(1, PALETTE.panelEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, y, width, panelH);
  ctx.fillStyle = '#c9a86a';
  ctx.fillRect(0, y, width, 2.5);
  // Rivets along the top edge.
  ctx.fillStyle = 'rgba(220,196,150,0.55)';
  for (let x = 26; x < width; x += 92) {
    ctx.beginPath();
    ctx.arc(x, y + 11, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const cy = y + panelH * 0.56;
  const r = Math.min(46, panelH * 0.36);
  const spacing = Math.min(150, width * 0.135);
  const startX = width / 2 - spacing * 2;

  // Airspeed, knots.
  const knots = p.speed * 1.944;
  gaugeFace(ctx, startX, cy, r, 'KNOTS');
  dialTicks(ctx, startX, cy, r, 10, Math.PI * 0.75, Math.PI * 1.5,
    ['0', '', '40', '', '80', '', '120', '', '160', '', '200']);
  needle(ctx, startX, cy, r, Math.PI * 0.75 + Math.min(1, knots / 200) * Math.PI * 1.5);

  // Artificial horizon.
  const hx = startX + spacing;
  gaugeFace(ctx, hx, cy, r, 'HORIZON');
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, cy, r * 0.96, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(hx, cy);
  ctx.rotate(-p.bank);
  const pitchPx = p.pitch * r * 0.55;
  ctx.fillStyle = '#4a86b8';
  ctx.fillRect(-r * 1.3, -r * 1.3 + pitchPx, r * 2.6, r * 1.3);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r * 1.3, pitchPx, r * 2.6, r * 1.3);
  ctx.strokeStyle = '#fff6d8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-r * 1.3, pitchPx);
  ctx.lineTo(r * 1.3, pitchPx);
  ctx.stroke();
  ctx.lineWidth = 1.4;
  for (const off of [-0.45, -0.22, 0.22, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.3, pitchPx + off * r);
    ctx.lineTo(r * 0.3, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aeroplane symbol over the horizon ball.
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - r * 0.62, cy);
  ctx.lineTo(hx - r * 0.2, cy);
  ctx.lineTo(hx - r * 0.2, cy + r * 0.14);
  ctx.moveTo(hx + r * 0.62, cy);
  ctx.lineTo(hx + r * 0.2, cy);
  ctx.lineTo(hx + r * 0.2, cy + r * 0.14);
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(hx, cy, 3.4, 0, Math.PI * 2);
  ctx.fill();

  // Altimeter, feet, with a long and short hand.
  const ax = startX + spacing * 2;
  const feet = p.alt * 3.281;
  gaugeFace(ctx, ax, cy, r, 'ALT FT');
  dialTicks(ctx, ax, cy, r, 10, -Math.PI / 2, Math.PI * 2,
    ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '']);
  needle(ctx, ax, cy, r * 0.62, -Math.PI / 2 + (feet / 10000) * Math.PI * 2, PALETTE.ink);
  needle(ctx, ax, cy, r, -Math.PI / 2 + ((feet % 1000) / 1000) * Math.PI * 2);

  // Fuel and hull as paired arc gauges.
  const fx = startX + spacing * 3;
  gaugeFace(ctx, fx, cy, r, 'FUEL');
  dialTicks(ctx, fx, cy, r, 8, Math.PI * 0.8, Math.PI * 1.4,
    ['E', '', '', '', '½', '', '', '', 'F']);
  needle(ctx, fx, cy, r, Math.PI * 0.8 + Math.max(0, Math.min(1, p.fuel / 100)) * Math.PI * 1.4,
    p.fuel < 18 ? '#d93b2b' : PALETTE.ember);

  const ux = startX + spacing * 4;
  gaugeFace(ctx, ux, cy, r, 'HULL');
  dialTicks(ctx, ux, cy, r, 8, Math.PI * 0.8, Math.PI * 1.4,
    ['0', '', '', '', '50', '', '', '', '100']);
  needle(ctx, ux, cy, r, Math.PI * 0.8 + Math.max(0, Math.min(1, p.hull / 100)) * Math.PI * 1.4,
    p.hull < 35 ? '#d93b2b' : PALETTE.teal);

  // Throttle quadrant at the right end of the panel.
  const tx = Math.min(width - 66, ux + spacing * 0.78);
  if (tx > ux + 52) {
    panel(ctx, tx - 24, cy - r - 6, 48, r * 2 + 12, 9, 'rgba(13,21,27,0.85)', 'rgba(201,168,106,0.6)');
    ctx.fillStyle = 'rgba(253,246,227,0.85)';
    ctx.font = `700 10px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('THR', tx, cy - r + 8);
    const slotTop = cy - r + 16;
    const slotH = r * 2 - 26;
    ctx.fillStyle = '#0a1116';
    ctx.fillRect(tx - 4, slotTop, 8, slotH);
    const leverY = slotTop + slotH * (1 - p.throttle);
    ctx.strokeStyle = '#c9a86a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tx, slotTop + slotH);
    ctx.lineTo(tx, leverY);
    ctx.stroke();
    const knob = ctx.createRadialGradient(tx - 4, leverY - 4, 2, tx, leverY, 13);
    knob.addColorStop(0, '#ffd98a');
    knob.addColorStop(1, '#b97a26');
    ctx.fillStyle = knob;
    ctx.beginPath();
    ctx.arc(tx, leverY, 11, 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical speed readout tucked left of the airspeed dial.
  const vx = startX - spacing * 0.78;
  if (vx > 70) {
    ctx.fillStyle = 'rgba(253,246,227,0.9)';
    ctx.font = `700 11px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText('CLIMB', vx, cy - r + 4);
    ctx.fillStyle = p.vSpeed < -9 ? '#ff8a6a' : PALETTE.cream;
    ctx.font = `800 20px ${SANS}`;
    const fpm = Math.round(p.vSpeed * 196.85 / 50) * 50;
    ctx.fillText(`${fpm > 0 ? '+' : ''}${fpm}`, vx, cy + 8);
    ctx.fillStyle = 'rgba(253,246,227,0.7)';
    ctx.font = `600 11px ${SANS}`;
    ctx.fillText('ft/min', vx, cy + 26);
  }
}

export function drawHud(ctx, state, world, width, height, time) {
  const p = state.plane;
  drawCompass(ctx, state, width);
  drawObjective(ctx, state, world, width, time);

  const tapeH = Math.min(300, height * 0.42);
  const tapeY = height * 0.3;
  drawTape(ctx, 18, tapeY, tapeH, p.speed * 1.944, 10, 'SPEED', 'kt', 43);
  drawTape(ctx, width - 92, tapeY, tapeH, p.alt * 3.281, 200, 'ALT', 'ft', null);

  // Score block, top left.
  panel(ctx, 18, 14, 228, 86, 12, 'rgba(16,26,33,0.68)', 'rgba(201,168,106,0.55)');
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(253,246,227,0.78)';
  ctx.font = `700 12px ${SANS}`;
  ctx.fillText(`SORTIE ${state.stageIndex + 1} · ${state.stage.name.toUpperCase()}`, 34, 38);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `800 30px ${SANS}`;
  ctx.fillText(String(state.score).padStart(6, '0'), 34, 70);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 14px ${SANS}`;
  const streakText = state.streak > 1 ? `  ·  streak ×${state.streak}` : '';
  ctx.fillText(`rings ${state.ringsFlown}/${state.rings.length}${streakText}`, 34, 92);

  // Clock and wind, top right.
  panel(ctx, width - 246, 14, 228, 86, 12, 'rgba(16,26,33,0.68)', 'rgba(201,168,106,0.55)');
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(253,246,227,0.78)';
  ctx.font = `700 12px ${SANS}`;
  ctx.fillText('SORTIE TIME', width - 34, 38);
  const mins = Math.floor(state.time / 60);
  const secs = Math.floor(state.time % 60);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `800 30px ${SANS}`;
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, width - 34, 70);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 14px ${SANS}`;
  const windKt = Math.round(state.stage.wind * 1.944);
  ctx.fillText(windKt > 0 ? `crosswind ${windKt} kt` : 'calm air', width - 34, 92);

  // Centre message from the world ("Dead centre! +475").
  if (state.messageTime > 0 && state.message) {
    const alpha = Math.min(1, state.messageTime / 0.6);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = `800 ${Math.min(34, width * 0.032)}px ${FONT}`;
    const w = ctx.measureText(state.message).width + 52;
    panel(ctx, width / 2 - w / 2, height * 0.175, w, 52, 14, 'rgba(16,26,33,0.72)', 'rgba(242,163,60,0.8)');
    ctx.fillStyle = PALETTE.cream;
    ctx.fillText(state.message, width / 2, height * 0.175 + 36);
    ctx.restore();
  }

  // Warnings that matter, flashing where the pilot cannot miss them.
  const ground = terrainHeight(p.x, p.z);
  const warnings = [];
  if (p.stalled) warnings.push('STALL — nose down, add power');
  else if (p.alt - ground < 42 && p.vSpeed < -4) warnings.push('TERRAIN — pull up');
  if (p.fuel <= 0) warnings.push('ENGINE OUT — glide to the strip');
  else if (p.fuel < 16) warnings.push('LOW FUEL');
  if (p.hull < 35 && p.hull > 0) warnings.push('HULL BENT — land gently');
  if (warnings.length && Math.sin(time * 6) > -0.35) {
    ctx.textAlign = 'center';
    ctx.font = `800 21px ${SANS}`;
    const text = warnings.join('   ·   ');
    const w = ctx.measureText(text).width + 44;
    panel(ctx, width / 2 - w / 2, height * 0.2 + 62, w, 40, 11, 'rgba(120,28,16,0.82)', 'rgba(255,150,110,0.9)');
    ctx.fillStyle = '#ffe9d8';
    ctx.fillText(text, width / 2, height * 0.2 + 89);
  }

  drawPanel(ctx, state, width, height);
}

function card(ctx, width, height, w, h) {
  const x = width / 2 - w / 2;
  const y = height / 2 - h / 2;
  ctx.fillStyle = 'rgba(10,17,22,0.42)';
  ctx.fillRect(0, 0, width, height);
  panel(ctx, x + 6, y + 10, w, h, 22, 'rgba(8,13,17,0.45)', null);
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(30,46,58,0.96)');
  grad.addColorStop(1, 'rgba(17,28,36,0.97)');
  panel(ctx, x, y, w, h, 22, grad, 'rgba(201,168,106,0.85)');
  ctx.strokeStyle = 'rgba(242,163,60,0.5)';
  ctx.lineWidth = 1.4;
  panel(ctx, x + 10, y + 10, w - 20, h - 20, 16, null, 'rgba(242,163,60,0.45)');
  return { x, y, w, h };
}

function titleBlock(ctx, cx, y, big, small) {
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `700 15px ${SANS}`;
  ctx.fillText(small, cx, y);
  ctx.fillStyle = PALETTE.cream;
  ctx.font = `800 58px ${FONT}`;
  ctx.fillText(big, cx, y + 58);
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2.4;
  const w = ctx.measureText(big).width;
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, y + 76);
  ctx.lineTo(cx - 26, y + 76);
  ctx.moveTo(cx + 26, y + 76);
  ctx.lineTo(cx + w / 2, y + 76);
  ctx.stroke();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(cx - 14, y + 82);
  ctx.quadraticCurveTo(cx, y + 62, cx + 16, y + 80);
  ctx.quadraticCurveTo(cx, y + 76, cx - 14, y + 82);
  ctx.fill();
}

function statRows(ctx, cx, y, rows, width) {
  ctx.font = `600 19px ${SANS}`;
  rows.forEach(([label, value], i) => {
    const ry = y + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(253,246,227,0.78)';
    ctx.fillText(label, cx - width / 2, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.cream;
    ctx.font = `800 19px ${SANS}`;
    ctx.fillText(value, cx + width / 2, ry);
    ctx.font = `600 19px ${SANS}`;
    if (i < rows.length - 1) {
      ctx.strokeStyle = 'rgba(253,246,227,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - width / 2, ry + 12);
      ctx.lineTo(cx + width / 2, ry + 12);
      ctx.stroke();
    }
  });
  return y + rows.length * 34;
}

function promptLine(ctx, cx, y, text, time) {
  const pulse = 0.72 + Math.sin(time * 3.4) * 0.28;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = `800 21px ${SANS}`;
  ctx.fillText(text, cx, y);
  ctx.restore();
}

export function drawScreen(ctx, state, screen, best, width, height, time) {
  const cx = width / 2;
  if (screen === 'title') {
    const { y } = card(ctx, width, height, Math.min(760, width * 0.86), Math.min(620, height * 0.88));
    titleBlock(ctx, cx, y + 52, 'AMBER KESTREL', 'THE VALLEY MAIL RUN');
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(253,246,227,0.92)';
    ctx.font = `italic 600 19px ${FONT}`;
    ctx.fillText('Thread the amber rings over the river valley,', cx, y + 168);
    ctx.fillText('then put the little mail plane down on the strip.', cx, y + 194);
    const rows = [
      ['Stick — pitch & bank', 'Arrows / WASD / hold mouse'],
      ['Throttle', 'Shift · Ctrl   (or R / F, wheel)'],
      ['Centre of the ring', 'worth the most — streaks add up'],
      ['Mind the tank', 'fuel and hull carry the bonus'],
      ['Pause · Help · Mute', 'P · H · M'],
    ];
    const endY = statRows(ctx, cx, y + 248, rows, Math.min(560, width * 0.66));
    ctx.fillStyle = 'rgba(253,246,227,0.75)';
    ctx.font = `600 16px ${SANS}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      `Five sorties, first light to last: ${STAGES.map((s) => s.name).join(' · ')}`,
      cx,
      endY + 26,
    );
    if (best > 0) {
      ctx.fillStyle = PALETTE.amber;
      ctx.font = `700 16px ${SANS}`;
      ctx.fillText(`Best score ${best.toLocaleString('en-US')}`, cx, endY + 52);
    }
    promptLine(ctx, cx, y + Math.min(620, height * 0.88) - 34, 'Press Enter or click to fly', time);
    return;
  }

  if (screen === 'paused' || screen === 'help') {
    const { y } = card(ctx, width, height, Math.min(640, width * 0.84), Math.min(520, height * 0.84));
    titleBlock(ctx, cx, y + 48, screen === 'help' ? 'HOW TO FLY' : 'PAUSED', 'AMBER KESTREL');
    const rows = [
      ['Pitch & bank', 'Arrows / WASD / hold mouse'],
      ['Throttle up / down', 'Shift / Ctrl · R / F · wheel'],
      ['Too slow', 'she stalls — nose down, power on'],
      ['Rings', 'fly them in order, centre pays best'],
      ['Landing', 'slow, flat, along the strip'],
      ['A heavy bounce', 'bends the hull — twice is too much'],
      ['Fuel', 'full throttle drinks it'],
    ];
    statRows(ctx, cx, y + 196, rows, Math.min(520, width * 0.64));
    promptLine(ctx, cx, y + Math.min(520, height * 0.84) - 36, 'Press P or Enter to keep flying', time);
    return;
  }

  if (screen === 'clear') {
    const { y } = card(ctx, width, height, Math.min(640, width * 0.84), Math.min(540, height * 0.86));
    titleBlock(ctx, cx, y + 48, 'DOWN SAFE', `SORTIE ${state.stageIndex + 1} COMPLETE`);
    const next = STAGES[Math.min(state.stageIndex + 1, STAGES.length - 1)];
    const rows = [
      ['Score so far', state.score.toLocaleString('en-US')],
      ['Rings flown', `${state.ringsFlown}  (missed ${state.ringsMissed})`],
      ['Best streak', `×${state.bestStreak}`],
      ['Next sortie', next.name],
      ['Next challenge', `${next.rings} rings · tighter hoops${next.wind ? ' · crosswind' : ''}`],
    ];
    statRows(ctx, cx, y + 208, rows, Math.min(500, width * 0.62));
    promptLine(ctx, cx, y + Math.min(540, height * 0.86) - 38, 'Press Enter for the next sortie', time);
    return;
  }

  // Game over / final results.
  const crashed = state.outcome === 'crashed';
  const { y } = card(ctx, width, height, Math.min(660, width * 0.86), Math.min(580, height * 0.88));
  titleBlock(
    ctx,
    cx,
    y + 48,
    crashed ? 'INTO THE FIELD' : state.outcome === 'fuel' ? 'GLIDED IN DRY' : 'MAIL DELIVERED',
    crashed ? 'THE KESTREL IS BENT' : 'THE VALLEY RUN IS DONE',
  );
  const mins = Math.floor(state.totalTime / 60);
  const secs = Math.floor(state.totalTime % 60);
  const rows = [
    ['Final score', state.score.toLocaleString('en-US')],
    ['Best score', Math.max(best, state.score).toLocaleString('en-US')],
    ['Sorties landed', String(state.landings)],
    ['Rings flown', `${state.ringsFlown}  (missed ${state.ringsMissed})`],
    ['Best streak', `×${state.bestStreak}`],
    ['Time aloft', `${mins}:${String(secs).padStart(2, '0')}`],
  ];
  statRows(ctx, cx, y + 212, rows, Math.min(500, width * 0.62));
  promptLine(ctx, cx, y + Math.min(580, height * 0.88) - 38, 'Press Enter to fly again', time);
}
