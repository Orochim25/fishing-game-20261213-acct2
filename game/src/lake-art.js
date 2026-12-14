// Lantern Lake painter: layered parallax lake, dock, fisherman and fish.
// Everything is drawn with canvas paths and gradients — no image files.

export const W = 1280;
export const H = 800;
export const HORIZON = 438;
export const DOCK_Y = 592;
export const ANGLER_X = 296;

// Colour keyframes across the day: dawn -> noon -> sunset -> dusk.
const SKY_KEYS = [
  { at: 0.00, top: '#2c4a7c', mid: '#e88ca0', low: '#ffd9a0', sun: '#fff0c0', waterTop: '#7fb2c9', waterDeep: '#2e5f7a', mtnFar: '#5d7fa8', mtnNear: '#33506e', pine: '#22403a' },
  { at: 0.34, top: '#3d8fd1', mid: '#a8dcf2', low: '#eaf7ff', sun: '#fffbe8', waterTop: '#8fd0e0', waterDeep: '#2f7d9e', mtnFar: '#7ba7c9', mtnNear: '#46698a', pine: '#2a5a44' },
  { at: 0.67, top: '#4a3a7d', mid: '#e56b6f', low: '#ffb347', sun: '#ffd27a', waterTop: '#c97b6b', waterDeep: '#3d4a7a', mtnFar: '#6b5a8f', mtnNear: '#3c3462', pine: '#26384a' },
  { at: 1.00, top: '#101c3d', mid: '#2c3e6e', low: '#7a5a8c', sun: '#f4ecd8', waterTop: '#3d5a80', waterDeep: '#16283f', mtnFar: '#2c3d5e', mtnNear: '#1c2a44', pine: '#14242e' },
];

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function mixColor(a, b, f) {
  const ca = hexRgb(a); const cb = hexRgb(b);
  const c = ca.map((v, i) => Math.round(v + (cb[i] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function paletteAt(phaseT) {
  const t = Math.max(0, Math.min(1, phaseT));
  let i = 0;
  while (i < SKY_KEYS.length - 2 && t > SKY_KEYS[i + 1].at) i++;
  const a = SKY_KEYS[i]; const b = SKY_KEYS[i + 1];
  const f = (t - a.at) / Math.max(0.0001, b.at - a.at);
  const out = {};
  for (const k of Object.keys(a)) if (k !== 'at') out[k] = mixColor(a[k], b[k], f);
  return out;
}

export function sunPosition(phaseT) {
  // Sun arcs from left horizon (dawn) to right horizon (dusk).
  const x = 180 + phaseT * 920;
  const y = HORIZON - 40 - Math.sin(phaseT * Math.PI) * 300;
  return { x, y };
}

function mountainRange(ctx, baseY, amp, color, seed, snow) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-20, HORIZON + 4);
  const peaks = 9;
  for (let i = 0; i <= peaks; i++) {
    const x = (W + 40) * (i / peaks) - 20;
    const h = amp * (0.45 + 0.55 * Math.abs(Math.sin(seed + i * 2.39)));
    ctx.lineTo(x, baseY - h);
    if (i < peaks) ctx.lineTo(x + (W / peaks) * 0.5, baseY - h * 0.42);
  }
  ctx.lineTo(W + 20, HORIZON + 4);
  ctx.closePath(); ctx.fill();
  if (snow) {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i <= peaks; i++) {
      const x = (W + 40) * (i / peaks) - 20;
      const h = amp * (0.45 + 0.55 * Math.abs(Math.sin(seed + i * 2.39)));
      if (h < amp * 0.72) continue;
      const y = baseY - h;
      ctx.beginPath();
      ctx.moveTo(x - 26, y + 34); ctx.lineTo(x, y); ctx.lineTo(x + 26, y + 34);
      ctx.lineTo(x + 10, y + 26); ctx.lineTo(x, y + 36); ctx.lineTo(x - 12, y + 24);
      ctx.closePath(); ctx.fill();
    }
  }
}

function pineTree(ctx, x, baseY, h, color) {
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(x - 3, baseY - h * 0.16, 6, h * 0.16);
  ctx.fillStyle = color;
  for (let tier = 0; tier < 3; tier++) {
    const wdt = h * (0.52 - tier * 0.13);
    const yTop = baseY - h * (0.42 + tier * 0.27);
    const yBot = baseY - h * (0.08 + tier * 0.27);
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, yBot); ctx.lineTo(x, yTop); ctx.lineTo(x + wdt / 2, yBot);
    ctx.closePath(); ctx.fill();
  }
}

export function drawSkyAndLand(ctx, G, pal) {
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, pal.top); sky.addColorStop(0.55, pal.mid); sky.addColorStop(1, pal.low);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON + 2);

  // Stars fade in toward dusk.
  if (G.phaseT > 0.72) {
    const a = (G.phaseT - 0.72) / 0.28;
    ctx.fillStyle = `rgba(255,255,240,${0.85 * a})`;
    for (let i = 0; i < 90; i++) {
      const x = (i * 173.3) % W; const y = (i * 97.7) % 300;
      const tw = 0.6 + 0.4 * Math.sin(G.t * 2 + i);
      ctx.globalAlpha = a * tw;
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun / moon with volumetric glow and god rays.
  const sun = sunPosition(G.phaseT);
  const glow = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 340);
  glow.addColorStop(0, 'rgba(255,240,190,.85)');
  glow.addColorStop(0.25, 'rgba(255,214,140,.35)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
  ctx.save();
  ctx.translate(sun.x, sun.y);
  ctx.rotate(G.t * 0.01);
  ctx.fillStyle = 'rgba(255,226,160,.10)';
  for (let i = 0; i < 7; i++) {
    ctx.rotate((Math.PI * 2) / 7);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(430, -26); ctx.lineTo(430, 26);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sun.x, sun.y, G.phaseT > 0.9 ? 30 : 42, 0, Math.PI * 2); ctx.fill();
  if (G.phaseT > 0.9) { // crescent shadow
    ctx.fillStyle = pal.top;
    ctx.beginPath(); ctx.arc(sun.x + 16, sun.y - 8, 26, 0, Math.PI * 2); ctx.fill();
  }

  // Drifting clouds with warm-lit undersides.
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 260 + G.t * (4 + i)) % (W + 320)) - 160;
    const cy = 52 + (i % 3) * 50;
    const s = 0.7 + (i % 3) * 0.28;
    ctx.fillStyle = 'rgba(255,183,165,.45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 12 * s, 78 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44 * s, cy + 6, 52 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 48 * s, cy + 8, 46 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 6 * s, cy - 14 * s, 40 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  mountainRange(ctx, HORIZON, 240, pal.mtnFar, 1.7, true);
  mountainRange(ctx, HORIZON, 150, pal.mtnNear, 4.2, false);

  // Layered mist bands hugging the shoreline (thickest at dawn/dusk).
  const mistStrength = 0.16 + 0.3 * Math.abs(G.phaseT - 0.42);
  for (let i = 0; i < 4; i++) {
    const y = HORIZON - 58 + i * 26;
    const xoff = Math.sin(G.t * 0.1 + i * 2.2) * 70;
    const grad = ctx.createLinearGradient(0, y - 20, 0, y + 20);
    grad.addColorStop(0, 'rgba(245,250,255,0)');
    grad.addColorStop(0.5, `rgba(245,250,255,${mistStrength})`);
    grad.addColorStop(1, 'rgba(245,250,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-140 + xoff, y - 20, W + 280, 40);
  }

  // Birds crossing the sky in a loose V.
  drawBirdFlock(ctx, G);

  // Pine shoreline.
  for (let i = 0; i < 46; i++) {
    const x = i * 29 + ((i * 37) % 13);
    const h = 44 + ((i * 53) % 46);
    pineTree(ctx, x, HORIZON + 6, h, pal.pine);
  }
}

function drawBirdFlock(ctx, G) {
  // Seven birds, flapping, drifting slowly across the upper sky.
  const drift = ((G.t * 14) % (W + 420)) - 210;
  ctx.strokeStyle = 'rgba(24,38,58,.8)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const bx = drift + (i % 4) * 52 - Math.floor(i / 4) * 30;
    const by = 92 + Math.abs(i - 3) * 17 + Math.sin(G.t * 1.3 + i) * 4;
    const flap = Math.sin(G.t * 7 + i * 1.4) * 7;
    const wing = 15 - (i % 3) * 2;
    ctx.beginPath();
    ctx.moveTo(bx - wing, by - flap);
    ctx.quadraticCurveTo(bx - wing * 0.4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + wing * 0.4, by + 3, bx + wing, by - flap);
    ctx.stroke();
  }
}

export function drawWater(ctx, G, pal) {
  const grad = ctx.createLinearGradient(0, HORIZON, 0, H);
  grad.addColorStop(0, pal.waterTop);
  grad.addColorStop(0.35, pal.waterDeep);
  grad.addColorStop(1, '#10263a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Sun glitter path on the water.
  const sun = sunPosition(G.phaseT);
  for (let i = 0; i < 70; i++) {
    const y = HORIZON + 8 + i * 5.1;
    const spread = 26 + i * 2.6;
    const wob = Math.sin(G.t * 2.2 + i * 1.7) * spread * 0.45;
    const len = 14 + ((i * 29) % 40) + i * 0.8;
    ctx.fillStyle = `rgba(255,232,170,${Math.max(0.04, 0.5 - i * 0.006)})`;
    ctx.fillRect(sun.x + wob - len / 2, y, len, 2.6);
  }

  // Moving wave strokes.
  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 9; row++) {
    const y = HORIZON + 26 + row * 38;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const yy = y + Math.sin(x * 0.02 + G.t * 1.6 + row * 1.3) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Lily pads with lotus flowers.
  const pads = [[520, 668, 34], [612, 706, 26], [1010, 688, 38], [1120, 640, 24], [880, 736, 30], [700, 646, 20],
    [786, 700, 22], [1096, 724, 28], [574, 742, 24], [958, 622, 18], [1184, 700, 20], [664, 764, 26]];
  for (const [x, y, r] of pads) {
    const bob = Math.sin(G.t * 1.3 + x) * 2;
    // Pad shadow + reflection smear.
    ctx.fillStyle = 'rgba(8,30,44,.35)';
    ctx.beginPath(); ctx.ellipse(x, y + bob + r * 0.34, r * 1.04, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2f7a4d';
    ctx.beginPath();
    ctx.ellipse(x, y + bob, r, r * 0.36, 0, 0.35, Math.PI * 2 - 0.35);
    ctx.lineTo(x, y + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3f9a63';
    ctx.beginPath(); ctx.ellipse(x - r * 0.25, y + bob - 2, r * 0.55, r * 0.2, -0.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const [x, y] of [[536, 656], [1028, 674], [896, 724], [798, 690], [1108, 714]]) {
    const bob = Math.sin(G.t * 1.3 + x) * 2;
    ctx.fillStyle = '#ffb7d5';
    for (let p = -2; p <= 2; p++) {
      ctx.beginPath();
      ctx.ellipse(x + p * 7, y + bob - Math.abs(p) * -2, 7, 13, p * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd54a';
    ctx.beginPath(); ctx.arc(x, y + bob + 2, 5, 0, Math.PI * 2); ctx.fill();
  }

  // Reeds and cattails at the edges.
  drawReeds(ctx, G, 18, 760, 9);
  drawReeds(ctx, G, 1216, 770, 8);
  drawReeds(ctx, G, 452, 726, 5);
  drawReeds(ctx, G, 1150, 792, 6);
  drawReeds(ctx, G, 500, 786, 4);

  // Dock + lantern reflections shimmering under the planks.
  for (let i = 0; i < 26; i++) {
    const y = DOCK_Y + 34 + i * 6.4;
    const wob = Math.sin(G.t * 2.4 + i * 1.9) * 14;
    ctx.fillStyle = `rgba(255,196,92,${Math.max(0.03, 0.34 - i * 0.012)})`;
    ctx.fillRect(52 + wob, y, 34, 3);
    ctx.fillRect(428 - wob, y, 34, 3);
    ctx.fillStyle = `rgba(70,45,26,${Math.max(0.03, 0.3 - i * 0.011)})`;
    ctx.fillRect(120 + wob * 0.6, y, 220, 3.4);
  }
}

function drawReeds(ctx, G, baseX, baseY, count) {
  for (let i = 0; i < count; i++) {
    const x = baseX + i * 13 + ((i * 31) % 7);
    const h = 92 + ((i * 47) % 70);
    const sway = Math.sin(G.t * 1.1 + i * 0.9) * 7;
    ctx.strokeStyle = '#2e6b46';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.6, x + sway, baseY - h);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#7a4a26';
      ctx.beginPath();
      ctx.ellipse(x + sway, baseY - h + 12, 5, 17, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawFishShadow(ctx, x, y, len, dir, t) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.fillStyle = 'rgba(10,35,55,.42)';
  const wag = Math.sin(t * 6 + x * 0.05) * len * 0.08;
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(0, -len * 0.22, len / 2, 0);
  ctx.quadraticCurveTo(0, len * 0.22, -len / 2, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.lineTo(-len / 2 - len * 0.28, -len * 0.2 + wag);
  ctx.lineTo(-len / 2 - len * 0.28, len * 0.2 + wag);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Detailed species fish. angle in radians, len in px (nose to tail base).
export function drawFish(ctx, sp, x, y, len, angle, opts) {
  const o = opts || {};
  const wag = Math.sin((o.t || 0) * 10 + (o.phase || 0)) * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (o.flip) ctx.scale(-1, 1);
  const L = len;
  const depth = { slim: 0.30, round: 0.44, disc: 0.62, long: 0.26, eel: 0.20 }[sp.shape] || 0.36;
  const hd = (L * depth) / 2;

  if (o.glow) {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, L * 0.95);
    g.addColorStop(0, o.glow); g.addColorStop(1, 'rgba(255,220,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-L, -L, L * 2, L * 2);
  }

  // Tail fin (wagging).
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, 0);
  ctx.quadraticCurveTo(-L * 0.66, -hd * 1.25 + wag * L * 0.4, -L * 0.78, -hd * 1.5 + wag * L * 0.55);
  ctx.quadraticCurveTo(-L * 0.62, wag * L * 0.3, -L * 0.78, hd * 1.5 + wag * L * 0.55);
  ctx.quadraticCurveTo(-L * 0.66, hd * 1.25 + wag * L * 0.4, -L * 0.42, 0);
  ctx.fill();

  // Body with vertical gradient shading.
  const bodyGrad = ctx.createLinearGradient(0, -hd, 0, hd);
  bodyGrad.addColorStop(0, sp.body);
  bodyGrad.addColorStop(0.62, sp.body);
  bodyGrad.addColorStop(1, sp.belly);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.34, -hd * 1.05, -L * 0.1, -hd * 1.12, -L * 0.46, -hd * 0.28);
  ctx.quadraticCurveTo(-L * 0.52, 0, -L * 0.46, hd * 0.28);
  ctx.bezierCurveTo(-L * 0.1, hd * 1.12, L * 0.34, hd * 1.05, L * 0.5, 0);
  ctx.fill();

  // Pattern, clipped to the body.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = sp.stripe;
  if (sp.pattern === 'stripe') {
    ctx.globalAlpha = 0.75;
    ctx.fillRect(-L * 0.5, -hd * 0.22, L, hd * 0.44);
  } else if (sp.pattern === 'bands') {
    ctx.globalAlpha = 0.55;
    for (let i = 0; i < 4; i++) {
      const bx = L * 0.28 - i * L * 0.2;
      ctx.beginPath();
      ctx.ellipse(bx, 0, L * 0.055, hd * 1.15, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sp.pattern === 'spots') {
    ctx.globalAlpha = 0.6;
    for (let i = 0; i < 16; i++) {
      const sx = L * 0.36 - ((i * 37) % 80) / 100 * L * 0.85;
      const sy = (((i * 53) % 70) / 70 - 0.5) * hd * 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, L * 0.028 + (i % 3) * 1.6, 0, Math.PI * 2); ctx.fill();
    }
  } else if (sp.pattern === 'scales') {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = sp.stripe; ctx.lineWidth = 2;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 7; c++) {
        const sx = L * 0.34 - c * L * 0.13 + (r % 2) * L * 0.06;
        const sy = -hd * 0.75 + r * hd * 0.5;
        ctx.beginPath(); ctx.arc(sx, sy, L * 0.075, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      }
    }
  } else if (sp.pattern === 'plates') {
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 6; i++) {
      const bx = L * 0.34 - i * L * 0.15;
      ctx.beginPath();
      ctx.moveTo(bx, -hd * 0.95); ctx.lineTo(bx + L * 0.05, -hd * 0.55); ctx.lineTo(bx - L * 0.05, -hd * 0.55);
      ctx.closePath(); ctx.fill();
    }
  } else if (sp.pattern === 'glowdots') {
    ctx.globalAlpha = 0.95;
    for (let i = 0; i < 7; i++) {
      const sx = L * 0.34 - i * L * 0.12;
      const gg = ctx.createRadialGradient(sx, hd * 0.35, 1, sx, hd * 0.35, L * 0.09);
      gg.addColorStop(0, sp.stripe); gg.addColorStop(1, 'rgba(255,233,163,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(sx, hd * 0.35, L * 0.09, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Top highlight for volume.
  const hi = ctx.createLinearGradient(0, -hd, 0, hd * 0.2);
  hi.addColorStop(0, 'rgba(255,255,255,.4)'); hi.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hi;
  ctx.fillRect(-L * 0.55, -hd * 1.15, L * 1.1, hd * 1.35);
  ctx.restore();

  // Dorsal + pectoral fins (dorsal height scales with body depth so
  // deep-bodied fish do not grow a sail).
  ctx.fillStyle = sp.fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.12, -hd * 0.92);
  ctx.quadraticCurveTo(-L * 0.08, -hd * (1.18 + depth * 0.55), -L * 0.3, -hd * 0.8);
  ctx.quadraticCurveTo(-L * 0.08, -hd * 0.95, L * 0.12, -hd * 0.92);
  ctx.fill();
  ctx.save();
  ctx.translate(L * 0.14, hd * 0.42);
  ctx.rotate(0.7 + wag * 0.8);
  ctx.beginPath();
  ctx.ellipse(0, hd * 0.42, L * 0.07, hd * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gill curve, mouth, eye.
  ctx.strokeStyle = 'rgba(20,40,60,.45)';
  ctx.lineWidth = Math.max(2, L * 0.016);
  ctx.beginPath();
  ctx.arc(L * 0.3, 0, hd * 0.82, -1.05, 1.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(L * 0.47, hd * 0.12, L * 0.045, 0.4, 2.4);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.36, -hd * 0.34, Math.max(3.4, L * 0.045), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14202e';
  ctx.beginPath(); ctx.arc(L * 0.375, -hd * 0.34, Math.max(2, L * 0.026), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L * 0.39, -hd * 0.42, Math.max(1, L * 0.011), 0, Math.PI * 2); ctx.fill();

  if (sp.whiskers) {
    ctx.strokeStyle = 'rgba(230,230,245,.85)';
    ctx.lineWidth = 2.4;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.48, hd * 0.16 * s);
      ctx.quadraticCurveTo(L * 0.66, hd * 0.5 * s, L * 0.6, hd * 1.05 * s);
      ctx.stroke();
    }
  }
  if (sp.lure) {
    ctx.strokeStyle = sp.fin; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(L * 0.3, -hd * 0.9);
    ctx.quadraticCurveTo(L * 0.55, -hd * 1.7, L * 0.68, -hd * 1.25);
    ctx.stroke();
    const lg = ctx.createRadialGradient(L * 0.68, -hd * 1.2, 1, L * 0.68, -hd * 1.2, L * 0.22);
    lg.addColorStop(0, 'rgba(190,245,255,1)'); lg.addColorStop(1, 'rgba(140,220,255,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(L * 0.68, -hd * 1.2, L * 0.22, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function rodTip(G) {
  // Rod bends with charge power and fish tension.
  const bend = G.rodBend || 0;
  return { x: ANGLER_X + 196 - bend * 46, y: DOCK_Y - 238 + bend * 88 };
}

export function drawDockAndAngler(ctx, G, pal) {
  // Wooden dock with plank texture and posts.
  const dockTop = DOCK_Y;
  ctx.fillStyle = '#5d4028';
  for (const px of [36, 150, 264, 392]) ctx.fillRect(px, dockTop + 16, 20, 130);
  for (let i = 0; i < 7; i++) {
    const x = -10 + i * 66;
    const shade = ['#8a5f36', '#96683c', '#7d5530', '#a06c3e'][i % 4];
    ctx.fillStyle = shade;
    ctx.fillRect(x, dockTop, 62, 20);
    ctx.strokeStyle = 'rgba(60,36,18,.55)';
    ctx.lineWidth = 1.6;
    for (let gline = 0; gline < 3; gline++) {
      ctx.beginPath();
      ctx.moveTo(x + 4, dockTop + 5 + gline * 6);
      ctx.bezierCurveTo(x + 20, dockTop + 3 + gline * 6, x + 40, dockTop + 8 + gline * 6, x + 58, dockTop + 5 + gline * 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#3d2812';
    ctx.beginPath(); ctx.arc(x + 8, dockTop + 10, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 54, dockTop + 10, 2.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,.18)';
  ctx.fillRect(0, dockTop + 20, 452, 8);

  // Tackle box, bucket with caught fish tails, coiled rope.
  ctx.fillStyle = '#b8433a';
  roundRect(ctx, 96, dockTop - 34, 74, 34, 6); ctx.fill();
  ctx.fillStyle = '#93332c';
  roundRect(ctx, 96, dockTop - 40, 74, 14, 6); ctx.fill();
  ctx.strokeStyle = '#5e201b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(133, dockTop - 40, 17, Math.PI, 0); ctx.stroke();
  ctx.fillStyle = '#7d8ca3';
  ctx.beginPath();
  ctx.moveTo(196, dockTop - 42); ctx.lineTo(238, dockTop - 42); ctx.lineTo(232, dockTop); ctx.lineTo(202, dockTop);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d6b82';
  ctx.fillRect(196, dockTop - 42, 42, 7);
  ctx.fillStyle = '#8fb6c9';
  ctx.beginPath();
  ctx.moveTo(212, dockTop - 42); ctx.lineTo(202, dockTop - 62); ctx.lineTo(222, dockTop - 60);
  ctx.closePath(); ctx.fill();

  drawLanternPost(ctx, G, 52, dockTop);
  drawLanternPost(ctx, G, 428, dockTop);

  drawAngler(ctx, G);
}

function drawLanternPost(ctx, G, x, baseY) {
  ctx.fillStyle = '#4a3524';
  ctx.fillRect(x - 4, baseY - 128, 8, 128);
  ctx.fillRect(x - 4, baseY - 128, 34, 7);
  const lx = x + 26; const ly = baseY - 100 + Math.sin(G.t * 1.4 + x) * 2;
  const warm = 0.35 + G.phaseT * 0.65;
  const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 96);
  glow.addColorStop(0, `rgba(255,196,92,${0.75 * warm})`);
  glow.addColorStop(1, 'rgba(255,196,92,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 96, ly - 96, 192, 192);
  ctx.strokeStyle = '#3d2812'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x + 26, baseY - 121); ctx.lineTo(lx, ly - 22); ctx.stroke();
  ctx.fillStyle = '#c93b2e';
  ctx.beginPath(); ctx.ellipse(lx, ly, 17, 21, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.ellipse(lx, ly, 10, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,30,20,.7)'; ctx.lineWidth = 1.6;
  for (const off of [-11, -5.5, 0, 5.5, 11]) {
    ctx.beginPath(); ctx.ellipse(lx, ly, Math.max(2, 17 - Math.abs(off)), 21, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = '#8a5f36';
  ctx.fillRect(lx - 8, ly - 25, 16, 6);
  ctx.fillRect(lx - 8, ly + 19, 16, 6);
  ctx.strokeStyle = '#c93b2e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(lx, ly + 25); ctx.lineTo(lx, ly + 42); ctx.stroke();
}

function drawAngler(ctx, G) {
  const x = ANGLER_X;
  const feet = DOCK_Y;
  const lean = G.lean || 0; // -1 back .. 1 forward
  const bob = Math.sin(G.t * 1.8) * 2;
  const hipX = x + lean * 10;
  const hipY = feet - 92 + bob * 0.4;
  const shoulderX = hipX + 16 + lean * 22;
  const shoulderY = hipY - 74 + bob;

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,.25)';
  ctx.beginPath(); ctx.ellipse(x + 16, feet + 6, 58, 10, 0, 0, Math.PI * 2); ctx.fill();

  // Legs + boots.
  ctx.strokeStyle = '#3d4a63'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(hipX - 4, hipY); ctx.lineTo(x - 26, feet - 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX + 8, hipY); ctx.lineTo(x + 42, feet - 8); ctx.stroke();
  ctx.fillStyle = '#4a3524';
  roundRect(ctx, x - 48, feet - 13, 36, 13, 5); ctx.fill();
  roundRect(ctx, x + 28, feet - 13, 38, 13, 5); ctx.fill();

  // Coat body with shading and belt.
  const coat = ctx.createLinearGradient(shoulderX - 30, shoulderY, shoulderX + 34, hipY);
  coat.addColorStop(0, '#e08a3c'); coat.addColorStop(1, '#b85f22');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 27, shoulderY + 6);
  ctx.quadraticCurveTo(shoulderX + 2, shoulderY - 16, shoulderX + 29, shoulderY + 8);
  ctx.lineTo(hipX + 30, hipY + 16);
  ctx.quadraticCurveTo(hipX, hipY + 30, hipX - 30, hipY + 14);
  ctx.closePath(); ctx.fill();
  // Fishing vest panels with tackle pockets over the coat.
  ctx.fillStyle = '#7a6a3a';
  ctx.beginPath();
  ctx.moveTo(shoulderX - 24, shoulderY + 10);
  ctx.lineTo(shoulderX - 2, shoulderY + 4);
  ctx.lineTo(hipX - 4, hipY + 4);
  ctx.lineTo(hipX - 27, hipY + 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a7a44';
  ctx.beginPath();
  ctx.moveTo(shoulderX + 26, shoulderY + 12);
  ctx.lineTo(shoulderX + 8, shoulderY + 4);
  ctx.lineTo(hipX + 6, hipY + 4);
  ctx.lineTo(hipX + 27, hipY + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d5028';
  roundRect(ctx, shoulderX - 22, shoulderY + 34, 17, 15, 3); ctx.fill();
  roundRect(ctx, shoulderX + 9, shoulderY + 34, 17, 15, 3); ctx.fill();
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath(); ctx.arc(shoulderX - 14, shoulderY + 28, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(shoulderX + 17, shoulderY + 28, 3.4, 0, Math.PI * 2); ctx.fill();
  // Red scarf tails fluttering behind the shoulder.
  ctx.fillStyle = '#c93b2e';
  ctx.beginPath();
  ctx.moveTo(shoulderX - 16, shoulderY + 2);
  ctx.quadraticCurveTo(shoulderX - 44, shoulderY + 16 + Math.sin(G.t * 3.1) * 5,
    shoulderX - 40, shoulderY + 44 + Math.sin(G.t * 3.1 + 1) * 6);
  ctx.quadraticCurveTo(shoulderX - 26, shoulderY + 34, shoulderX - 12, shoulderY + 18);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a82e24';
  ctx.beginPath(); ctx.ellipse(shoulderX + 2, shoulderY + 2, 17, 8, 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6e3f16';
  ctx.fillRect(hipX - 29, hipY + 2, 58, 10);
  ctx.fillStyle = '#ffd54a';
  ctx.fillRect(hipX - 6, hipY + 3, 13, 8);
  // Pocket + buttons.
  ctx.fillStyle = 'rgba(110,63,22,.8)';
  roundRect(ctx, shoulderX + 6, shoulderY + 40, 20, 18, 4); ctx.fill();
  ctx.fillStyle = '#fff3d6';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(shoulderX + 8, shoulderY + 18 + i * 20, 3, 0, Math.PI * 2); ctx.fill(); }

  // Head, hair, straw hat with band.
  const headX = shoulderX + 8 + lean * 6;
  const headY = shoulderY - 34 + bob;
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(headX, headY, 24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4028';
  ctx.beginPath(); ctx.arc(headX - 4, headY - 8, 23, Math.PI * 0.95, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#14202e';
  ctx.beginPath(); ctx.arc(headX + 13, headY - 2, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b85f22'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(headX + 10, headY + 8, 8, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  ctx.fillStyle = 'rgba(240,140,120,.55)';
  ctx.beginPath(); ctx.ellipse(headX + 17, headY + 7, 6, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.ellipse(headX, headY - 17, 42, 10, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(headX - 2, headY - 26, 25, 15, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#c93b2e';
  ctx.fillRect(headX - 27, headY - 24, 50, 7);

  // Arms reaching to the rod grip.
  const gripX = shoulderX + 62 + lean * 16;
  const gripY = shoulderY + 34 - (G.rodLift || 0) * 26;
  ctx.strokeStyle = '#c96f2a'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(shoulderX + 14, shoulderY + 14); ctx.quadraticCurveTo(shoulderX + 44, shoulderY + 30, gripX, gripY); ctx.stroke();
  ctx.strokeStyle = '#a85a20'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(shoulderX + 6, shoulderY + 20); ctx.quadraticCurveTo(shoulderX + 34, shoulderY + 48, gripX - 16, gripY + 14); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(gripX, gripY, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 16, gripY + 14, 8, 0, Math.PI * 2); ctx.fill();

  // Rod: cork grip, reel, tapered blank bending toward the tip.
  const tip = rodTip(G);
  ctx.strokeStyle = '#8a5f36'; ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(gripX - 34, gripY + 24); ctx.lineTo(gripX + 14, gripY - 6); ctx.stroke();
  ctx.fillStyle = '#37424f';
  ctx.beginPath(); ctx.arc(gripX - 2, gripY + 18, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath(); ctx.arc(gripX - 2, gripY + 18, 5.5, 0, Math.PI * 2); ctx.fill();
  const midX = (gripX + tip.x) / 2 + 26;
  const midY = (gripY + tip.y) / 2 - 58 + (G.rodBend || 0) * 40;
  ctx.strokeStyle = '#5d3a1e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(gripX + 10, gripY - 4); ctx.quadraticCurveTo(midX, midY, tip.x, tip.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,220,170,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(gripX + 10, gripY - 7); ctx.quadraticCurveTo(midX, midY - 3, tip.x, tip.y - 2); ctx.stroke();
  // Guides.
  ctx.fillStyle = '#d9e2ec';
  for (const f of [0.3, 0.55, 0.8]) {
    const gx = (1 - f) * (1 - f) * (gripX + 10) + 2 * (1 - f) * f * midX + f * f * tip.x;
    const gy = (1 - f) * (1 - f) * (gripY - 4) + 2 * (1 - f) * f * midY + f * f * tip.y;
    ctx.beginPath(); ctx.arc(gx, gy + 5, 4, 0, Math.PI * 2); ctx.fill();
  }
  G._grip = { x: gripX, y: gripY };
  G._tip = tip;
}

export function drawLineAndBobber(ctx, G) {
  if (!G.lineTo || !G._tip) return;
  const tip = G._tip;
  const end = G.lineTo;
  const sag = G.lineSag != null ? G.lineSag : 60;
  ctx.strokeStyle = 'rgba(245,250,255,.92)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + end.x) / 2, Math.max(tip.y, end.y) + sag, end.x, end.y);
  ctx.stroke();
  if (G.bobberVisible) {
    const dip = G.bobberDip || 0;
    const bx = end.x; const by = end.y + dip;
    // Ripple rings.
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 3; i++) {
      const r = 12 + i * 13 + ((G.t * 22 + i * 9) % 13);
      ctx.globalAlpha = Math.max(0, 0.6 - r / 70);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(bx, by + 8, r, r * 0.3, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e23b2e';
    ctx.beginPath(); ctx.arc(bx, by, 11, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(bx, by, 11, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ffd54a';
    ctx.fillRect(bx - 2, by - 22, 4, 12);
    ctx.beginPath(); ctx.arc(bx, by - 24, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawWeather(ctx, G) {
  if (G.weather === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,245,.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 97.3 + G.t * 620) % (W + 80)) - 40;
      const y = ((i * 61.7 + G.t * 880) % H);
      ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 22);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    for (let i = 0; i < 26; i++) {
      const x = (i * 211.7) % W;
      const y = HORIZON + 30 + ((i * 83.3) % 320);
      const r = 4 + ((G.t * 30 + i * 7) % 14);
      ctx.globalAlpha = Math.max(0, 0.5 - r / 34);
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (G.weather === 'fog') {
    for (let i = 0; i < 6; i++) {
      const y = 330 + i * 62;
      const xoff = Math.sin(G.t * 0.14 + i * 1.7) * 90;
      const grad = ctx.createLinearGradient(0, y - 34, 0, y + 34);
      grad.addColorStop(0, 'rgba(235,242,248,0)');
      grad.addColorStop(0.5, 'rgba(235,242,248,.34)');
      grad.addColorStop(1, 'rgba(235,242,248,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(-120 + xoff, y - 34, W + 240, 68);
    }
  }
  // Fireflies from late sunset onward.
  if (G.phaseT > 0.54) {
    const a = Math.min(1, (G.phaseT - 0.54) / 0.3);
    for (let i = 0; i < 64; i++) {
      const x = (i * 167.3 + Math.sin(G.t * 0.7 + i * 2.1) * 46) % W;
      const y = 430 + ((i * 71.9) % 300) + Math.cos(G.t * 0.9 + i) * 18;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(G.t * 1.6 + i * 1.3));
      const g = ctx.createRadialGradient(x, y, 0.5, x, y, 13);
      g.addColorStop(0, `rgba(255,240,160,${0.95 * a * pulse})`);
      g.addColorStop(1, 'rgba(255,240,160,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 13, y - 13, 26, 26);
    }
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
