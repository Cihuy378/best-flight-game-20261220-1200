// Meridian Mail — alpine dawn delivery.
// Boot, input, the flight model and the sortie loop: title, eight mail
// rings down the valley, a lakeside landing, results, and restart. The
// scenery lives in world.js, the aircraft in aircraft.js, the mission
// furniture in mission.js, the instruments in hud.js, sound in audio.js.

import { VIEW, drawSky, drawTerrain, drawTrees, drawVillage, drawMist,
         drawBirds, valleyCentre, terrainHeight, project } from "./world.js";
import { drawAircraft, drawPlaneShadow, updateExhaust } from "./aircraft.js";
import { buildRings, drawRings, drawRunway, drawObjectiveArrow, Particles,
         scoreTouchdown, runwayCentreX, RUNWAY, RING_COUNT, RING_RADIUS } from "./mission.js";
import { drawTopHud, drawInstrumentPanel, drawBanner, drawStallWarning,
         drawTitleCard, drawResultsCard, drawCrashCard, drawPauseCard } from "./hud.js";
import { FlightAudio } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const audio = new FlightAudio();
const particles = new Particles();
const query = new URLSearchParams(location.search);
const SHOT = query.get("shot"); // deterministic screenshot states, no input

// ------------------------------------------------------------ state --------
let mode = "title";       // title | flying | results | crash
let paused = false;
let phase = "rings";      // rings | landing
let plane, rings, fuel, hull, seconds, ringsFlown, ringsMissed;
let banner = null;        // { text, sub, until }
let result = null, crashReason = "";
let windKt = 0, terrainWarn = false, stallBeepAt = 0;
let elapsed = 0;
let planeScale = 1; // screenshot states may pull the camera back a touch

function freshPlane() {
  return {
    x: valleyCentre(0) - 30, z: 0, alt: 235,
    speed: 108, throttle: 0.66, bank: 0, pitch: 0,
    heading: 70, headingDrift: 0, pitchView: 0, vspeed: 0,
  };
}

function resetSortie() {
  plane = freshPlane();
  rings = buildRings();
  rings[0].state = "next";
  fuel = 100; hull = 100; seconds = 0;
  ringsFlown = 0; ringsMissed = 0;
  phase = "rings"; result = null; banner = null;
  particles.list.length = 0;
}

function showBanner(text, sub = "", secondsShown = 2.6) {
  banner = { text, sub, until: elapsed + secondsShown, born: elapsed };
}

function timeText() {
  const mm = Math.floor(seconds / 60);
  const ss = String(Math.floor(seconds % 60)).padStart(2, "0");
  return `${mm}:${ss}`;
}

// ------------------------------------------------------------- input -------
const keys = new Set();
const mouse = { x: 0, y: 0, active: false, at: -9 };
addEventListener("keydown", (e) => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) e.preventDefault();
  keys.add(e.code);
  if (e.code === "KeyM") audio.toggleMute();
  if (e.code === "KeyP" && mode === "flying") paused = !paused;
  if (e.code === "Enter") {
    audio.start();
    if (mode === "title" || mode === "results" || mode === "crash") startSortie();
  }
  if (e.code === "KeyR" && mode !== "title") startSortie();
});
addEventListener("keyup", (e) => keys.delete(e.code));
canvas.addEventListener("pointermove", (e) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  mouse.active = true;
  mouse.at = elapsed;
});
canvas.addEventListener("pointerdown", () => {
  audio.start();
  if (mode === "title" || mode === "results" || mode === "crash") startSortie();
});
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (mode === "flying") plane.throttle = clamp(plane.throttle - Math.sign(e.deltaY) * 0.06, 0, 1);
}, { passive: false });

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, f) => a + (b - a) * f;

function startSortie() {
  resetSortie();
  mode = "flying";
  paused = false;
  audio.start();
  showBanner("DAWN MAIL RUN", "Thread ring 1 — mind the gusts off the lake", 3);
}

// -------------------------------------------------------- flight model -----
function stepFlight(dt) {
  seconds += dt;
  // Wind: a valley breeze with slow gusts that shove the plane sideways.
  windKt = Math.sin(elapsed * 0.21) * 6 + Math.sin(elapsed * 0.73 + 1.3) * 4.5;

  const rollKey = (keys.has("ArrowRight") || keys.has("KeyD") ? 1 : 0)
                - (keys.has("ArrowLeft") || keys.has("KeyA") ? 1 : 0);
  const pitchKey = (keys.has("ArrowUp") ? 1 : 0) - (keys.has("ArrowDown") ? 1 : 0);
  const mouseFresh = mouse.active && elapsed - mouse.at < 2.5;
  const rollIn = rollKey !== 0 ? rollKey : mouseFresh ? clamp(mouse.x * 1.5, -1, 1) : 0;
  const pitchIn = pitchKey !== 0 ? pitchKey : mouseFresh ? clamp(-mouse.y * 1.4, -1, 1) : 0;

  if (keys.has("KeyW")) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (keys.has("KeyS")) plane.throttle = clamp(plane.throttle - dt * 0.55, 0, 1);
  const boost = keys.has("ShiftLeft") || keys.has("ShiftRight");
  const brake = keys.has("Space");

  fuel = Math.max(0, fuel - dt * (0.16 + plane.throttle * 0.34 + (boost ? 0.5 : 0)));
  const power = fuel > 0 ? plane.throttle : 0;
  if (fuel === 0 && !banner) showBanner("FUEL EMPTY", "Glide her home — the strip is by the lake", 3.4);

  // Bank answers quickly but settles; pitch is gentler.
  const bankTarget = rollIn * 0.62;
  plane.bank = lerp(plane.bank, bankTarget, 1 - Math.exp(-dt * 4.2));
  plane.pitch = lerp(plane.pitch, pitchIn, 1 - Math.exp(-dt * 3.2));

  // Airspeed: engine pulls toward a throttle speed, climbing bleeds it,
  // diving gains it, boost and brake bend the curve.
  const stallSpeed = 56;
  let targetSpeed = 50 + power * 108 + (boost ? 24 : 0) - (brake ? 30 : 0)
                  - plane.pitch * 16;
  plane.speed = lerp(plane.speed, clamp(targetSpeed, 34, 188), 1 - Math.exp(-dt * 0.55));

  // Vertical speed from pitch and energy; below stall the nose drops away.
  const stalled = plane.speed < stallSpeed;
  let vsTarget = plane.pitch * (plane.speed * 0.16) - 1.6;
  if (stalled) vsTarget = -9 - (stallSpeed - plane.speed) * 0.35;
  plane.vspeed = lerp(plane.vspeed, vsTarget, 1 - Math.exp(-dt * 2.4));
  plane.alt += plane.vspeed * dt;

  const metresPerSecond = plane.speed * 0.514;
  const prevZ = plane.z;
  plane.z += metresPerSecond * dt;
  plane.x += (Math.sin(plane.bank) * metresPerSecond * 0.62 + windKt * 0.55) * dt;
  plane.heading = (70 + plane.bank * 52 + windKt * 0.4 + 360) % 360;
  plane.headingDrift = Math.sin(plane.bank) * 0.30;
  plane.pitchView = clamp(-plane.vspeed * 2.6, -46, 52);

  if (stalled && elapsed > stallBeepAt) {
    stallBeepAt = elapsed + 0.55;
    audio.stallBeep();
  }

  checkRings(prevZ);
  checkGround();
  const groundHere = terrainHeight(plane.x - valleyCentre(plane.z), plane.z);
  terrainWarn = plane.alt - groundHere < 62 && plane.alt < 190;
}

function checkRings(prevZ) {
  if (phase !== "rings") return;
  const ring = rings.find((r) => r.state === "next");
  if (!ring || prevZ >= ring.z || plane.z < ring.z) return;
  const dx = plane.x - ring.x, dy = plane.alt - ring.alt;
  const dist = Math.hypot(dx, dy);
  const screen = project(plane, ring.x, ring.alt, ring.z) || { x: VIEW.cx, y: 320 };
  if (dist <= RING_RADIUS + 8) {
    ring.state = "flown";
    ringsFlown++;
    const clipped = dist > RING_RADIUS - 4;
    if (clipped) {
      hull = Math.max(0, hull - 12);
      showBanner("CLIPPED THE HOOP!", "Canvas torn, mail safe — hull −12%", 2.4);
      audio.thud(false);
    } else {
      showBanner(`RING ${ring.index + 1} THREADED ✉`,
                 ringsFlown === RING_COUNT ? "All mail aboard — bring her home to strip 07"
                                           : `${RING_COUNT - ringsFlown} to go`, 2.4);
      audio.ringChime(ringsFlown);
    }
    particles.burst(screen.x, screen.y, ["#ffbe4f", "#fff3da", "#e2706a", "#8fd0d8"], 52, 330);
  } else {
    ring.state = "missed";
    ringsMissed++;
    showBanner(`RING ${ring.index + 1} MISSED`, "That village gets yesterday's news", 2.4);
    audio.missedBuzz();
  }
  const next = rings.find((r) => r.state === "waiting");
  if (next) next.state = "next";
  else {
    phase = "landing";
    showBanner("MAIL ABOARD", "Line up on strip 07 — two whites, two reds", 3.6);
  }
}

function checkGround() {
  const runwayCx = runwayCentreX(RUNWAY.z);
  const onStrip = Math.abs(plane.x - runwayCx) < RUNWAY.width / 2 + 4
               && plane.z > RUNWAY.z - 10 && plane.z < RUNWAY.z + RUNWAY.length;
  const ground = onStrip ? 1 : terrainHeight(plane.x - valleyCentre(plane.z), plane.z);

  if (plane.z > RUNWAY.z + RUNWAY.length + 700 && phase === "landing") {
    // Overshoot: swing back around for another approach, fuel permitting.
    plane.z = RUNWAY.z - 1700;
    plane.x = valleyCentre(plane.z) + 60;
    plane.alt = Math.max(plane.alt, 250);
    showBanner("GOING AROUND", "Long final again — watch the fuel gauge", 3);
    return;
  }
  if (plane.alt > ground + 2.2) return;

  if (onStrip && phase === "landing") {
    const sink = -plane.vspeed;
    if (sink > 7.2 || plane.speed > 138) {
      crash(sink > 7.2 ? "She arrived like a dropped piano." : "Too fast — the fence at the far end objected.");
      return;
    }
    plane.alt = 2.2;
    result = scoreTouchdown({
      sinkRate: sink, centreOffset: plane.x - runwayCx,
      speedKnots: plane.speed, ringsFlown, ringsMissed,
      seconds, fuelLeft: fuel,
    });
    mode = "results";
    audio.thud(false);
    audio.fanfare();
    particles.burst(VIEW.cx, 470, ["#ffbe4f", "#fff3da", "#8fd08a", "#e2706a"], 90, 420);
    return;
  }
  const inLake = Math.abs(plane.x - valleyCentre(plane.z)) < 150;
  if (inLake) { audio.splash(); crash("A very wet delivery. The letters are swimming."); }
  else if (ground > 160) crash("The mountain was exactly where the chart said.");
  else crash("Down in the pines short of the strip.");
}

function crash(reason) {
  crashReason = reason;
  mode = "crash";
  hull = Math.max(0, hull - 55);
  audio.thud(true);
  particles.burst(VIEW.cx, 480, ["#e2706a", "#f6e3bd", "#8a7a68"], 70, 380);
}

// --------------------------------------------------------------- render ----
function nextTarget() {
  if (phase === "rings") return rings.find((r) => r.state === "next") || null;
  return { x: runwayCentreX(RUNWAY.z), alt: 30, z: RUNWAY.z + 150 };
}

function render(t) {
  drawSky(ctx, plane, t);
  drawTerrain(ctx, plane, t);
  drawVillage(ctx, plane, t);
  drawMist(ctx, plane, t);
  drawRunway(ctx, plane, t, phase === "landing" && mode !== "title");
  drawTrees(ctx, plane);
  drawRings(ctx, plane, rings, t);
  drawBirds(ctx, plane, t);
  drawPlaneShadow(ctx, plane);

  const planeCx = VIEW.cx + Math.sin(plane.bank) * 46;
  const planeCy = mode === "title" ? 548 : 448 - plane.pitch * 26;
  drawAircraft(ctx, plane, t, planeCx, planeCy, mode === "title" ? 0.8 : planeScale);
  particles.draw(ctx);

  if (mode === "flying") drawObjectiveArrow(ctx, plane, nextTarget(), t);
  drawTopHud(ctx, { plane, phase, ringsFlown, ringsMissed, seconds, wind: windKt });
  drawInstrumentPanel(ctx, { plane, fuel, hull, phase, terrainWarn }, t);

  if (banner && elapsed < banner.until && mode === "flying") {
    drawBanner(ctx, banner.text, banner.sub, elapsed - banner.born);
  }
  if (mode === "flying" && plane.speed < 56) drawStallWarning(ctx, t);
  if (mode === "title") drawTitleCard(ctx, t);
  if (mode === "results" && result) {
    drawResultsCard(ctx, result, { ringsFlown, ringsMissed, fuel, timeText: timeText() });
  }
  if (mode === "crash") {
    drawCrashCard(ctx, crashReason, { ringsFlown, timeText: timeText() });
  }
  if (paused) drawPauseCard(ctx);
}

// ------------------------------------------------- screenshot states -------
function applyShotState(name) {
  resetSortie();
  elapsed = 12.35;
  const setRings = (flown) => {
    rings.forEach((r, i) => {
      r.state = i < flown ? "flown" : i === flown ? "next" : "waiting";
    });
    ringsFlown = flown; ringsMissed = 0;
  };
  if (name === "title") {
    mode = "title";
    plane.z = 1010; plane.x = valleyCentre(1010) + 46; plane.alt = 258;
    plane.bank = 0.17; plane.speed = 112; plane.throttle = 0.7; plane.heading = 79;
    setRings(0);
  } else if (name === "rings") {
    mode = "flying";
    const ring = rings[4];
    plane.z = ring.z - 215; plane.x = ring.x - 26; plane.alt = ring.alt + 14;
    plane.bank = 0.4; plane.pitch = 0.18; plane.speed = 121; plane.throttle = 0.78;
    plane.heading = 91; plane.headingDrift = 0.11; plane.pitchView = -14;
    seconds = 71; fuel = 74; windKt = 6;
    setRings(4);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2;
      particles.list.push({
        x: VIEW.cx - 60 + Math.cos(a) * (60 + (i % 5) * 26),
        y: 300 + Math.sin(a) * (46 + (i % 4) * 20),
        vx: 0, vy: 0, age: 0.25, life: 1.4, size: 4 + (i % 4),
        colour: ["#ffbe4f", "#fff3da", "#e2706a", "#8fd0d8"][i % 4],
        spin: i,
      });
    }
    showBanner("RING 4 THREADED ✉", "4 to go — the valley narrows ahead", 99);
  } else if (name === "landing") {
    mode = "flying";
    phase = "landing";
    plane.z = RUNWAY.z - 520;
    plane.x = runwayCentreX(RUNWAY.z) - 158;
    planeScale = 0.84;
    plane.alt = 42; plane.bank = 0.18; plane.pitch = -0.22;
    plane.speed = 83; plane.throttle = 0.32; plane.heading = 65;
    plane.headingDrift = -0.03; plane.pitchView = 18; plane.vspeed = -2.4;
    seconds = 158; fuel = 38; windKt = -4;
    setRings(RING_COUNT);
    rings.forEach((r) => { r.state = "flown"; });
    showBanner("FINAL APPROACH", "Strip 07 ahead — two whites, two reds", 99);
  } else { // flight, the cover
    mode = "flying";
    plane.z = 1095; plane.x = valleyCentre(1095) + 34; plane.alt = 228;
    plane.bank = -0.24; plane.pitch = 0.12; plane.speed = 117; plane.throttle = 0.74;
    plane.heading = 54; plane.headingDrift = -0.09; plane.pitchView = -9;
    seconds = 34; fuel = 88; windKt = 5;
    setRings(1);
  }
  terrainWarn = false;
  if (banner) banner.born = elapsed - 2;
}

// ---------------------------------------------------------------- loop -----
resetSortie();
if (SHOT) applyShotState(SHOT);

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (SHOT) {
    render(12.35);
    requestAnimationFrame(frame);
    return;
  }
  elapsed += dt;
  if (mode === "title") {
    // Scenic auto-flight behind the title card.
    plane.z += 42 * dt;
    plane.x = valleyCentre(plane.z) + Math.sin(elapsed * 0.24) * 80;
    plane.alt = 252 + Math.sin(elapsed * 0.4) * 16;
    plane.bank = Math.cos(elapsed * 0.24) * 0.2;
    plane.heading = 70 + plane.bank * 52;
    plane.headingDrift = Math.sin(plane.bank) * 0.3;
    if (plane.z > 4200) plane.z = 200;
  } else if (mode === "flying" && !paused) {
    stepFlight(dt);
  }
  updateExhaust(dt, plane, elapsed);
  particles.update(dt);
  audio.update(plane.throttle, plane.speed, mode === "flying" && !paused);
  render(elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
