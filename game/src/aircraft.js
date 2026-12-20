// The mail plane herself: a red-and-cream high-wing monoplane drawn as
// layered vector shapes from a rear three-quarter chase view, banking and
// pitching with the flight model, propeller blurred, nav lights blinking,
// exhaust puffs trailing. Everything is procedural; there are no assets.

import { VIEW } from "./world.js";

// One exhaust puff pool, recycled; positions are screen-space trails.
const puffs = [];
let puffClock = 0;

export function updateExhaust(dt, plane, t) {
  puffClock += dt;
  if (puffClock > 0.045 && plane.throttle > 0.12) {
    puffClock = 0;
    puffs.push({ age: 0, seed: Math.random() });
    if (puffs.length > 26) puffs.shift();
  }
  for (const p of puffs) p.age += dt;
  while (puffs.length && puffs[0].age > 1.1) puffs.shift();
  void t;
}

function wingShape(ctx, side, span, chord, dihedral) {
  // A tapered wing from root (0,0) to tip, with a rounded tip and aileron line.
  const tipX = side * span, tipY = -dihedral;
  ctx.beginPath();
  ctx.moveTo(0, -chord * 0.5);
  ctx.quadraticCurveTo(side * span * 0.55, -chord * 0.52 - dihedral * 0.55, tipX, tipY - chord * 0.16);
  ctx.quadraticCurveTo(tipX + side * 7, tipY + chord * 0.1, tipX - side * 4, tipY + chord * 0.34);
  ctx.quadraticCurveTo(side * span * 0.5, chord * 0.46 - dihedral * 0.5, 0, chord * 0.52);
  ctx.closePath();
}

// Draw the aircraft centred near (cx, cy), rolled by `bank` radians.
// `scale` lets the title screen fly her a little larger.
export function drawAircraft(ctx, plane, t, cx, cy, scale = 1) {
  const bob = Math.sin(t * 1.7) * 3 + Math.sin(t * 4.3) * 1.2;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(plane.bank * 0.82);
  ctx.scale(scale, scale);
  const pitchSquash = 1 - plane.pitch * 0.14;
  ctx.scale(1, pitchSquash);

  drawExhaust(ctx, plane);
  drawFarWing(ctx, plane);
  drawFuselage(ctx, plane, t);
  drawNearWing(ctx, plane, t);
  drawTail(ctx, plane, t); // fin drawn last so it reads over the wing
  drawPropeller(ctx, plane, t);
  drawGear(ctx, plane);
  ctx.restore();
}

function drawExhaust(ctx, plane) {
  ctx.save();
  for (const p of puffs) {
    const back = p.age * (150 + plane.speed * 1.4);
    const spread = (p.seed - 0.5) * 26 * p.age;
    ctx.globalAlpha = 0.16 * (1 - p.age / 1.1);
    ctx.fillStyle = "#f3e6ee";
    ctx.beginPath();
    ctx.arc(96 + back * 0.82, 26 + back * 0.34 + spread, 5 + p.age * 17, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// The far (left) wing sits behind the fuselage from this camera.
function drawFarWing(ctx, plane) {
  ctx.save();
  ctx.translate(-6, -34);
  wingShape(ctx, -1, 238, 54, 26);
  const g = ctx.createLinearGradient(0, -30, -238, 10);
  g.addColorStop(0, "#a52f2b");
  g.addColorStop(0.75, "#c63c33");
  g.addColorStop(1, "#d94f42");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(90,20,20,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Cream tip band and aileron hinge line.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#f6e7c9";
  ctx.fillRect(-238, -70, 34, 90);
  ctx.strokeStyle = "rgba(90,20,20,0.4)";
  ctx.beginPath(); ctx.moveTo(-228, -6); ctx.lineTo(-70, 14); ctx.stroke();
  ctx.restore();
  void plane;
  ctx.restore();
}

function drawTail(ctx, plane, t) {
  // Horizontal stabiliser, then the tall red fin with a cream flash and the
  // mail-horn roundel.
  ctx.save();
  ctx.translate(118, 20);
  wingShape(ctx, -1, 86, 30, 8);
  ctx.fillStyle = "#b2342f";
  ctx.fill();
  wingShape(ctx, 1, 92, 30, 10);
  ctx.fillStyle = "#c63c33";
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(96, 16);
  ctx.quadraticCurveTo(112, -52, 138, -78);
  ctx.quadraticCurveTo(156, -84, 158, -66);
  ctx.quadraticCurveTo(156, -28, 150, 14);
  ctx.quadraticCurveTo(122, 26, 96, 16);
  ctx.closePath();
  const fin = ctx.createLinearGradient(96, -80, 158, 20);
  fin.addColorStop(0, "#e05244");
  fin.addColorStop(1, "#a52f2b");
  ctx.fillStyle = fin;
  ctx.fill();
  ctx.strokeStyle = "rgba(90,20,20,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#f6e7c9";
  ctx.beginPath();
  ctx.moveTo(104, -6); ctx.lineTo(160, -34); ctx.lineTo(160, -16); ctx.lineTo(108, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Roundel: cream disc, red ring, tiny post horn.
  ctx.beginPath(); ctx.arc(134, -52, 13, 0, Math.PI * 2);
  ctx.fillStyle = "#f8edd2"; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = "#b2342f"; ctx.stroke();
  ctx.beginPath(); ctx.arc(134, -52, 5.5, Math.PI * 0.15, Math.PI * 1.5);
  ctx.strokeStyle = "#7a4a21"; ctx.lineWidth = 2.4; ctx.stroke();
  void plane; void t;
}

function drawFuselage(ctx, plane, t) {
  // Main body: nose at left (-150), tail at right (+150), gently arched top.
  ctx.beginPath();
  ctx.moveTo(-152, -6);
  ctx.quadraticCurveTo(-156, -34, -122, -42);   // cowling top
  ctx.quadraticCurveTo(-72, -52, -34, -50);     // cabin roof line
  ctx.quadraticCurveTo(38, -44, 96, -16);       // tapering spine
  ctx.quadraticCurveTo(138, 2, 148, 14);        // tail cone
  ctx.quadraticCurveTo(96, 34, 30, 38);         // belly
  ctx.quadraticCurveTo(-70, 42, -122, 26);
  ctx.quadraticCurveTo(-150, 16, -152, -6);
  ctx.closePath();
  const body = ctx.createLinearGradient(0, -54, 0, 44);
  body.addColorStop(0, "#fdf3da");
  body.addColorStop(0.45, "#f6e3bd");
  body.addColorStop(0.78, "#e8c491");
  body.addColorStop(1, "#c99a63");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = "rgba(110,70,35,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.clip();
  // Red cheatline sweeping up toward the tail, edged in gold.
  ctx.beginPath();
  ctx.moveTo(-156, 8);
  ctx.quadraticCurveTo(-40, 2, 60, -6);
  ctx.quadraticCurveTo(118, -10, 152, 2);
  ctx.lineTo(152, 22);
  ctx.quadraticCurveTo(60, 14, -40, 22);
  ctx.quadraticCurveTo(-116, 26, -156, 26);
  ctx.closePath();
  ctx.fillStyle = "#c63c33";
  ctx.fill();
  ctx.strokeStyle = "#e9b558";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-156, 7);
  ctx.quadraticCurveTo(-40, 1, 60, -7);
  ctx.quadraticCurveTo(118, -11, 152, 1);
  ctx.stroke();
  // Dawn rim light along the spine.
  ctx.strokeStyle = "rgba(255,205,150,0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-140, -36);
  ctx.quadraticCurveTo(-60, -52, 20, -44);
  ctx.quadraticCurveTo(80, -34, 118, -8);
  ctx.stroke();
  // Panel seams and rivet rows.
  ctx.strokeStyle = "rgba(120,85,45,0.35)";
  ctx.lineWidth = 1.2;
  for (const px of [-96, -18, 44, 92]) {
    ctx.beginPath(); ctx.moveTo(px, -48); ctx.quadraticCurveTo(px + 6, 0, px, 38); ctx.stroke();
  }
  ctx.restore();

  drawCabin(ctx, plane, t);
  drawCowling(ctx, plane);

  // Registration and name on the rear fuselage.
  ctx.save();
  ctx.fillStyle = "#7a3b2e";
  ctx.font = "bold 15px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("MM-07", 78, -18);
  ctx.font = "italic 11px Georgia, serif";
  ctx.fillStyle = "#8a5a34";
  ctx.fillText("Meridian Mail", -58, 34);
  ctx.restore();
}

// Lit cabin: warm interior glow, pilot silhouette, window frames, and the
// mail sacks stacked behind the seats.
function drawCabin(ctx, plane, t) {
  ctx.save();
  // Windscreen and side windows as one glazed band.
  ctx.beginPath();
  ctx.moveTo(-104, -40);
  ctx.quadraticCurveTo(-78, -50, -44, -48);
  ctx.quadraticCurveTo(-16, -46, -8, -38);
  ctx.lineTo(-12, -16);
  ctx.quadraticCurveTo(-58, -10, -96, -14);
  ctx.quadraticCurveTo(-106, -26, -104, -40);
  ctx.closePath();
  const glass = ctx.createLinearGradient(0, -52, 0, -10);
  glass.addColorStop(0, "#ffe9b8");
  glass.addColorStop(0.5, "#f7b96a");
  glass.addColorStop(1, "#c97a44");
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = "#6e4a2a";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  // Pilot: cap, head, shoulders, scarf streaming in the slipstream gap.
  ctx.fillStyle = "#4a2f3a";
  ctx.beginPath(); ctx.arc(-66, -30, 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-82, -10); ctx.quadraticCurveTo(-80, -24, -66, -25);
  ctx.quadraticCurveTo(-52, -24, -50, -10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#8c3a34"; // flying cap
  ctx.beginPath(); ctx.arc(-66, -33, 10.5, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(-77, -35, 22, 3.5);
  ctx.strokeStyle = "#e9b558"; // goggle strap glint
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-76, -31); ctx.lineTo(-57, -31); ctx.stroke();
  // Mail sacks behind.
  ctx.fillStyle = "#a9805a";
  for (const [sx, sy, sr] of [[-30, -18, 11], [-16, -22, 9]]) {
    ctx.beginPath(); ctx.ellipse(sx, sy, sr, sr * 0.8, 0.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "#7a5a38";
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-38, -24); ctx.lineTo(-22, -13); ctx.stroke();
  // Glass reflection sweep.
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.moveTo(-100, -48); ctx.lineTo(-78, -50); ctx.lineTo(-92, -12); ctx.lineTo(-104, -14);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  // Window pillars.
  ctx.strokeStyle = "#6e4a2a";
  ctx.lineWidth = 3;
  for (const px of [-84, -44]) {
    ctx.beginPath(); ctx.moveTo(px, -48); ctx.lineTo(px + 2, -13); ctx.stroke();
  }
  void plane; void t;
  ctx.restore();
}

// Engine cowling with cooling slots and the exhaust stub.
function drawCowling(ctx, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-154, -8);
  ctx.quadraticCurveTo(-158, -36, -124, -43);
  ctx.quadraticCurveTo(-104, -45, -100, -30);
  ctx.lineTo(-102, 18);
  ctx.quadraticCurveTo(-132, 26, -148, 14);
  ctx.quadraticCurveTo(-154, 4, -154, -8);
  ctx.closePath();
  const cowl = ctx.createLinearGradient(-156, 0, -100, 0);
  cowl.addColorStop(0, "#8c2b28");
  cowl.addColorStop(0.6, "#c63c33");
  cowl.addColorStop(1, "#a52f2b");
  ctx.fillStyle = cowl;
  ctx.fill();
  ctx.strokeStyle = "rgba(90,20,20,0.6)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(60,14,14,0.65)";
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-146 + i * 3, -22 + i * 11);
    ctx.lineTo(-118 + i * 2, -24 + i * 11);
    ctx.stroke();
  }
  void plane;
  ctx.restore();
}

// The near (right) wing overlaps the fuselage; struts brace it to the belly.
function drawNearWing(ctx, plane, t) {
  ctx.save();
  ctx.strokeStyle = "#7a4a2e";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-38, 30); ctx.lineTo(96, -2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(6, 34); ctx.lineTo(150, 2); ctx.stroke();

  ctx.translate(2, -30);
  wingShape(ctx, 1, 252, 58, 30);
  const g = ctx.createLinearGradient(0, -32, 252, 16);
  g.addColorStop(0, "#d94f42");
  g.addColorStop(0.7, "#c63c33");
  g.addColorStop(1, "#e0584a");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(90,20,20,0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "#f6e7c9"; // cream tip
  ctx.fillRect(216, -70, 44, 100);
  ctx.strokeStyle = "rgba(90,20,20,0.4)";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(70, 18); ctx.lineTo(240, -8); ctx.stroke(); // aileron
  for (let i = 1; i < 6; i++) { // rib tapes
    ctx.beginPath();
    ctx.moveTo(i * 40, -30 + i * 2);
    ctx.lineTo(i * 40 + 8, 22 - i * 3);
    ctx.stroke();
  }
  // Sun wash across the wing top.
  const wash = ctx.createLinearGradient(0, -34, 0, 26);
  wash.addColorStop(0, "rgba(255,214,160,0.35)");
  wash.addColorStop(1, "rgba(255,214,160,0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, -40, 260, 70);
  ctx.restore();

  // Navigation lights: green starboard, blinking white strobe at the tip.
  const blink = (t * 1.4) % 1 < 0.09;
  ctx.beginPath(); ctx.arc(246, -16, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#37e08b"; ctx.fill();
  if (blink) {
    ctx.beginPath(); ctx.arc(246, -16, 13, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fill();
  }
  void plane;
  ctx.restore();
}

// Blurred propeller disc at the nose with two blade ghosts and a spinner.
function drawPropeller(ctx, plane, t) {
  ctx.save();
  ctx.translate(-162, -12);
  const spin = 0.25 + plane.throttle * 0.75;
  const disc = ctx.createRadialGradient(0, 0, 6, 0, 0, 74);
  disc.addColorStop(0, "rgba(70,50,60,0.05)");
  disc.addColorStop(0.82, `rgba(80,58,66,${0.16 + spin * 0.14})`);
  disc.addColorStop(0.97, `rgba(255,220,180,${0.4 + spin * 0.25})`);
  disc.addColorStop(1, "rgba(255,220,180,0)");
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 84, 0, 0, Math.PI * 2);
  ctx.fill();
  // Blade ghosts at the current phase.
  const phase = t * (6 + plane.throttle * 46);
  ctx.fillStyle = "rgba(52,36,40,0.72)";
  for (const off of [0, Math.PI]) {
    const a = phase + off;
    ctx.save();
    ctx.rotate(Math.sin(a) * 0.16);
    ctx.beginPath();
    ctx.ellipse(0, Math.cos(a) * 44, 5.4, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Spinner cone.
  ctx.beginPath();
  ctx.moveTo(-16, 0); ctx.quadraticCurveTo(-4, -9, 6, -7);
  ctx.lineTo(6, 7); ctx.quadraticCurveTo(-4, 9, -16, 0);
  ctx.closePath();
  ctx.fillStyle = "#e9b558";
  ctx.fill();
  ctx.strokeStyle = "rgba(120,80,30,0.6)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

// Fixed taildragger gear with spatted wheels, down for the whole sortie.
function drawGear(ctx, plane) {
  ctx.save();
  ctx.strokeStyle = "#6e4a2a";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-84, 30); ctx.lineTo(-70, 74); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-30, 34); ctx.lineTo(-58, 74); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(118, 28); ctx.lineTo(130, 52); ctx.stroke();
  for (const [wx, wy, wr] of [[-64, 82, 17], [132, 56, 8]]) {
    ctx.beginPath(); ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    ctx.fillStyle = "#2e2a33"; ctx.fill();
    ctx.beginPath(); ctx.arc(wx, wy, wr * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = "#c63c33"; ctx.fill();
    ctx.beginPath(); ctx.arc(wx, wy, wr * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = "#e9b558"; ctx.fill();
  }
  void plane;
  ctx.restore();
}

// Soft shadow blob the plane casts on water and meadow when low.
export function drawPlaneShadow(ctx, plane) {
  if (plane.alt > 260) return;
  const a = 0.3 * (1 - plane.alt / 260);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = "#1c2440";
  ctx.beginPath();
  ctx.ellipse(VIEW.cx + 90, 612, 150, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
