// The sortie itself: eight glowing mail rings threaded down the valley in
// order, then a lakeside grass strip to land on. This module owns the ring
// layout, the runway geometry, celebration particles and touchdown scoring.

import { VIEW, project, valleyCentre, terrainHeight } from "./world.js";

export const RING_COUNT = 8;
export const RING_RADIUS = 30;
export const RUNWAY = { x: 196, z: 6100, length: 620, width: 34 };

// Ring stations: lateral offset from the valley centre and altitude, chosen
// so the line weaves over lake, village and pine slopes without ever asking
// for a climb the little engine cannot make.
const STATIONS = [
  { dx: -40, alt: 210 }, { dx: 95, alt: 265 }, { dx: 180, alt: 190 },
  { dx: 40, alt: 320 }, { dx: -130, alt: 250 }, { dx: -60, alt: 360 },
  { dx: 120, alt: 300 }, { dx: 30, alt: 215 },
];

export function buildRings() {
  return STATIONS.map((s, i) => {
    const z = 780 + i * 640;
    return {
      index: i, z, alt: s.alt,
      x: valleyCentre(z) + s.dx,
      state: "waiting", // waiting | next | flown | missed
      pulse: i * 0.7,
    };
  });
}

// --------------------------------------------------------------- rings -----
export function drawRings(ctx, plane, rings, t) {
  const ordered = [...rings].sort((a, b) => b.z - a.z);
  for (const ring of ordered) {
    if (ring.state === "flown" || ring.state === "missed") continue;
    const p = project(plane, ring.x, ring.alt, ring.z);
    if (!p || p.dz > 2600) continue;
    const r = Math.max(3, RING_RADIUS * p.s);
    const isNext = ring.state === "next";
    const breathe = 1 + Math.sin(t * 2.6 + ring.pulse) * 0.03;

    if (isNext) {
      // Light pillar so the target reads from far down the valley.
      const pillar = ctx.createLinearGradient(0, p.y - r * 3.4, 0, p.y + r * 2.6);
      pillar.addColorStop(0, "rgba(255,214,130,0)");
      pillar.addColorStop(0.55, "rgba(255,214,130,0.20)");
      pillar.addColorStop(1, "rgba(255,214,130,0)");
      ctx.fillStyle = pillar;
      ctx.fillRect(p.x - r * 0.32, p.y - r * 3.4, r * 0.64, r * 6);
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(breathe, breathe);
    // Outer glow, main hoop, inner highlight: a ring of dawn light.
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = isNext ? "rgba(255,190,90,0.35)" : "rgba(160,220,225,0.22)";
    ctx.lineWidth = Math.max(2, r * 0.30); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = isNext ? "#ffbe4f" : "rgba(190,232,236,0.85)";
    ctx.lineWidth = Math.max(1.6, r * 0.13); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.strokeStyle = isNext ? "#fff0c4" : "rgba(255,255,255,0.7)";
    ctx.lineWidth = Math.max(1, r * 0.045); ctx.stroke();

    // Segment ticks around the hoop, like a stitched mail sack mouth.
    ctx.strokeStyle = isNext ? "rgba(160,90,20,0.8)" : "rgba(90,140,150,0.7)";
    ctx.lineWidth = Math.max(1, r * 0.05);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + t * (isNext ? 0.25 : 0.05);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
      ctx.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
      ctx.stroke();
    }

    // A small envelope glyph rides the top of the next ring.
    if (isNext && r > 26) {
      const ew = r * 0.52, eh = ew * 0.66;
      ctx.save();
      ctx.translate(0, -r - eh * 0.72 + Math.sin(t * 2.2) * 3);
      ctx.fillStyle = "#fff6da";
      ctx.strokeStyle = "#b2792e";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.rect(-ew / 2, -eh / 2, ew, eh); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-ew / 2, -eh / 2); ctx.lineTo(0, eh * 0.18); ctx.lineTo(ew / 2, -eh / 2);
      ctx.stroke();
      ctx.fillStyle = "#c63c33";
      ctx.fillRect(ew / 2 - ew * 0.2, -eh / 2 + 2, ew * 0.16, eh * 0.24);
      ctx.restore();
    }
    ctx.restore();

    if (isNext && p.dz > 120) {
      ctx.save();
      ctx.font = "bold 15px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(40,26,60,0.55)";
      const label = `MAIL RING ${ring.index + 1} · ${Math.round(p.dz)} m`;
      const w = ctx.measureText(label).width + 22;
      const lx = Math.min(VIEW.w - w - 14, p.x + r + 16);
      roundRect(ctx, lx, p.y - 13, w, 26, 13);
      ctx.fill();
      ctx.fillStyle = "#ffe9b8";
      ctx.textAlign = "left";
      ctx.fillText(label, lx + 11, p.y + 5);
      ctx.restore();
    }
  }
}

// Arrow at the screen edge pointing toward the next objective when it is
// off-centre, so a gust never leaves the pilot guessing.
export function drawObjectiveArrow(ctx, plane, target, t) {
  if (!target) return;
  const p = project(plane, target.x, target.alt, target.z);
  if (!p) return;
  const dx = p.x - VIEW.cx, dy = p.y - 330;
  if (Math.abs(dx) < 300 && Math.abs(dy) < 210) return;
  const ang = Math.atan2(dy, dx);
  const ax = VIEW.cx + Math.cos(ang) * 430;
  const ay = 330 + Math.sin(ang) * 215;
  const bob = Math.sin(t * 4) * 5;
  ctx.save();
  ctx.translate(ax + Math.cos(ang) * bob, ay + Math.sin(ang) * bob);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(26, 0); ctx.lineTo(-14, -15); ctx.lineTo(-6, 0); ctx.lineTo(-14, 15);
  ctx.closePath();
  ctx.fillStyle = "#ffbe4f";
  ctx.strokeStyle = "rgba(120,70,10,0.8)";
  ctx.lineWidth = 2;
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

// -------------------------------------------------------------- runway -----
export function runwayCentreX(z) {
  return valleyCentre(RUNWAY.z) + RUNWAY.x + (z - RUNWAY.z) * 0.0;
}

export function drawRunway(ctx, plane, t, active) {
  const z0 = RUNWAY.z, z1 = RUNWAY.z + RUNWAY.length;
  const cx = runwayCentreX(z0);
  const hw = RUNWAY.width / 2;
  const corners = [
    project(plane, cx - hw, 1, z0), project(plane, cx + hw, 1, z0),
    project(plane, cx + hw, 1, z1), project(plane, cx - hw, 1, z1),
  ];
  if (corners.some((c) => !c)) return;
  // Mown grass strip, paler than the meadow around it.
  ctx.beginPath();
  ctx.moveTo(corners[0].x, corners[0].y);
  for (const c of corners.slice(1)) ctx.lineTo(c.x, c.y);
  ctx.closePath();
  ctx.fillStyle = active ? "#d8bd76" : "#c9ae68";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,250,230,0.95)";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Threshold bars and centreline dashes.
  ctx.fillStyle = "#fff6da";
  for (let i = -2; i <= 2; i++) {
    const a = project(plane, cx + i * 6 - 1.6, 1.2, z0 + 8);
    const b = project(plane, cx + i * 6 + 1.6, 1.2, z0 + 44);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y),
                              Math.max(2, Math.abs(b.x - a.x)), Math.max(2, Math.abs(b.y - a.y)));
  }
  for (let z = z0 + 80; z < z1 - 40; z += 64) {
    const a = project(plane, cx - 0.9, 1.2, z);
    const b = project(plane, cx + 0.9, 1.2, z + 30);
    if (a && b) {
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.lineWidth = Math.max(1.5, 3.2 * a.s);
      ctx.strokeStyle = "rgba(255,246,218,0.9)";
      ctx.stroke();
    }
  }
  // Big runway numbers near the threshold.
  const numP = project(plane, cx, 1.4, z0 + 95);
  if (numP && numP.dz < 1500) {
    ctx.save();
    ctx.translate(numP.x, numP.y);
    ctx.scale(1, 0.42);
    ctx.font = `bold ${Math.min(36, Math.max(10, 40 * numP.s))}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,246,218,0.92)";
    ctx.fillText("07", 0, 0);
    ctx.restore();
  }

  // Edge lights and threshold greens, twinkling in sequence.
  for (let z = z0; z <= z1; z += 78) {
    for (const side of [-1, 1]) {
      const p = project(plane, cx + side * (hw + 3), 2.2, z);
      if (!p) continue;
      const tw = 0.55 + 0.45 * Math.sin(t * 3 - z * 0.02);
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 3.4 * p.s), 0, Math.PI * 2);
      ctx.fillStyle = z === z0 ? "#37e08b" : `rgba(255,220,150,${tw.toFixed(2)})`;
      ctx.fill();
    }
  }

  // Windsleeve beside the threshold, streaming with the valley wind.
  const sockBase = project(plane, cx - hw - 16, 1, z0 + 30);
  if (sockBase && sockBase.dz < 1600) {
    const poleH = 13 * sockBase.s * 2;
    ctx.strokeStyle = "#e8e2d2";
    ctx.lineWidth = Math.max(1.5, 2.4 * sockBase.s);
    ctx.beginPath();
    ctx.moveTo(sockBase.x, sockBase.y);
    ctx.lineTo(sockBase.x, sockBase.y - poleH);
    ctx.stroke();
    const flutter = Math.sin(t * 6) * 0.14;
    const sockLen = 15 * sockBase.s * 2;
    for (let i = 0; i < 4; i++) {
      const sx = sockBase.x + (i / 4) * sockLen;
      const sy = sockBase.y - poleH + Math.sin(flutter + i) * sockBase.s * 2 + i * sockBase.s * 1.6;
      ctx.fillStyle = i % 2 ? "#fff6da" : "#e2703a";
      ctx.beginPath();
      ctx.ellipse(sx + sockLen / 8, sy, sockLen / 8, Math.max(1.4, (5 - i) * sockBase.s), 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (active) drawGlidepath(ctx, plane, t);
}

// Four glidepath lamps beside the threshold: white-white is high, red-red
// is low, two and two is the sweet descent. Plus a floating aim marker.
function drawGlidepath(ctx, plane, t) {
  const cx = runwayCentreX(RUNWAY.z);
  const dist = Math.max(1, RUNWAY.z + 120 - plane.z);
  const idealAlt = dist * 0.052; // a gentle 3-degree approach
  const error = plane.alt - idealAlt;
  const whites = error > 26 ? 4 : error > 9 ? 3 : error > -9 ? 2 : error > -26 ? 1 : 0;
  const base = project(plane, cx - RUNWAY.width / 2 - 12, 2, RUNWAY.z + 60);
  if (base && base.dz < 2000) {
    for (let i = 0; i < 4; i++) {
      const p = project(plane, cx - RUNWAY.width / 2 - 12 - i * 7, 2.4, RUNWAY.z + 60);
      if (!p) continue;
      const isWhite = i < whites;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.4, 4.6 * p.s), 0, Math.PI * 2);
      ctx.fillStyle = isWhite ? "#ffffff" : "#ff5040";
      ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(5, 10 * p.s), 0, Math.PI * 2);
      ctx.fillStyle = isWhite ? "rgba(255,255,255,0.22)" : "rgba(255,80,64,0.22)";
      ctx.fill();
    }
  }
  // Aim-point chevrons floating over the touchdown zone.
  const aim = project(plane, cx, 14 + Math.sin(t * 2.4) * 2, RUNWAY.z + 150);
  if (aim && aim.dz > 60 && aim.dz < 2200) {
    const s = Math.min(26, Math.max(8, 28 * aim.s));
    ctx.save();
    ctx.translate(aim.x, aim.y);
    ctx.strokeStyle = "#ffbe4f";
    ctx.lineWidth = Math.max(2, s * 0.14);
    ctx.lineCap = "round";
    for (const off of [-s * 0.5, s * 0.1]) {
      ctx.beginPath();
      ctx.moveTo(-s * 0.7, off);
      ctx.lineTo(0, off + s * 0.55);
      ctx.lineTo(s * 0.7, off);
      ctx.stroke();
    }
    ctx.restore();
  }
  return error;
}

// ----------------------------------------------------------- particles -----
export class Particles {
  constructor() { this.list = []; }
  burst(x, y, colours, count = 42, power = 260) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = power * (0.25 + Math.random() * 0.95);
      this.list.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        age: 0, life: 0.7 + Math.random() * 0.8,
        size: 2.5 + Math.random() * 4.5,
        colour: colours[i % colours.length],
        spin: Math.random() * Math.PI,
      });
    }
  }
  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 300 * dt; p.vx *= (1 - dt * 1.6);
      p.spin += dt * 6;
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }
  draw(ctx) {
    for (const p of this.list) {
      ctx.save();
      ctx.globalAlpha = 1 - p.age / p.life;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.colour;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
  }
}

// ------------------------------------------------------------- scoring -----
// Grade the touchdown: sink rate, centreline offset and speed each earn
// their share; the words matter as much as the number on the results card.
export function scoreTouchdown({ sinkRate, centreOffset, speedKnots, ringsFlown, ringsMissed, seconds, fuelLeft }) {
  const gentle = Math.max(0, 1 - Math.max(0, sinkRate - 0.8) / 3.4);
  const centred = Math.max(0, 1 - Math.abs(centreOffset) / 17);
  const speedOk = Math.max(0, 1 - Math.abs(speedKnots - 74) / 55);
  const landing = Math.round((gentle * 0.45 + centred * 0.35 + speedOk * 0.2) * 400);
  const rings = ringsFlown * 100 - ringsMissed * 25;
  const timeBonus = Math.max(0, Math.round((210 - seconds) * 1.2));
  const fuelBonus = Math.round(fuelLeft * 0.8);
  const total = Math.max(0, rings + landing + timeBonus + fuelBonus);
  const grade = total >= 1250 ? "S" : total >= 1050 ? "A" : total >= 820 ? "B"
              : total >= 560 ? "C" : "D";
  const verdict = sinkRate < 1.4 && Math.abs(centreOffset) < 6
    ? "A feather on the grass — the village barely looked up."
    : sinkRate < 2.6 ? "Firm, honest, and all the mail intact."
    : "An arrival the undercarriage will remember.";
  return { landing, rings, timeBonus, fuelBonus, total, grade, verdict, gentle, centred };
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

export { terrainHeight };
