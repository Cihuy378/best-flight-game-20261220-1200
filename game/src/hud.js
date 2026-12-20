// Everything the pilot reads: the top HUD band (altitude, speed, heading,
// compass ribbon, objective, timer, mail progress, wind), the lit instrument
// panel along the bottom, warning lamps, and the title / results / crash
// cards. Drawn in the same cream-and-ink style as the aircraft.

import { VIEW } from "./world.js";
import { roundRect, RING_COUNT } from "./mission.js";

const INK = "#2c2140";
const CREAM = "#fff3da";
const GOLD = "#ffbe4f";

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = `rgba(28,22,52,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = "rgba(255,214,160,0.45)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function readout(ctx, x, y, label, value, unit, accent = CREAM) {
  ctx.save();
  ctx.textAlign = "left";
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillStyle = "rgba(255,227,190,0.75)";
  ctx.fillText(label, x, y);
  ctx.font = "bold 27px Georgia, serif";
  ctx.fillStyle = accent;
  ctx.fillText(value, x, y + 27);
  const w = ctx.measureText(value).width;
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillStyle = "rgba(255,227,190,0.8)";
  ctx.fillText(unit, x + w + 5, y + 27);
  ctx.restore();
}

// ------------------------------------------------------------- top band ----
export function drawTopHud(ctx, state) {
  const { plane, phase, ringsFlown, ringsMissed, seconds, wind } = state;
  panel(ctx, 18, 16, 330, 66);
  readout(ctx, 36, 38, "ALTITUDE", String(Math.round(plane.alt * 3.281)), "ft");
  readout(ctx, 152, 38, "AIRSPEED", String(Math.round(plane.speed)), "kt",
          plane.speed < 58 ? "#ff8a70" : CREAM);
  readout(ctx, 262, 38, "HEADING", String(Math.round(plane.heading)).padStart(3, "0"), "°");

  drawCompassRibbon(ctx, plane.heading);

  // Objective banner, top right.
  panel(ctx, 932, 16, 330, 66);
  ctx.save();
  ctx.textAlign = "right";
  ctx.font = "bold 11px Georgia, serif";
  ctx.fillStyle = "rgba(255,227,190,0.75)";
  ctx.fillText(phase === "landing" ? "FINAL APPROACH" : "DAWN MAIL RUN", 1244, 38);
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillStyle = GOLD;
  ctx.fillText(phase === "landing" ? "Land on strip 07" :
               `Thread ring ${Math.min(ringsFlown + ringsMissed + 1, RING_COUNT)} of ${RING_COUNT}`, 1244, 63);
  ctx.restore();

  // Mail progress: one envelope pip per ring.
  for (let i = 0; i < RING_COUNT; i++) {
    const x = 1006 + i * 31, y = 96;
    const done = i < ringsFlown, missed = !done && i < ringsFlown + ringsMissed;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = done ? GOLD : missed ? "rgba(255,120,100,0.75)" : "rgba(255,243,218,0.28)";
    ctx.strokeStyle = "rgba(44,33,64,0.7)";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.rect(-10, -7, 20, 14); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-10, -7); ctx.lineTo(0, 2); ctx.lineTo(10, -7);
    ctx.stroke();
    if (missed) {
      ctx.strokeStyle = "#fff3da";
      ctx.beginPath(); ctx.moveTo(-6, 5); ctx.lineTo(6, -5); ctx.stroke();
    }
    ctx.restore();
  }

  // Timer and wind, under the left readouts.
  panel(ctx, 18, 92, 196, 40, 0.5);
  ctx.save();
  const mm = String(Math.floor(seconds / 60));
  const ss = String(Math.floor(seconds % 60)).padStart(2, "0");
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.fillText(`⏱ ${mm}:${ss}`, 34, 118);
  ctx.font = "bold 13px Georgia, serif";
  ctx.fillStyle = Math.abs(wind) > 7 ? "#ffb37a" : "rgba(255,227,190,0.85)";
  const arrow = wind > 1 ? "→" : wind < -1 ? "←" : "·";
  ctx.fillText(`WIND ${arrow} ${Math.abs(Math.round(wind))} kt`, 112, 118);
  ctx.restore();
}

// A heading ribbon across the top centre, cardinals labelled, lubber line
// in gold at the middle.
function drawCompassRibbon(ctx, heading) {
  const x0 = 392, w = 496, y = 16, h = 46;
  panel(ctx, x0, y, w, h);
  ctx.save();
  roundRect(ctx, x0 + 3, y + 3, w - 6, h - 6, 9);
  ctx.clip();
  const pxPerDeg = 3.4;
  const start = Math.floor((heading - w / 2 / pxPerDeg) / 5) * 5;
  ctx.textAlign = "center";
  for (let d = start; d < heading + w / 2 / pxPerDeg + 5; d += 5) {
    const x = x0 + w / 2 + (d - heading) * pxPerDeg;
    const norm = ((d % 360) + 360) % 360;
    const major = norm % 30 === 0;
    ctx.strokeStyle = major ? CREAM : "rgba(255,243,218,0.5)";
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y + h - 8);
    ctx.lineTo(x, y + h - (major ? 20 : 14));
    ctx.stroke();
    if (major) {
      const label = { 0: "N", 30: "03", 60: "06", 90: "E", 120: "12", 150: "15",
                      180: "S", 210: "21", 240: "24", 270: "W", 300: "30", 330: "33" }[norm];
      ctx.font = `bold ${norm % 90 === 0 ? 17 : 13}px Georgia, serif`;
      ctx.fillStyle = norm === 0 ? GOLD : CREAM;
      ctx.fillText(label, x, y + 22);
    }
  }
  ctx.restore();
  // Lubber line.
  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(x0 + w / 2 - 8, y + h + 2);
  ctx.lineTo(x0 + w / 2 + 8, y + h + 2);
  ctx.lineTo(x0 + w / 2, y + h + 13);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------- instrument panel --
function gauge(ctx, cx, cy, r, label, valueText, frac, ticks, dangerFrom = null, sweep = null) {
  ctx.save();
  // Brass bezel and cream face, lit from above.
  ctx.beginPath(); ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  const bezel = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
  bezel.addColorStop(0, "#d9a84f"); bezel.addColorStop(1, "#8a6224");
  ctx.fillStyle = bezel; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  const face = ctx.createRadialGradient(cx, cy - r * 0.4, 4, cx, cy, r);
  face.addColorStop(0, "#fff8e6"); face.addColorStop(1, "#ecd9ae");
  ctx.fillStyle = face; ctx.fill();
  ctx.strokeStyle = "rgba(90,64,30,0.7)"; ctx.lineWidth = 1.4; ctx.stroke();

  const a0 = sweep ? sweep[0] : Math.PI * 0.78, a1 = sweep ? sweep[1] : Math.PI * 2.22;
  if (dangerFrom !== null) {
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.86, a0 + (a1 - a0) * dangerFrom, a1);
    ctx.strokeStyle = "#c63c33"; ctx.lineWidth = r * 0.13; ctx.stroke();
  }
  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  for (const [f, text] of ticks) {
    const a = a0 + (a1 - a0) * f;
    const x1 = cx + Math.cos(a) * r * 0.78, y1 = cy + Math.sin(a) * r * 0.78;
    const x2 = cx + Math.cos(a) * r * 0.92, y2 = cy + Math.sin(a) * r * 0.92;
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    if (text) {
      ctx.font = `bold ${Math.round(r * 0.3)}px Georgia, serif`;
      ctx.fillText(text, cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58 + r * 0.11);
    }
  }
  // Needle.
  const na = a0 + (a1 - a0) * Math.max(0, Math.min(1, frac));
  ctx.strokeStyle = "#a52f2b"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(na) * r * 0.18, cy - Math.sin(na) * r * 0.18);
  ctx.lineTo(cx + Math.cos(na) * r * 0.8, cy + Math.sin(na) * r * 0.8);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = "#5a4020"; ctx.fill();
  ctx.font = `bold ${Math.round(r * 0.24)}px Georgia, serif`;
  ctx.fillStyle = "#6e4a2a";
  ctx.fillText(label, cx, cy + r * 0.44);
  if (valueText) {
    ctx.font = `bold ${Math.round(r * 0.36)}px Georgia, serif`;
    ctx.fillStyle = INK;
    ctx.fillText(valueText, cx, cy + r * 0.82);
  }
  ctx.restore();
}

export function drawInstrumentPanel(ctx, state, t) {
  const { plane, fuel, hull } = state;
  const y = 596;
  ctx.save();
  const wood = ctx.createLinearGradient(0, y, 0, VIEW.h);
  wood.addColorStop(0, "#4a3226");
  wood.addColorStop(0.12, "#3a281e");
  wood.addColorStop(1, "#241812");
  ctx.fillStyle = wood;
  ctx.fillRect(0, y, VIEW.w, VIEW.h - y);
  ctx.fillStyle = "rgba(255,205,150,0.5)";
  ctx.fillRect(0, y, VIEW.w, 2.5);
  // Wood grain streaks.
  ctx.strokeStyle = "rgba(140,95,55,0.25)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(0, y + 14 + i * 13);
    ctx.bezierCurveTo(320, y + 8 + i * 13, 900, y + 20 + i * 13, VIEW.w, y + 12 + i * 13);
    ctx.stroke();
  }
  ctx.restore();

  gauge(ctx, 150, y + 54, 44, "KNOTS", String(Math.round(plane.speed)),
        plane.speed / 180, [[0, ""], [0.33, "60"], [0.66, "120"], [1, ""]], 0.3);
  gauge(ctx, 330, y + 54, 44, "ALT ×100FT", String(Math.round(plane.alt * 3.281)),
        (plane.alt * 3.281 % 1000) / 1000, [[0, ""], [0.25, "2"], [0.5, "5"], [0.75, "7"]]);
  gauge(ctx, 510, y + 54, 44, "HEADING", `${String(Math.round(plane.heading)).padStart(3, "0")}°`,
        plane.heading / 360, [[0, "N"], [0.25, "E"], [0.5, ""], [0.75, "W"]], null,
        [-Math.PI / 2, Math.PI * 1.5]);
  gauge(ctx, 690, y + 54, 44, "THROTTLE", `${Math.round(plane.throttle * 100)}%`,
        plane.throttle, [[0, ""], [0.5, ""], [1, ""]], 0.92);

  // Fuel and hull bars with brass frames.
  barMeter(ctx, 800, y + 34, 190, "FUEL", fuel / 100, fuel < 22 ? "#ff7a5c" : GOLD);
  barMeter(ctx, 800, y + 78, 190, "HULL", hull / 100, hull < 40 ? "#ff7a5c" : "#8fd08a");

  // Warning lamps: stall, terrain, gear, mail.
  const lamps = [
    ["STALL", plane.speed < 58, "#ff5040"],
    ["TERRAIN", state.terrainWarn, "#ffb03a"],
    ["GEAR ▼", true, "#37e08b"],
    ["MAIL", state.phase !== "landing", GOLD],
  ];
  lamps.forEach(([label, lit, colour], i) => {
    const x = 1030 + (i % 2) * 112, ly = y + 30 + Math.floor(i / 2) * 46;
    ctx.save();
    roundRect(ctx, x, ly, 100, 34, 8);
    const flash = lit && label === "STALL" && Math.sin(t * 9) > 0;
    ctx.fillStyle = lit ? colour : "rgba(70,55,45,0.85)";
    ctx.globalAlpha = lit ? (flash ? 0.45 : 0.95) : 0.8;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(20,12,8,0.8)"; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.font = "bold 14px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = lit ? "#2c1a10" : "rgba(255,235,205,0.45)";
    ctx.fillText(label, x + 50, ly + 22);
    ctx.restore();
  });

  // Controls reminder etched at the panel's left edge.
  ctx.save();
  ctx.font = "13px Georgia, serif";
  ctx.fillStyle = "rgba(255,227,190,0.72)";
  ctx.fillText("←→ roll · ↑↓ pitch · W/S throttle · Shift boost · Space brake", 24, y + 113);
  ctx.textAlign = "right";
  ctx.fillText("P pause · M mute · R restart", 1256, y + 113);
  ctx.restore();
}

function barMeter(ctx, x, y, w, label, frac, colour) {
  ctx.save();
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillStyle = "rgba(255,227,190,0.85)";
  ctx.fillText(label, x, y - 6);
  roundRect(ctx, x, y, w, 16, 8);
  ctx.fillStyle = "rgba(20,14,10,0.85)";
  ctx.fill();
  ctx.strokeStyle = "#a87f3d"; ctx.lineWidth = 1.6; ctx.stroke();
  if (frac > 0.01) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * Math.max(0, Math.min(1, frac)), 12, 6);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  ctx.font = "bold 12px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.textAlign = "right";
  ctx.fillText(`${Math.round(frac * 100)}%`, x + w, y - 6);
  ctx.restore();
}

// ------------------------------------------------------------ messages -----
export function drawBanner(ctx, text, sub, t) {
  ctx.save();
  ctx.globalAlpha = Math.min(1, t * 3);
  panel(ctx, VIEW.cx - 270, 150, 540, sub ? 84 : 58, 0.66);
  ctx.textAlign = "center";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillStyle = GOLD;
  ctx.fillText(text, VIEW.cx, 190);
  if (sub) {
    ctx.font = "italic 16px Georgia, serif";
    ctx.fillStyle = CREAM;
    ctx.fillText(sub, VIEW.cx, 218);
  }
  ctx.restore();
}

export function drawStallWarning(ctx, t) {
  if (Math.sin(t * 8) < -0.2) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "bold 26px Georgia, serif";
  ctx.fillStyle = "#ff6a55";
  ctx.strokeStyle = "rgba(60,10,10,0.8)";
  ctx.lineWidth = 5;
  ctx.strokeText("⚠ STALL — nose down, add throttle", VIEW.cx, 268);
  ctx.fillText("⚠ STALL — nose down, add throttle", VIEW.cx, 268);
  ctx.restore();
}

// ---------------------------------------------------------------- cards ----
export function drawTitleCard(ctx, t) {
  ctx.save();
  const pulse = 0.75 + Math.sin(t * 2.4) * 0.25;
  panel(ctx, 290, 100, 700, 386, 0.58);
  ctx.textAlign = "center";
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillStyle = "#ffd9a8";
  ctx.fillText("✉  the dawn post over Lumenbruck valley  ✉", VIEW.cx, 142);
  ctx.font = "bold 74px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.strokeStyle = "rgba(90,40,30,0.65)";
  ctx.lineWidth = 2;
  ctx.strokeText("MERIDIAN MAIL", VIEW.cx, 210);
  ctx.fillText("MERIDIAN MAIL", VIEW.cx, 210);
  ctx.font = "italic 23px Georgia, serif";
  ctx.fillStyle = GOLD;
  ctx.fillText("— alpine dawn delivery —", VIEW.cx, 246);

  ctx.font = "18px Georgia, serif";
  ctx.fillStyle = CREAM;
  const lines = [
    "Thread all 8 glowing mail rings down the valley,",
    "then bring her home onto grass strip 07 by the lake.",
    "Mind the gusts, the fuel, and the stall — the village",
    "is waiting for its letters with the coffee on.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.cx, 288 + i * 26));

  ctx.font = "bold 16px Georgia, serif";
  ctx.fillStyle = "#ffd9a8";
  ctx.fillText("← → / A D  roll      ↑ ↓  pitch      W / S  throttle", VIEW.cx, 416);
  ctx.fillText("Shift boost · Space brake · mouse steers · P pause · M mute", VIEW.cx, 440);

  ctx.globalAlpha = pulse;
  ctx.font = "bold 25px Georgia, serif";
  ctx.fillStyle = GOLD;
  ctx.fillText("Press ENTER or click to fly", VIEW.cx, 464);
  ctx.restore();
}

export function drawResultsCard(ctx, result, stats) {
  ctx.save();
  panel(ctx, 340, 96, 600, 452, 0.72);
  ctx.textAlign = "center";
  ctx.font = "italic 18px Georgia, serif";
  ctx.fillStyle = "#ffd9a8";
  ctx.fillText("✉  delivered before breakfast  ✉", VIEW.cx, 140);
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.fillText("TOUCHDOWN", VIEW.cx, 190);
  ctx.font = "italic 18px Georgia, serif";
  ctx.fillStyle = GOLD;
  ctx.fillText(result.verdict, VIEW.cx, 222);

  // The grade stamp, rotated like a postmark.
  ctx.save();
  ctx.translate(858, 178);
  ctx.rotate(0.22);
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.strokeStyle = "#ff8a70"; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 43, 0, Math.PI * 2);
  ctx.lineWidth = 1.6; ctx.stroke();
  ctx.font = "bold 58px Georgia, serif";
  ctx.fillStyle = "#ff8a70";
  ctx.fillText(result.grade, 0, 21);
  ctx.restore();

  const rows = [
    [`Mail rings  ${stats.ringsFlown} flown · ${stats.ringsMissed} missed`, result.rings],
    ["Landing (gentle · centred · speed)", result.landing],
    [`Time bonus  ${stats.timeText}`, result.timeBonus],
    [`Fuel remaining  ${Math.round(stats.fuel)}%`, result.fuelBonus],
  ];
  ctx.font = "19px Georgia, serif";
  rows.forEach(([label, value], i) => {
    const y = 282 + i * 42;
    ctx.textAlign = "left"; ctx.fillStyle = CREAM;
    ctx.fillText(label, 412, y);
    ctx.textAlign = "right"; ctx.fillStyle = GOLD;
    ctx.font = "bold 21px Georgia, serif";
    ctx.fillText(String(value), 868, y);
    ctx.font = "19px Georgia, serif";
    ctx.strokeStyle = "rgba(255,214,160,0.3)";
    ctx.beginPath(); ctx.moveTo(412, y + 12); ctx.lineTo(868, y + 12); ctx.stroke();
  });
  ctx.textAlign = "left";
  ctx.font = "bold 26px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.fillText("TOTAL", 412, 478);
  ctx.textAlign = "right";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 36px Georgia, serif";
  ctx.fillText(String(result.total), 868, 482);
  ctx.textAlign = "center";
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.fillText("Press R or ENTER to fly the dawn run again", VIEW.cx, 592);
  ctx.restore();
}

export function drawCrashCard(ctx, reason, stats) {
  ctx.save();
  ctx.fillStyle = "rgba(30,16,40,0.45)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 360, 170, 560, 330, 0.78);
  ctx.textAlign = "center";
  ctx.font = "bold 44px Georgia, serif";
  ctx.fillStyle = "#ff9a80";
  ctx.fillText("DOWN IN THE VALLEY", VIEW.cx, 238);
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.fillText(reason, VIEW.cx, 278);
  ctx.font = "18px Georgia, serif";
  ctx.fillText(`Rings threaded: ${stats.ringsFlown} of ${RING_COUNT}   ·   Time aloft: ${stats.timeText}`, VIEW.cx, 330);
  ctx.fillText("The mail is soggy, the pilot is sheepish,", VIEW.cx, 366);
  ctx.fillText("and the village puts the kettle on anyway.", VIEW.cx, 394);
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillStyle = GOLD;
  ctx.fillText("Press R or ENTER to try again", VIEW.cx, 470);
  ctx.restore();
}

export function drawPauseCard(ctx) {
  ctx.save();
  ctx.fillStyle = "rgba(24,18,48,0.5)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 440, 250, 400, 190, 0.8);
  ctx.textAlign = "center";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillStyle = CREAM;
  ctx.fillText("PAUSED", VIEW.cx, 322);
  ctx.font = "18px Georgia, serif";
  ctx.fillStyle = GOLD;
  ctx.fillText("The dawn waits. Press P to fly on.", VIEW.cx, 362);
  ctx.restore();
}
