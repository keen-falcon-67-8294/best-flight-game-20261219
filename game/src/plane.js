// The Kestrel herself, drawn from a chase camera: a high-wing mail plane in
// cream, amber and teal, with a spinning prop, lit nav lights and a shadow
// that tells the pilot how high the ground really is.

import { PALETTE } from './config.js';

/** Soft ellipse shadow on the ground beneath the plane. */
export function drawPlaneShadow(ctx, sx, sy, size, alpha) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#1c2b1e';
  ctx.beginPath();
  ctx.ellipse(sx, sy, size, size * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw the aeroplane centred at (cx, cy). scale ~1 at 800px tall.
 * bank rolls her, pitch raises the nose, propAngle spins the prop,
 * time blinks the beacon.
 */
export function drawPlane(ctx, cx, cy, scale, bank, pitch, propAngle, time, throttle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(bank * 0.82);
  ctx.scale(scale, scale);
  const noseLift = pitch * 14;
  ctx.translate(0, -noseLift * 0.4);

  // Exhaust puffs trailing from the cowl when the engine works hard.
  if (throttle > 0.45) {
    for (let i = 0; i < 5; i += 1) {
      const t = (time * 2.2 + i / 5) % 1;
      ctx.globalAlpha = (1 - t) * 0.15;
      ctx.fillStyle = '#e8e2d4';
      ctx.beginPath();
      ctx.ellipse(16 + t * 26, 24 + t * 70, 5 + t * 15, 4 + t * 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Main wing: long, slightly tapered, amber tips.
  const wingY = -36 - noseLift;
  const wingGrad = ctx.createLinearGradient(0, wingY - 16, 0, wingY + 30);
  wingGrad.addColorStop(0, '#fff8e6');
  wingGrad.addColorStop(0.55, PALETTE.cream);
  wingGrad.addColorStop(1, '#d9c9a3');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-252, wingY + 16);
  ctx.quadraticCurveTo(-258, wingY - 2, -238, wingY - 6);
  ctx.lineTo(-40, wingY - 16);
  ctx.lineTo(40, wingY - 16);
  ctx.lineTo(238, wingY - 6);
  ctx.quadraticCurveTo(258, wingY - 2, 252, wingY + 16);
  ctx.lineTo(60, wingY + 24);
  ctx.lineTo(-60, wingY + 24);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(23,36,46,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = PALETTE.amber;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 252, wingY + 16);
    ctx.quadraticCurveTo(side * 258, wingY - 2, side * 238, wingY - 6);
    ctx.lineTo(side * 196, wingY - 9);
    ctx.lineTo(side * 200, wingY + 19);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(-196, wingY + 12, 392, 5);

  ctx.strokeStyle = 'rgba(23,36,46,0.28)';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 92, wingY + 18);
    ctx.lineTo(side * 188, wingY + 15);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(23,36,46,0.72)';
  ctx.font = '700 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('AK·7', 142, wingY + 8);

  // Wing struts down to the lower fuselage.
  ctx.strokeStyle = '#8a7a5c';
  ctx.lineWidth = 4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 118, wingY + 20);
    ctx.lineTo(side * 30, 44);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 152, wingY + 19);
    ctx.lineTo(side * 30, 44);
    ctx.stroke();
  }

  // Tailplane, low and near the camera.
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(-98, 88);
  ctx.quadraticCurveTo(-102, 72, -84, 70);
  ctx.lineTo(84, 70);
  ctx.quadraticCurveTo(102, 72, 98, 88);
  ctx.lineTo(30, 96);
  ctx.lineTo(-30, 96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(23,36,46,0.3)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(-98, 81, 34, 8);
  ctx.fillRect(64, 81, 34, 8);

  // Fuselage: tapered body from cowl (top, far) to tail (bottom, near).
  const bodyGrad = ctx.createLinearGradient(-48, 0, 48, 0);
  bodyGrad.addColorStop(0, '#c9b58c');
  bodyGrad.addColorStop(0.32, PALETTE.cream);
  bodyGrad.addColorStop(0.55, '#fffaf0');
  bodyGrad.addColorStop(1, '#bfa87e');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-30, -64 - noseLift);
  ctx.quadraticCurveTo(-48, -18, -40, 34);
  ctx.quadraticCurveTo(-34, 78, -16, 98);
  ctx.lineTo(18, 98);
  ctx.quadraticCurveTo(36, 76, 42, 32);
  ctx.quadraticCurveTo(48, -20, 30, -64 - noseLift);
  ctx.quadraticCurveTo(0, -76 - noseLift, -30, -64 - noseLift);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(23,36,46,0.32)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Teal cheatlines sweeping along the flanks.
  ctx.strokeStyle = PALETTE.teal;
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 34, -34 - noseLift * 0.6);
    ctx.quadraticCurveTo(side * 44, 18, side * 26, 78);
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 36, -24 - noseLift * 0.6);
    ctx.quadraticCurveTo(side * 45, 22, side * 28, 80);
    ctx.stroke();
  }

  // Fin over the rear fuselage, teal with a cream disc and ember kestrel mark.
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.moveTo(-9, 96);
  ctx.quadraticCurveTo(-11, 52, 2, 30 - noseLift * 0.4);
  ctx.quadraticCurveTo(20, 44, 18, 96);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(23,36,46,0.3)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cream;
  ctx.beginPath();
  ctx.arc(5, 64, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ember;
  ctx.beginPath();
  ctx.moveTo(-3, 69);
  ctx.quadraticCurveTo(5, 55, 14, 67);
  ctx.quadraticCurveTo(6, 64, -3, 69);
  ctx.fill();

  // Cabin glazing: two side windows and the rear glass, sky reflected.
  const glass = ctx.createLinearGradient(0, -58, 0, -6);
  glass.addColorStop(0, '#bfe0f2');
  glass.addColorStop(0.6, '#5d8fb0');
  glass.addColorStop(1, '#33566e');
  ctx.fillStyle = glass;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, -56 - noseLift);
    ctx.lineTo(side * 34, -50 - noseLift);
    ctx.quadraticCurveTo(side * 40, -26, side * 36, -8);
    ctx.lineTo(side * 15, -10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(-13, -58 - noseLift);
  ctx.lineTo(13, -58 - noseLift);
  ctx.lineTo(14, -12);
  ctx.lineTo(-14, -12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.moveTo(-10, -56 - noseLift);
  ctx.lineTo(-2, -56 - noseLift);
  ctx.lineTo(-6, -16);
  ctx.lineTo(-12, -16);
  ctx.closePath();
  ctx.fill();

  // Pilot's head and headset, seen through the rear glass.
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath();
  ctx.arc(0, -30 - noseLift * 0.7, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22303a';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(0, -31 - noseLift * 0.7, 10.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = '#22303a';
  ctx.fillRect(-13, -34 - noseLift * 0.7, 5, 8);
  ctx.fillRect(8, -34 - noseLift * 0.7, 5, 8);

  // Engine cowl and the prop disc ahead of it, blades a translucent blur.
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath();
  ctx.ellipse(0, -66 - noseLift, 31, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.ellipse(0, -70 - noseLift, 10, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(0, -68 - noseLift);
  ctx.globalAlpha = 0.16 + throttle * 0.1;
  ctx.fillStyle = '#e9e2cf';
  ctx.beginPath();
  ctx.ellipse(0, 0, 86, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#4a3b28';
  ctx.lineWidth = 5;
  for (let i = 0; i < 2; i += 1) {
    const a = propAngle + i * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -80, Math.sin(a) * -27);
    ctx.lineTo(Math.cos(a) * 80, Math.sin(a) * 27);
    ctx.stroke();
  }
  ctx.restore();

  // Fixed gear legs and spats peeking below the belly.
  ctx.strokeStyle = '#5c4f38';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 26, 40);
    ctx.lineTo(side * 44, 78);
    ctx.stroke();
    ctx.fillStyle = PALETTE.teal;
    ctx.beginPath();
    ctx.ellipse(side * 46, 84, 10, 16, side * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#22282c';
    ctx.beginPath();
    ctx.ellipse(side * 46, 94, 8, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Navigation lights: red port, green starboard, white tail, blinking beacon.
  const blink = Math.sin(time * 5.2) > 0.55;
  const lights = [
    { x: -254, y: wingY + 8, colour: '#ff4b3e', glow: 12 },
    { x: 254, y: wingY + 8, colour: '#37e08b', glow: 12 },
    { x: 2, y: 98, colour: '#fff6d8', glow: 9 },
  ];
  if (blink) lights.push({ x: 4, y: 32 - noseLift * 0.4, colour: '#ff5a3c', glow: 16 });
  for (const light of lights) {
    const g = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, light.glow);
    g.addColorStop(0, light.colour);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(light.x, light.y, light.glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = light.colour;
    ctx.beginPath();
    ctx.arc(light.x, light.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
