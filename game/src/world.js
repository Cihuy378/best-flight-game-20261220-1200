// The alpine valley at dawn: sky, sun, layered peaks, a teal lake, pine
// slopes and a lakeside village, all projected from one simple world model.
// World axes: x = metres across the valley (lake near 0), y = altitude in
// metres, z = metres flown along the valley. The camera rides behind the
// mail plane, so everything ahead is projected relative to the plane.

export const VIEW = { w: 1280, h: 720, cx: 640, horizon: 318, focal: 880 };

// Deterministic hash noise so the valley is identical on every load and in
// every screenshot: same seed, same peaks, same trees.
export function hash1(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}
export function hash2(a, b) {
  let x = Math.sin(a * 269.5 + b * 183.3) * 28001.8384;
  return x - Math.floor(x);
}

// The valley centreline wanders gently; the lake follows it.
export function valleyCentre(z) {
  return Math.sin(z * 0.00042) * 90 + Math.sin(z * 0.00113 + 1.7) * 38;
}

// Terrain height across the valley: flat lake, meadow shelf, pine slopes,
// then bare rock and snow. `x` is measured from the valley centreline.
export function terrainHeight(x, z) {
  const ax = Math.abs(x);
  if (ax < 150) return -4;                                   // the lake bed
  if (ax < 235) return (ax - 150) * 0.06;                    // shore meadow
  const slope = (ax - 235) / 665;                            // 0..1 up the wall
  const ridge = 0.72 + 0.28 * Math.sin(z * 0.0016 + (x > 0 ? 2.1 : 0.4))
              + 0.18 * Math.sin(z * 0.0043 + x * 0.002);
  return Math.pow(slope, 1.65) * 640 * ridge + (ax - 235) * 0.05;
}

// Project a world point to screen space. Returns null behind the camera.
export function project(plane, wx, wy, wz) {
  const dz = wz - plane.z;
  if (dz < 6) return null;
  const s = VIEW.focal / dz;
  const drift = plane.headingDrift * dz; // looking slightly into the turn
  return {
    x: VIEW.cx + (wx - plane.x - drift) * s,
    y: VIEW.horizon + plane.pitchView - (wy - plane.alt) * s,
    s, dz,
  };
}

// ---------------------------------------------------------------- sky ------
export function drawSky(ctx, plane, t) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.horizon + 190);
  g.addColorStop(0.00, "#23245e");
  g.addColorStop(0.34, "#4b3a7d");
  g.addColorStop(0.58, "#9a4f7e");
  g.addColorStop(0.78, "#e2706a");
  g.addColorStop(0.93, "#f7a95c");
  g.addColorStop(1.00, "#ffd98e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Stars fading out of the indigo at the top of the frame.
  ctx.save();
  for (let i = 0; i < 90; i++) {
    const sx = hash1(i * 3 + 1) * VIEW.w;
    const sy = hash1(i * 7 + 2) * 190;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.globalAlpha = (1 - sy / 210) * 0.75 * tw;
    ctx.fillStyle = "#fff6e0";
    ctx.fillRect(sx, sy, 1.6, 1.6);
  }
  ctx.restore();

  // The sun, just clearing the far end of the valley, with a wide glow and
  // two soft light shafts fanning over the lake.
  const sunX = VIEW.cx - plane.headingDrift * 2600 + 60;
  const sunY = VIEW.horizon + plane.pitchView - 72;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 430);
  glow.addColorStop(0, "rgba(255,236,180,0.95)");
  glow.addColorStop(0.16, "rgba(255,196,110,0.55)");
  glow.addColorStop(0.5, "rgba(247,140,90,0.18)");
  glow.addColorStop(1, "rgba(247,140,90,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 440, sunY - 440, 880, 880);
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3cf";
  ctx.fill();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const [ang, len, wid] of [[-0.42, 620, 90], [0.3, 560, 70]]) {
    const grad = ctx.createLinearGradient(sunX, sunY, sunX + Math.sin(ang) * len, sunY + Math.cos(ang) * len);
    grad.addColorStop(0, "rgba(255,214,150,0.20)");
    grad.addColorStop(1, "rgba(255,214,150,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sunX, sunY);
    ctx.lineTo(sunX + Math.sin(ang - wid / len) * len, sunY + Math.cos(ang - wid / len) * len);
    ctx.lineTo(sunX + Math.sin(ang + wid / len) * len, sunY + Math.cos(ang + wid / len) * len);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  drawClouds(ctx, plane, t);
  drawFarPeaks(ctx, plane);
}

// Dawn clouds: flat-bottomed pink puffs drifting slowly past the peaks.
function drawClouds(ctx, plane, t) {
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const speed = 2.2 + hash1(i + 40) * 2.4;
    let cx = ((hash1(i * 11 + 5) * 1600 + t * speed - plane.z * 0.012) % 1600) - 160;
    const cy = 40 + hash1(i * 13 + 6) * 128 + plane.pitchView * 0.35;
    const w = 105 + hash1(i * 17 + 7) * 150;
    const warm = i % 3 === 0;
    for (let p = 0; p < 5; p++) {
      const px = cx + (p - 2) * w * 0.19;
      const py = cy - Math.sin((p / 4) * Math.PI) * w * 0.11;
      const pr = w * (0.16 + 0.1 * Math.sin((p / 4) * Math.PI));
      const cg = ctx.createRadialGradient(px, py - pr * 0.4, 2, px, py, pr);
      cg.addColorStop(0, warm ? "rgba(255,205,175,0.62)" : "rgba(240,205,225,0.58)");
      cg.addColorStop(0.7, warm ? "rgba(232,150,140,0.45)" : "rgba(190,150,200,0.4)");
      cg.addColorStop(1, "rgba(190,150,200,0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.5, pr * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Two silhouette ranges behind the real terrain mesh, snow catching first
// light, parallaxing at different rates as the plane moves across the valley.
function drawFarPeaks(ctx, plane) {
  const layers = [
    { base: 96, amp: 150, par: 0.05, seed: 3, rock: "#5d4a86", snow: "#f6d9e8" },
    { base: 52, amp: 118, par: 0.11, seed: 9, rock: "#463a6e", snow: "#f9cfae" },
  ];
  for (const L of layers) {
    const shift = -plane.x * L.par - plane.headingDrift * 900 - plane.z * L.par * 0.35;
    const horizonY = VIEW.horizon + plane.pitchView + L.base * 0.4;
    ctx.beginPath();
    ctx.moveTo(-40, horizonY + 130);
    const pts = [];
    for (let x = -40; x <= VIEW.w + 40; x += 26) {
      const u = (x - shift) * 0.0042 + L.seed * 10;
      const h = Math.abs(Math.sin(u * 1.7)) * 0.62 + Math.abs(Math.sin(u * 4.3 + 1.3)) * 0.38;
      // Keep a notch open at the valley mouth so the sun sits in the gap.
      const notch = Math.exp(-Math.pow((x - VIEW.cx - 40) / 190, 2)) * 0.55;
      const y = horizonY - h * L.amp * (1 - notch);
      pts.push([x, y]);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(VIEW.w + 40, horizonY + 130);
    ctx.closePath();
    ctx.fillStyle = L.rock;
    ctx.fill();
    // Snow caps: short bright strokes just under each local summit.
    ctx.strokeStyle = L.snow;
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (let i = 1; i < pts.length - 1; i++) {
      if (pts[i][1] < pts[i - 1][1] - 6 && pts[i][1] < pts[i + 1][1] - 6 && pts[i][1] < horizonY - L.amp * 0.42) {
        ctx.beginPath();
        ctx.moveTo(pts[i][0] - 15, pts[i][1] + 13);
        ctx.lineTo(pts[i][0], pts[i][1] + 2);
        ctx.lineTo(pts[i][0] + 15, pts[i][1] + 13);
        ctx.stroke();
      }
    }
  }
}

// ------------------------------------------------------------- terrain -----
const COLUMNS = [-980, -760, -590, -460, -365, -295, -240, -200, -165, -140,
                 -95, -45, 0, 45, 95, 140, 165, 200, 240, 295, 365, 460, 590, 760, 980];

// Colour for one terrain quad from its height and which shore it sits on.
function groundColour(h, x, z) {
  const n = hash2(Math.round(z / 90), Math.round(x / 45));
  if (h < 0.5) { // lake water, teal with dawn sparkle bands
    const sparkle = Math.sin(z * 0.05 + x * 0.08) > 0.9 ? 13 : 0;
    return `rgb(${30 + sparkle},${122 + sparkle},${130 + sparkle})`;
  }
  if (h < 9) return n > 0.5 ? "#7aa75c" : "#739e57";          // meadow
  if (h < 90) return n > 0.45 ? "#527f4b" : "#4a7545";        // pine slope
  if (h < 240) return n > 0.5 ? "#5d6b52" : "#52604a";        // scrub and scree
  if (h < 400) return n > 0.5 ? "#6d5f74" : "#61536a";        // bare rock
  return n > 0.35 ? "#f4e3ea" : "#e9d3e2";                    // snowfield
}

// The valley floor and walls as a projected mesh of quads, far rows first.
export function drawTerrain(ctx, plane, t) {
  const rows = [];
  for (let dz = 2600; dz > 30; dz -= dz > 900 ? 170 : dz > 380 ? 85 : 42) rows.push(dz);
  rows.push(26);
  for (let r = 0; r < rows.length - 1; r++) {
    const zFar = plane.z + rows[r];
    const zNear = plane.z + rows[r + 1];
    for (let c = 0; c < COLUMNS.length - 1; c++) {
      const x0 = COLUMNS[c], x1 = COLUMNS[c + 1];
      const cFar = valleyCentre(zFar), cNear = valleyCentre(zNear);
      const p1 = project(plane, cFar + x0, terrainHeight(x0, zFar), zFar);
      const p2 = project(plane, cFar + x1, terrainHeight(x1, zFar), zFar);
      const p3 = project(plane, cNear + x1, terrainHeight(x1, zNear), zNear);
      const p4 = project(plane, cNear + x0, terrainHeight(x0, zNear), zNear);
      if (!p1 || !p2 || !p3 || !p4) continue;
      if (p1.y < -80 && p3.y < -80) continue;
      const hMid = terrainHeight((x0 + x1) / 2, (zFar + zNear) / 2);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fillStyle = groundColour(hMid, (x0 + x1) / 2, zFar);
      ctx.fill();
      // Sunlit edge on the eastern wall, shadow on the western one.
      if (hMid > 120) {
        ctx.fillStyle = x0 > 0 ? "rgba(255,190,130,0.13)" : "rgba(30,25,70,0.16)";
        ctx.fill();
      }
    }
  }
  // Dawn haze pooling at the far end of the valley softens the mesh rows.
  const haze = ctx.createLinearGradient(0, VIEW.horizon + plane.pitchView - 150, 0, 560);
  haze.addColorStop(0, "rgba(250,205,190,0)");
  haze.addColorStop(0.38, "rgba(250,205,190,0.34)");
  haze.addColorStop(0.72, "rgba(250,205,190,0.10)");
  haze.addColorStop(1, "rgba(250,205,190,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, VIEW.horizon + plane.pitchView - 150, VIEW.w, 720);
  drawLakeLight(ctx, plane, t);
  drawRiver(ctx, plane);
}

// A bright dawn path shimmering down the middle of the lake toward the sun.
function drawLakeLight(ctx, plane, t) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let dz = 2400; dz > 60; dz -= 55) {
    const z = plane.z + dz;
    const wobble = Math.sin(z * 0.11 + t * 2.2) * 14;
    const p = project(plane, valleyCentre(z) + 34 + wobble, 0.4, z);
    if (!p) continue;
    const w = Math.max(2, 30 * p.s);
    const a = Math.min(0.2, 0.04 + p.s * 0.1) * (0.7 + 0.3 * Math.sin(z * 0.3 - t * 3));
    ctx.fillStyle = `rgba(255,205,140,${a.toFixed(3)})`;
    ctx.fillRect(p.x - w / 2, p.y, w, Math.max(1, 4 * p.s));
  }
  ctx.restore();
}

// A pale river threading the eastern meadow between lake and village.
function drawRiver(ctx, plane) {
  ctx.save();
  ctx.strokeStyle = "rgba(170,225,230,0.75)";
  ctx.lineCap = "round";
  let prev = null;
  for (let dz = 2100; dz > 40; dz -= 70) {
    const z = plane.z + dz;
    const x = valleyCentre(z) + 205 + Math.sin(z * 0.004) * 26;
    const p = project(plane, x, terrainHeight(205, z) + 1, z);
    if (p && prev) {
      ctx.lineWidth = Math.max(1, 9 * p.s);
      ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    }
    prev = p;
  }
  ctx.restore();
}

// ------------------------------------------------- trees and village -------
export function drawTrees(ctx, plane) {
  const spacing = 55;
  const zStart = Math.floor((plane.z + 60) / spacing) * spacing;
  const trees = [];
  for (let z = zStart + 1700; z > plane.z + 45; z -= spacing) {
    for (let k = 0; k < 5; k++) {
      const side = k % 2 === 0 ? 1 : -1;
      const rx = 175 + hash2(z, k * 3 + 1) * 210;
      const x = valleyCentre(z) + side * rx;
      const h = terrainHeight(side * rx, z);
      if (h < 2 || h > 210) continue;
      if (z > 5350 && side > 0 && rx < 300) continue; // keep strip 07 clear
      trees.push({ x, z: z + hash2(z, k) * 40, h, big: 11 + hash2(z, k + 9) * 9 });
    }
  }
  trees.sort((a, b) => b.z - a.z);
  for (const tr of trees) {
    const p = project(plane, tr.x, tr.h, tr.z);
    if (!p || p.x < -60 || p.x > VIEW.w + 60) continue;
    const th = Math.min(150, tr.big * p.s * 2.6);
    if (th < 3) continue;
    const tw = th * 0.34;
    ctx.fillStyle = "#5a4030";
    ctx.fillRect(p.x - tw * 0.06, p.y - th * 0.16, tw * 0.12, th * 0.16);
    for (let tier = 0; tier < 3; tier++) {
      const ty = p.y - th * (0.12 + tier * 0.27);
      const twd = tw * (1 - tier * 0.26);
      ctx.beginPath();
      ctx.moveTo(p.x - twd / 2, ty);
      ctx.lineTo(p.x, ty - th * 0.42);
      ctx.lineTo(p.x + twd / 2, ty);
      ctx.closePath();
      ctx.fillStyle = tier === 2 ? "#2f5d3a" : "#26502f";
      ctx.fill();
    }
    // First light catching the eastern edge of each pine.
    ctx.strokeStyle = "rgba(255,196,130,0.5)";
    ctx.lineWidth = Math.max(1, th * 0.03);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - th * 0.96);
    ctx.lineTo(p.x + tw * 0.3, p.y - th * 0.2);
    ctx.stroke();
  }
}

// The village of Lumenbruck on the eastern shore: cream houses, steep roofs,
// windows still lit, a church spire, and woodsmoke curling up.
export function drawVillage(ctx, plane, t) {
  const baseZ = 2120; // fixed in the world; you pass it early in the sortie
  const houses = [];
  for (let i = 0; i < 16; i++) {
    const hz = baseZ + (hash1(i * 3 + 21) - 0.5) * 520;
    const hx = valleyCentre(hz) + 172 + hash1(i * 5 + 22) * 58;
    houses.push({ x: hx, z: hz, w: 15 + hash1(i + 23) * 9, tall: 9 + hash1(i + 24) * 6, seed: i });
  }
  houses.sort((a, b) => b.z - a.z);
  for (const hs of houses) {
    const ground = terrainHeight(hs.x - valleyCentre(hs.z), hs.z);
    const p = project(plane, hs.x, ground, hs.z);
    if (!p || p.dz > 2300 || p.x < -120 || p.x > VIEW.w + 120) continue;
    const w = hs.w * p.s * 3.0, h = hs.tall * p.s * 3.0;
    if (w < 4) continue;
    ctx.fillStyle = hs.seed % 3 === 0 ? "#f2e3c8" : "#e8d5b5";
    ctx.fillRect(p.x - w / 2, p.y - h, w, h);
    ctx.beginPath(); // steep alpine roof
    ctx.moveTo(p.x - w * 0.62, p.y - h);
    ctx.lineTo(p.x, p.y - h - w * 0.42);
    ctx.lineTo(p.x + w * 0.62, p.y - h);
    ctx.closePath();
    ctx.fillStyle = hs.seed % 4 === 0 ? "#8c4a3c" : "#6e4038";
    ctx.fill();
    // Lit windows.
    ctx.fillStyle = "#ffd977";
    const cols = Math.max(1, Math.floor(w / 14));
    for (let cix = 0; cix < cols; cix++) {
      if (hash2(hs.seed, cix) < 0.35) continue;
      ctx.fillRect(p.x - w / 2 + 4 + cix * 14, p.y - h + h * 0.32, Math.max(2, w * 0.1), Math.max(2, h * 0.22));
    }
    // Woodsmoke.
    if (w > 16) {
      ctx.save();
      for (let sIdx = 0; sIdx < 4; sIdx++) {
        const rise = ((t * 0.14 + sIdx * 0.25 + hs.seed * 0.07) % 1);
        ctx.globalAlpha = 0.32 * (1 - rise);
        ctx.fillStyle = "#f6e8ee";
        ctx.beginPath();
        ctx.arc(p.x + w * 0.24 + rise * w * 0.5, p.y - h - w * 0.4 - rise * h * 1.5,
                w * (0.09 + rise * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  // Church with a tall spire at the village heart.
  const cz = baseZ + 40, cxw = valleyCentre(cz) + 205;
  const cp = project(plane, cxw, terrainHeight(205, cz), cz);
  if (cp && cp.dz < 2300) {
    const w = 20 * cp.s * 3.0, h = 17 * cp.s * 3.0;
    if (w > 5) {
      ctx.fillStyle = "#f6ecd8";
      ctx.fillRect(cp.x - w / 2, cp.y - h, w, h);
      ctx.fillStyle = "#4c5a72";
      ctx.beginPath();
      ctx.moveTo(cp.x - w * 0.34, cp.y - h);
      ctx.lineTo(cp.x, cp.y - h - w * 1.5);
      ctx.lineTo(cp.x + w * 0.34, cp.y - h);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffd977";
      ctx.fillRect(cp.x - w * 0.09, cp.y - h * 0.72, w * 0.18, h * 0.34);
      // The clock face, just catching the light.
      ctx.beginPath(); ctx.arc(cp.x, cp.y - h - w * 0.32, w * 0.17, 0, Math.PI * 2);
      ctx.fillStyle = "#fff6da"; ctx.fill();
      ctx.strokeStyle = "#4c5a72"; ctx.lineWidth = Math.max(1, w * 0.04); ctx.stroke();
    }
  }
}

// Low mist ribbons lying over the lake and meadows.
export function drawMist(ctx, plane, t) {
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const dz = 320 + i * 300;
    const z = plane.z + dz;
    const p = project(plane, valleyCentre(z) + Math.sin(t * 0.05 + i * 2) * 60, 26 + i * 7, z);
    if (!p) continue;
    const w = 900 * p.s, h = 60 * p.s;
    const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, w / 2);
    g.addColorStop(0, "rgba(252,232,238,0.34)");
    g.addColorStop(1, "rgba(252,232,238,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w / 2, Math.max(6, h / 2), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// A loose skein of birds crossing the dawn, wings beating.
export function drawBirds(ctx, plane, t) {
  ctx.save();
  ctx.strokeStyle = "rgba(40,32,70,0.8)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let i = 0; i < 7; i++) {
    const bx = ((t * 26 + i * 47) % 1500) - 110;
    const by = 150 + Math.abs(i - 3) * 17 + Math.sin(t * 0.9 + i) * 5 + plane.pitchView * 0.3;
    const flap = Math.sin(t * 7 + i * 1.4) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by - flap);
    ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
    ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
    ctx.stroke();
  }
  ctx.restore();
}
