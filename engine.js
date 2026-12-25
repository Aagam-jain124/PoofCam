// Poofcam effects engine. One active effect at a time.
(() => {
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctx2d = (c, o) => c.getContext('2d', o);

// id, name, tab
const EFFECTS = [
  ['disperse','Disperse','vanish'], ['teleport','Teleport','vanish'], ['vortex','Vortex','vanish'], ['melt','Melt','vanish'],
  ['portal','Portal','vanish'], ['dash','Lightning dash','vanish'], ['birds','Crows','vanish'], ['butterflies','Butterflies','vanish'],
  ['shatter','Shatter','vanish'], ['burn','Burn','vanish'], ['sand','Sand','vanish'], ['ink','Ink','vanish'], ['log','Log swap','vanish'],
  ['aura','Power up','powers'], ['laser','Laser eyes','powers'], ['fire','Fire hands','powers'], ['dragon','Dragon','powers'],
  ['wings','Wings','powers'], ['echo','Echo trail','powers'], ['lightning','Lightning','powers'], ['orb','Energy orb','powers'],
  ['shields','Rune shields','powers'], ['clones','Clones','powers'], ['ravana','Ravana','powers'], ['armour','Armour','powers'], ['eyes','Crimson eyes','powers'],
  ['galaxy','Galaxy body','worlds'], ['cloak','Invisibility','worlds'], ['hologram','Hologram','worlds'], ['hole','Black hole','worlds'],
  ['frost','Deep freeze','worlds'], ['temple','Crimson gate','worlds'], ['timestop','Time stop','worlds'], ['neon','Neon','worlds'],
  ['coderain','Data storm','worlds'],
  ...[['meme','Meme pop-up'],['bighead','Big head'],['pinhead','Tiny head'],['googly','Googly eyes'],['disguise','Disguise'],['clown','Clown'],['potato','Veggie face'],
    ['dizzy','Dizzy'],['steam','Steaming mad'],['tears','Cry river'],['ears','Animal ears'],['cash','Money rain']].map(([a, b]) => [a, b, 'comedy']),
].map(([id, name, tab]) => ({ id, name, tab, exit: tab === 'vanish' }));
const BY_ID = Object.fromEntries(EFFECTS.map((e) => [e.id, e]));
// drawing order when effects are combined: head shape, then rooms, then your body, then things around and on you
const ORDER = ['bighead','pinhead','hole','temple','coderain','timestop','galaxy','hologram','frost','neon','cloak','echo','clones','ravana','wings','aura','armour','eyes',
  'potato','googly','disguise','clown','ears','tears','steam','dizzy','shields','orb','fire','laser','lightning','dragon','cash'];
const MAX_LAYERS = 4;

const S = {
  active: null, shown: null, p: 0, since: 0, combo: [], layers: new Map(), variant: {}, cal: { hold: 850, size: 1, lift: 0, edge: 0 }, home: null, gestures: true, t: 0,
  timer: { off: 0, delay: 0 }, pending: new Map(), ends: new Map(), locked: false,
  face: null, hands: [], seen: null, teaching: null, tools: {}, tag: '', backdrop: null, hud: null, ready: false, error: null, listeners: new Set(),
};
const emit = () => S.listeners.forEach((f) => f());

let W = 640, H = 360, out, x, frame, fx, person, px, work, wx, plate, plx, mask, mx, sil, slx, tmp, tx;
let hasMask = false, box = { x: .3, y: .2, w: .4, h: .8 }, plateLocked = false, parts = null, snap = null, maskData = null, frozen = null;

function size(w, h) {
  const k = Math.min(1, 1280 / w); W = Math.round(w * k); H = Math.round(h * k);
  if (!out) out = canvas(W, H);
  out.width = W; out.height = H; x = ctx2d(out);
  [frame, person, work, plate, sil, tmp] = [0,1,2,3,4,5].map(() => canvas(W, H));
  fx = ctx2d(frame); px = ctx2d(person); wx = ctx2d(work); plx = ctx2d(plate); slx = ctx2d(sil); tx = ctx2d(tmp);
  mask = canvas(256, 144); mx = ctx2d(mask, { willReadFrequently: true });
  hasMask = false; plateLocked = false; parts = null; guess = job = null; learned = 0; gain = [1, 1, 1];
}

// ---------- models ----------
let seg, faceDet, handDet, loading;
async function load(getAssets) {
  return loading ||= (async () => {
    const V = window.__poofVision;
    const a = await getAssets();
    const factory = window.ModuleFactory;
    const fileset = { wasmLoaderPath: '', wasmBinaryPath: 'poofcam.wasm' };
    const make = (Task, buf, extra) => {
      window.ModuleFactory = (m) => factory({ ...m, instantiateWasm: (imports, done) => {
        WebAssembly.instantiate(a.wasm, imports).then((r) => done(r.instance, r.module)); return {};
      } });
      return Task.createFromOptions(fileset, { baseOptions: { modelAssetBuffer: new Uint8Array(buf) }, runningMode: 'VIDEO', ...extra });
    };
    seg = await make(V.ImageSegmenter, a.person, { outputConfidenceMasks: true, outputCategoryMask: false });
    S.ready = true; emit();
    try { faceDet = await make(V.FaceDetector, a.face); } catch (e) { console.warn('[Poofcam] face tracking off', e); }
    try { handDet = await make(V.HandLandmarker, a.hand, { numHands: 2, minHandDetectionConfidence: .4, minHandPresenceConfidence: .4 }); } catch (e) { console.warn('[Poofcam] hand tracking off', e); }
    emit();
  })().catch((e) => { S.error = String(e); console.error('[Poofcam]', e); emit(); });
}

let lastTs = 0, count = 0;
const stamp = () => (lastTs = Math.max(lastTs + 1, Math.round(performance.now())));

function analyse() {
  const busy = S.shown !== null || S.layers.size > 0 || roomTools() || S.tools.soft || S.tools.privacy;
  count++;
  if (seg && (busy || !hasMask || learned < 10 || count % 3 === 0)) {
    seg.segmentForVideo(frame, stamp(), (r) => {
      const m = r.confidenceMasks[0], data = m.getAsFloat32Array();
      if (mask.width !== m.width || mask.height !== m.height) { mask.width = m.width; mask.height = m.height; }
      const img = mx.createImageData(m.width, m.height);
      const prev = maskData?.length === data.length ? maskData : null;
      const cur = new Float32Array(data.length);
      let x0 = m.width, x1 = 0, y0 = m.height, y1 = 0;
      for (let i = 0; i < data.length; i++) {
        const v = prev ? data[i] * .75 + prev[i] * .25 : data[i]; cur[i] = v;
        img.data[i * 4 + 3] = 255 * ease(clamp((v - .3 - S.cal.edge) / .45));
        if (v > .6) { const cx = i % m.width, cy = (i / m.width) | 0; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
      }
      maskData = cur; mx.putImageData(img, 0, 0); hasMask = true;
      if (x1 > x0) box = { x: x0 / m.width, y: y0 / m.height, w: (x1 - x0) / m.width, h: (y1 - y0) / m.height };
    });
    const t = performance.now();
    if (hasMask && t - measuredAt > 80) { measuredAt = t; matchExposure(); learnPlate(); }
  }
  const anchored = on('eyes', 'armour', 'laser', 'wings', 'bighead', 'pinhead', 'googly', 'disguise', 'clown', 'potato', 'dizzy', 'steam', 'tears', 'ears') || S.calibrating || S.tools.privacy || S.tools.framing;
  if (faceDet && ((anchored && count % 3 === 1) || ((S.gestures || window.__poofMemes.visible()) && count % 6 === 3))) {
    const d = faceDet.detectForVideo(frame, stamp()).detections[0];
    if (d) {
      const k = d.keypoints.map((q) => ({ x: q.x * W, y: q.y * H }));
      let n = { eyes: k.slice(0, 2), mouth: k[3], x: d.boundingBox.originX, y: d.boundingBox.originY, w: d.boundingBox.width, h: d.boundingBox.height, at: performance.now() };
      const o = S.face;
      if (o && n.at - o.at < 600) {
        // steady when you are still, quick when you move
        const a = clamp(.3 + Math.hypot(n.x - o.x, n.y - o.y) / n.w * 4), m = (u, v) => u + (v - u) * a, pt = (u, v) => ({ x: m(u.x, v.x), y: m(u.y, v.y) });
        n = { eyes: [pt(o.eyes[0], n.eyes[0]), pt(o.eyes[1], n.eyes[1])], mouth: pt(o.mouth, n.mouth), x: m(o.x, n.x), y: m(o.y, n.y), w: m(o.w, n.w), h: m(o.h, n.h), at: n.at };
      }
      S.face = n;
    }
  }
  const wantHands = S.gestures || S.teaching || on('orb', 'shields', 'fire', 'laser');
  if (handDet && wantHands && count % (S.hands.length ? 2 : 4) === 0) {
    const r = handDet.detectForVideo(frame, stamp()), now = performance.now();
    const found = smooth(r.landmarks.map((l, i) => ({ p: l.map((q) => ({ x: q.x * W, y: q.y * H })), w: r.worldLandmarks[i] })), now);
    S.hands = found.map((h) => h.p.map((q) => ({ x: q.x / W, y: q.y / H })));
    S.seen = found[0] || null;
    if (S.teaching) S.teaching(found);
    else if (S.gestures) gestures(found);
  }
}

// Cameras brighten and darken on their own, most of all when you leave the picture. `gain` is how
// much brighter each colour is now than in the saved room, measured on the wall you are not covering.
const SW = 64, SH = 36;
let gain = [1, 1, 1], probes = null, spare = null, measuredAt = 0;
function matchExposure() {
  probes ||= [0, 1, 2].map(() => ctx2d(canvas(SW, SH), { willReadFrequently: true }));
  const [live, room, you] = probes;
  live.drawImage(frame, 0, 0, SW, SH);
  room.clearRect(0, 0, SW, SH); room.drawImage(plate, 0, 0, SW, SH);
  you.clearRect(0, 0, SW, SH);
  for (const [dx, dy] of [[0,0],[3,0],[-3,0],[0,3],[0,-3],[3,-3],[-3,-3]]) you.drawImage(mask, dx, dy, SW, SH);
  const [a, b, m] = probes.map((p) => p.getImageData(0, 0, SW, SH).data), cells = [[], [], []];
  for (let cy = 0; cy < SH; cy += 4) for (let cx = 0; cx < SW; cx += 4) {
    const now = [0, 0, 0], then = [0, 0, 0]; let n = 0;
    for (let y = cy; y < cy + 4; y++) for (let x = cx; x < cx + 4; x++) {
      const i = (y * SW + x) * 4;
      // skip you, parts of the room not seen yet, and burnt-out or black pixels
      if (m[i + 3] > 40 || b[i + 3] < 200 || Math.max(a[i], a[i + 1], a[i + 2], b[i], b[i + 1], b[i + 2]) > 247 || a[i] + a[i + 1] + a[i + 2] < 24) continue;
      for (let c = 0; c < 3; c++) { now[c] += a[i + c]; then[c] += b[i + c]; }
      n++;
    }
    if (n >= 8) for (let c = 0; c < 3; c++) cells[c].push(now[c] / Math.max(1, then[c]));
  }
  if (cells[0].length < 6) return;
  // the middle value ignores things that moved
  gain = cells.map((list, c) => {
    const next = clamp(list.sort((p, q) => p - q)[list.length >> 1], .5, 2);
    return Math.abs(next / gain[c] - 1) > .03 ? next : gain[c] + (next - gain[c]) * .3;
  });
}
function applyGain(ctx, g) {
  if (g.every((v) => Math.abs(v - 1) < .01)) return;
  const down = g.map((v) => Math.round(255 * Math.min(1, v))), up = g.map((v) => Math.round(255 * clamp(v - 1)));
  const paint = (c, mode, colour) => { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = mode; c.fillStyle = `rgb(${colour})`; c.fillRect(0, 0, W, H); c.restore(); };
  const brighter = up.some((v) => v > 0);
  if (brighter) {
    if (spare?.width !== W || spare.height !== H) spare = canvas(W, H);
    const s = ctx2d(spare); s.globalCompositeOperation = 'copy'; s.drawImage(ctx.canvas, 0, 0); s.globalCompositeOperation = 'source-over';
    paint(s, 'multiply', up);
  }
  if (down.some((v) => v < 255)) paint(ctx, 'multiply', down);
  if (brighter) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(spare, 0, 0); ctx.restore(); }
}
// Where the webcam allows it, stop it from adjusting by itself at all.
let camera = null;
const lockModes = [['exposureMode', 'exposureTime'], ['whiteBalanceMode', 'colorTemperature']];
const canLock = () => !!camera?.getCapabilities?.().exposureMode?.includes('manual');
async function lockCamera(on) {
  const caps = camera.getCapabilities(), now = camera.getSettings(), set = {}, mode = on ? 'manual' : 'continuous';
  for (const [key, value] of lockModes) if (caps[key]?.includes(mode)) { set[key] = mode; if (on && now[value]) set[value] = now[value]; }
  await camera.applyConstraints({ advanced: [set] });
  S.locked = on; emit();
}

// Background memory: keep updating the pixels that are not you.
function learnPlate() {
  if (!hasMask || plateLocked) return;
  tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, W, H); tx.drawImage(frame, 0, 0);
  applyGain(tx, gain.map((v) => 1 / v));  // store everything at the saved room's brightness
  tx.globalCompositeOperation = 'destination-out'; tx.filter = `blur(${W / 100}px)`;
  const g = W * .045;
  for (const [dx, dy] of [[0,0],[g,0],[-g,0],[0,g],[0,-g],[g,-g],[-g,-g]]) tx.drawImage(mask, dx, dy, W, H);
  tx.filter = 'none'; tx.globalCompositeOperation = 'source-over';
  plx.globalAlpha = .35; plx.drawImage(tmp, 0, 0); plx.globalAlpha = 1;
  learned++;
}
// Guess for the parts of the room never seen, rebuilt from the visible pattern.
let guess = null, job = null, learned = 0, filledAt = -1, filledX = 0;
function fillRoom(budget) {
  if (plateLocked) return;
  if (!job) {
    if (learned < 8) return;
    // redo it now and then, and soon after you shift in your seat (more of the wall is visible then)
    const moved = Math.abs(box.x + box.w / 2 - filledX) > .06;
    if (guess && (S.shown || S.layers.size || learned - filledAt < (moved ? 40 : 600))) return;
    filledX = box.x + box.w / 2;
    const small = canvas(640, Math.round(640 * H / W)), s = ctx2d(small, { willReadFrequently: true });
    s.drawImage(plate, 0, 0, small.width, small.height);
    job = { gen: window.__poofInpaint(s.getImageData(0, 0, small.width, small.height).data, small.width, small.height), w: small.width, h: small.height };
    filledAt = learned;
  }
  const end = performance.now() + budget;
  while (performance.now() < end) {
    const r = job.gen.next();
    if (!r.done) continue;
    if (r.value) { guess = canvas(job.w, job.h); ctx2d(guess).putImageData(new ImageData(r.value, job.w, job.h), 0, 0); emit(); }
    job = null; return;
  }
}
function drawPlate(c) { rawPlate(c); applyGain(c, gain); treatRoom(c); }
function rawPlate(c) {
  if (plateLocked) return c.drawImage(plate, 0, 0);
  if (!guess && job) fillRoom(8000);  // vanishing before it is ready: finish now
  if (!guess) { c.save(); c.filter = `blur(${W / 25}px)`; c.drawImage(plate, 0, 0); c.restore(); c.drawImage(plate, 0, 0); return; }
  c.drawImage(plate, 0, 0); c.drawImage(guess, 0, 0, W, H);
}
function captureRoom() { plx.drawImage(frame, 0, 0); plateLocked = true; gain = [1, 1, 1]; }

// ---------- gestures ----------
// Steady the landmarks: heavy smoothing for a still hand, almost none for a moving one.
let before = [];
function smooth(found, now) {
  const out = found.map((h) => {
    const old = before.find((o) => now - o.t < 250 && Math.hypot(o.p[0].x - h.p[0].x, o.p[0].y - h.p[0].y) < W * .12);
    if (!old) return { ...h, t: now };
    const move = Math.hypot(h.p[9].x - old.p[9].x, h.p[9].y - old.p[9].y) / W, a = clamp(.45 + move * 18);
    const mix = (n, o) => n.map((q, i) => ({ x: o[i].x + (q.x - o[i].x) * a, y: o[i].y + (q.y - o[i].y) * a, z: (o[i].z || 0) + ((q.z || 0) - (o[i].z || 0)) * a }));
    return { p: mix(h.p, old.p), w: mix(h.w, old.w), t: now };
  });
  before = out; return out;
}
const G = window.__poofGestures, track = G.tracker();
const EFFECT_OF = Object.fromEntries(G.LIST.map(([g, fx]) => [g, fx]));
function gestures(hands) {
  const now = performance.now();
  const f = S.face && now - S.face.at < 3000 ? { eyes: S.face.eyes, mouth: S.face.mouth, w: S.face.w } : null;
  const r = track(hands, f, now, W, H, S.cal.hold);
  S.hud = r.pose ? { gesture: r.pose, effect: EFFECT_OF[r.pose] || r.pose, progress: r.fire ? 1 : r.progress, at: now } : S.hud && now - S.hud.at < 700 ? S.hud : null;
  if (r.fire) toggle(EFFECT_OF[r.fire] || r.fire);
}

function toggle(id) {
  const e = BY_ID[id]; if (!e) return;
  if (id === 'meme') { window.__poofMemes.show(); return emit(); }
  if (S.pending.delete(id)) return emit();  // pressing again cancels a countdown
  if (S.timer.delay && !isOn(id)) { S.pending.set(id, performance.now() + S.timer.delay * 1000); return emit(); }
  flip(id);
}
const isOn = (id) => S.active === id || S.combo.includes(id);
function flip(id) {
  const e = BY_ID[id];
  if (e.exit) S.active = S.active === id ? null : id;
  else {
    S.active = null;  // choosing a power brings you back
    const i = S.combo.indexOf(id);
    if (i >= 0) S.combo.splice(i, 1); else { S.combo.push(id); if (S.combo.length > MAX_LAYERS) S.combo.shift(); }
  }
  if (isOn(id) && S.timer.off) S.ends.set(id, performance.now() + S.timer.off * 1000); else S.ends.delete(id);
  emit();
}
// start countdowns that are due, and stop effects whose time is up
function runTimers() {
  const now = performance.now(); let changed = false;
  for (const [id, at] of S.pending) if (now >= at) { S.pending.delete(id); if (!isOn(id)) flip(id); }
  for (const [id, at] of S.ends) {
    if (isOn(id) && now < at) continue;
    if (S.active === id) S.active = null;
    S.combo = S.combo.filter((c) => c !== id);
    S.ends.delete(id); changed = true;
  }
  if (changed) emit();
}
const on = (...ids) => ids.some((i) => S.layers.has(i));
const variant = (id) => S.variant[id] || 0;
function clearAll() { S.combo = []; S.active = null; S.pending.clear(); S.ends.clear(); emit(); }

// ---------- helpers ----------
const centre = () => ({ x: (box.x + box.w / 2) * W, y: (box.y + box.h / 2) * H });
function tinted(colour) {
  slx.globalCompositeOperation = 'source-over'; slx.clearRect(0, 0, W, H); slx.drawImage(mask, 0, 0, W, H);
  slx.globalCompositeOperation = 'source-in'; slx.fillStyle = colour; slx.fillRect(0, 0, W, H);
  slx.globalCompositeOperation = 'source-over'; return sil;
}
function glowDot(c, X, Y, r, colour, core = '#fff') {
  const g = c.createRadialGradient(X, Y, 0, X, Y, r);
  g.addColorStop(0, core); g.addColorStop(.25, colour); g.addColorStop(1, 'transparent');
  c.fillStyle = g; c.fillRect(X - r, Y - r, r * 2, r * 2);
}
function bolt(c, a, b, colour, seed) {
  c.save(); c.strokeStyle = '#fff'; c.shadowColor = colour; c.shadowBlur = W / 50; c.lineWidth = W / 450; c.lineJoin = 'bevel';
  c.beginPath(); c.moveTo(a.x, a.y);
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  for (let i = 1; i < 9; i++) { const k = i / 9, j = (rnd(seed + i) - .5) * L * .25; c.lineTo(a.x + (b.x - a.x) * k + j, a.y + (b.y - a.y) * k - j * .6); }
  c.lineTo(b.x, b.y); c.stroke(); c.stroke(); c.restore();
}
function handSpot(i, fallbackX) {
  const h = S.hands[i];
  if (!h) return { x: W * fallbackX, y: H * .68, r: W * .08 };
  const X = (h[0].x + h[9].x) / 2 * W, Y = (h[0].y + h[9].y) / 2 * H;
  return { x: X, y: Y, r: Math.max(W * .06, Math.hypot((h[9].x - h[0].x) * W, (h[9].y - h[0].y) * H) * 1.3) * S.cal.size };
}
// sample the person into particles once, when an exit starts
function sample(step) {
  const d = ctx2d(snap).getImageData(0, 0, W, H).data, list = [];
  for (let y = 0; y < H; y += step) for (let X = 0; X < W; X += step) {
    const i = (y * W + X + (step >> 1) * (W + 1)) * 4;
    if (d[i + 3] > 128) list.push({ x: X, y, c: `rgb(${d[i]},${d[i+1]},${d[i+2]})`, r: rnd(list.length), r2: rnd(list.length + 7777) });
  }
  return list;
}
function crumble(p, step, delayOf, move) {
  if (!parts) parts = sample(step);
  wx.clearRect(0, 0, W, H); wx.drawImage(person, 0, 0);
  const moving = [];
  for (const q of parts) {
    const t = p * 1.6 - delayOf(q);
    if (t <= 0) continue;
    wx.clearRect(q.x - 1, q.y - 1, step + 2, step + 2); moving.push([q, t]);
  }
  if (p > .98) wx.clearRect(0, 0, W, H);
  x.drawImage(work, 0, 0);
  for (const [q, t] of moving) move(q, t, step);
  x.globalAlpha = 1;
}
function flock(p, drawOne, n) {
  const c = centre(), a = clamp(1 - p * 3);
  if (a > 0) { x.globalAlpha = a; x.drawImage(person, 0, 0); x.globalAlpha = 1; }
  for (let i = 0; i < n; i++) {
    const t = p * 1.7 - rnd(i) * .5; if (t <= 0 || p >= 1) continue;
    const sx = (box.x + rnd(i + 1) * box.w) * W, sy = (box.y + rnd(i + 2) * box.h) * H;
    const X = sx + (sx - c.x) * t * 2.2 + Math.sin(t * 9 + i) * W * .03, Y = sy - t * t * H * (.5 + rnd(i + 3));
    drawOne(X, Y, W * (.012 + rnd(i + 4) * .02) * (1 + t), Math.sin(S.t * 14 + i * 2), i);
  }
}
const wings = (X, Y, s, f, fill, round) => {
  x.save(); x.translate(X, Y); x.fillStyle = fill;
  for (const side of [-1, 1]) {
    x.beginPath(); x.moveTo(0, 0);
    if (round) { x.ellipse(side * s * .7 * (.4 + .6 * Math.abs(f)), -s * .25, s * .7 * (.3 + .7 * Math.abs(f)), s * .6, side * .5, 0, TAU); x.ellipse(side * s * .5 * (.4 + .6 * Math.abs(f)), s * .45, s * .45 * (.3 + .7 * Math.abs(f)), s * .4, -side * .5, 0, TAU); }
    else { x.quadraticCurveTo(side * s, -s * (.8 + f * .7), side * s * 2, -s * f); x.quadraticCurveTo(side * s, s * (.2 - f * .4), 0, s * .5); }
    x.fill();
  }
  x.beginPath(); x.ellipse(0, s * .15, s * .18, s * .55, 0, 0, TAU); x.fillStyle = round ? '#20110a' : fill; x.fill(); x.restore();
};
function smoke(cx, cy, k) {
  if (k <= 0 || k >= 1) return;
  for (let i = 0; i < 40; i++) {
    const a = rnd(i) * TAU, d = (.3 + rnd(i + 9)) * W * .16 * ease(k), r = W * .07 * (.5 + rnd(i + 3)) * (.6 + k);
    x.globalAlpha = (1 - k) * .9; glowDot(x, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 1.3, r, 'rgba(215,215,220,.8)', '#f4f4f6');
  }
  x.globalAlpha = 1;
}
let noise;
function noiseAt(i, w) {
  const X = (i % w) / 14, Y = ((i / w) | 0) / 14, n = (a, b) => {
    const xi = Math.floor(a), yi = Math.floor(b), u = ease(a - xi), v = ease(b - yi), r = (p, q) => rnd(p * 57 + q * 131);
    return (r(xi, yi) * (1 - u) + r(xi + 1, yi) * u) * (1 - v) + (r(xi, yi + 1) * (1 - u) + r(xi + 1, yi + 1) * u) * v;
  };
  return n(X, Y) * .7 + n(X * 3, Y * 3) * .3;
}

// ---------- exit effects: p goes 0 (here) -> 1 (gone) ----------
const EXIT = {
  disperse: (p) => crumble(p, Math.max(3, W / 320 | 0), (q) => (q.x / W - box.x) / box.w * .6 + q.r * .35, (q, t, s) => {
    x.globalAlpha = clamp(1 - t * 1.2); x.fillStyle = t > .12 + q.r2 * .2 ? (q.r > .5 ? '#6b4a37' : '#2e211b') : q.c;
    x.fillRect(q.x + t * t * W * (.2 + q.r * .35), q.y - t * H * (q.r2 * .45 - .05) + Math.sin(t * 8 + q.r * 9) * 8, s * (1 - t * .5), s * (1 - t * .5));
  }),
  sand: (p) => crumble(p, Math.max(3, W / 180 | 0), (q) => (q.y / H - box.y) / box.h * .7 + q.r * .2, (q, t, s) => {
    const floor = H - q.r2 * H * .09 * (1 - Math.abs(q.x - centre().x) / W * 2);
    const Y = Math.min(floor, q.y + t * t * H * 1.4);
    x.globalAlpha = clamp(1 - (p - .85) * 6); x.fillStyle = t > .15 ? (q.r > .5 ? '#d9b06a' : '#b98a48') : q.c;
    x.fillRect(q.x + (q.r - .5) * Math.min(t, .6) * W * .08, Y, s, s);
  }),
  ink: (p) => crumble(p, Math.max(5, W / 110 | 0), (q) => q.r * .55 + q.r2 * .25, (q, t, s) => {
    const Y = q.y + t * t * H * (.6 + q.r2);
    x.globalAlpha = clamp(1.5 - t * 1.4); x.fillStyle = q.r > .9 ? '#1b1f5c' : '#06060c';
    x.beginPath(); x.ellipse(q.x, Y, s * (.5 + clamp(.4 - t) * 2), s * (.8 + t * 1.6), 0, 0, TAU); x.fill();
  }),
  shatter: (p) => {
    const nx = 14, ny = 10, cw = W / nx, ch = H / ny, c = centre();
    if (p < .08) { x.drawImage(person, 0, 0); x.fillStyle = `rgba(255,255,255,${p * 6})`; }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let h = 0; h < 2; h++) {
      const id = (j * nx + i) * 2 + h, pts = h ? [[i+1,j],[i+1,j+1],[i,j+1]] : [[i,j],[i+1,j],[i,j+1]];
      const gx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3 * cw, gy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3 * ch;
      const t = clamp((p - .08) * 1.15);
      x.save(); x.globalAlpha = clamp(1 - t * t);
      x.translate(gx + (gx - c.x) * t * 1.6, gy + (gy - c.y) * t + t * t * H * (.5 + rnd(id))); x.rotate((rnd(id + 3) - .5) * t * 8);
      x.beginPath(); pts.forEach(([a, b], k) => x[k ? 'lineTo' : 'moveTo'](a * cw - gx, b * ch - gy)); x.closePath(); x.clip();
      x.drawImage(snap, -gx, -gy); x.restore();
    }
  },
  burn: (p) => {
    const w = mask.width, h = mask.height;
    if (noise?.length !== w * h) noise = Float32Array.from({ length: w * h }, (_, i) => noiseAt(i, w));
    const keep = mx.createImageData(w, h), edge = mx.createImageData(w, h), t = p * 1.1;
    for (let i = 0; i < noise.length; i++) {
      const d = noise[i] - t;
      if (d > 0) keep.data[i * 4 + 3] = 255;
      if (d > -.02 && d < .07 && maskData?.[i] > .5) edge.data.set([255, d < .025 ? 230 : 90, 20, 255], i * 4);
    }
    const n = canvas(w, h), nc = ctx2d(n); nc.putImageData(keep, 0, 0);
    wx.clearRect(0, 0, W, H); wx.drawImage(person, 0, 0); wx.globalCompositeOperation = 'destination-in'; wx.drawImage(n, 0, 0, W, H); wx.globalCompositeOperation = 'source-over';
    x.drawImage(work, 0, 0);
    nc.putImageData(edge, 0, 0);
    x.save(); x.shadowColor = '#f60'; x.shadowBlur = W / 40; x.drawImage(n, 0, 0, W, H); x.restore();
    if (p < 1) for (let i = 0; i < 120; i++) {
      const k = (S.t * (.3 + rnd(i) * .5) + rnd(i + 5)) % 1;
      x.globalAlpha = Math.sin(p * Math.PI) * (1 - k);
      glowDot(x, (box.x + rnd(i + 1) * box.w) * W + Math.sin(k * 8 + i) * 12, (box.y + rnd(i + 2) * box.h) * H - k * H * .4, W / 130, '#f70', '#ffd');
    }
    x.globalAlpha = 1;
  },
  birds: (p) => flock(p, (X, Y, s, f) => wings(X, Y, s, f, '#07070a'), 110),
  butterflies: (p) => flock(p, (X, Y, s, f, i) => wings(X, Y, s * 1.1, f, `hsl(${[28, 48, 200, 285][i % 4]} 95% ${55 + i % 3 * 8}%)`, true), 80),
  portal: (p) => {
    const c = centre(), open = ease(clamp(p * 3)) * ease(clamp((1 - p) * 4)), R = H * .42 * open;
    x.save(); x.translate(c.x, c.y);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, R || 1); g.addColorStop(0, '#000'); g.addColorStop(.75, '#1a0b3d'); g.addColorStop(1, 'rgba(120,60,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill();
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = `hsl(${250 + rnd(i) * 80} 100% 65%)`; x.lineWidth = 1 + rnd(i + 1) * 3;
      const a = S.t * (2 + rnd(i + 2) * 3) + i, r = R * (.6 + rnd(i + 3) * .45);
      x.beginPath(); x.arc(0, 0, r, a, a + .5 + rnd(i + 4)); x.stroke();
    }
    x.restore();
    const k = ease(clamp((p - .2) / .65));
    if (k < 1) { x.save(); x.translate(c.x, c.y); x.rotate(k * k * 9); x.scale(1 - k, 1 - k); x.drawImage(person, -c.x, -c.y); x.restore(); }
  },
  dash: (p) => {
    const c = centre(), k = ease(clamp((p - .15) / .6));
    if (p < 1) {
      for (let i = 7; i >= 0; i--) {
        const q = clamp(k - i * .05);
        x.globalAlpha = i ? (1 - p) * .35 : 1 - k * k;
        x.drawImage(i ? tinted('#7fd4ff') : person, q * W * 1.2, 0);
      }
      x.globalAlpha = Math.sin(clamp(p) * Math.PI);
      for (let i = 0; i < 6; i++) { const s = i + Math.floor(S.t * 18) * 9; bolt(x, { x: c.x - W * .1, y: (box.y + rnd(s) * box.h) * H }, { x: c.x + k * W * .8, y: (box.y + rnd(s + 1) * box.h) * H }, '#4af', s); }
      x.globalAlpha = 1;
    }
  },
  log: (p) => {
    const c = centre();
    if (p < .3) x.drawImage(person, 0, 0);
    else {
      const w = W * .17, h = H * .58, top = H * .42, l = c.x - w / 2;
      const g = x.createLinearGradient(l, 0, l + w, 0); g.addColorStop(0, '#2b160a'); g.addColorStop(.35, '#8a5530'); g.addColorStop(1, '#2b160a');
      x.fillStyle = g; x.fillRect(l, top, w, h); x.beginPath(); x.ellipse(l + w, top + h * .45, w * .16, w * .12, 0, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(30,14,5,.55)'; x.lineWidth = 3;
      for (let i = 1; i < 12; i++) { const X = l + w * i / 12; x.beginPath(); x.moveTo(X, top + rnd(i) * h * .2); x.bezierCurveTo(X + 8, top + h * .4, X - 8, top + h * .7, X + rnd(i + 1) * 6, H); x.stroke(); }
      for (let i = 6; i > 0; i--) { x.fillStyle = i % 2 ? '#e0a465' : '#9c6232'; x.beginPath(); x.ellipse(c.x, top, w / 2 * i / 6, w * .17 * i / 6, 0, 0, TAU); x.fill(); }
    }
    smoke(c.x, c.y, clamp((p - .08) / .8));
  },
};

// ---------- power effects: you stay, k is fade-in 0..1 ----------
function behind(paint) { paint(); x.drawImage(person, 0, 0); }
const POWER = {
  clones: (k) => behind(() => {
    const v = variant('clones');
    const spots = v === 1 ? [[-.3, .88], [.3, .88]] : v === 2 ? [[-.42, .55], [.42, .55], [-.28, .62], [.28, .62], [-.37, .74], [.37, .74], [-.21, .8], [.21, .8]] : [[-.34, .82], [.34, .82], [-.19, .91], [.19, .91]];
    spots.forEach(([dx, s], i) => {
      x.save(); x.translate(dx * W * ease(k), H * (1 - s)); x.scale(s, s); x.translate(W * (1 - s) / 2 / s, 0); x.filter = v === 3 ? `hue-rotate(${70 + i * 80}deg) saturate(2)` : 'brightness(.8)'; x.globalAlpha = clamp(k * 2); x.drawImage(person, 0, 0); x.restore();
      smoke((box.x + box.w / 2 + dx) * W, H * .55, S.since / 1.1);
    });
  }),
  aura: (k) => {
    x.fillStyle = `rgba(0,0,0,${.3 * k})`; x.fillRect(0, 0, W, H);
    behind(() => {
      x.save(); x.globalCompositeOperation = 'lighter'; x.filter = `blur(${W / 90}px)`;
      const s = tinted('#ff9d0a'), c = centre();
      for (let i = 1; i <= 6; i++) {
        const g = 1 + i * .028 + Math.sin(S.t * 13 + i * 2) * .012;
        x.globalAlpha = k * (.75 - i * .09);
        x.drawImage(s, c.x * (1 - g) + Math.sin(S.t * 17 + i) * 5, H * (1 - g * 1.04) + Math.sin(S.t * 9 + i) * 3, W * g, H * g * 1.04);
      }
      x.restore();
    });
    x.save(); x.shadowColor = '#fb0'; x.shadowBlur = W / 30; x.globalAlpha = .35 * k; x.drawImage(person, 0, 0); x.restore();
    for (let i = 0; i < 70; i++) {
      const u = (S.t * (.4 + rnd(i)) + rnd(i + 3)) % 1; x.globalAlpha = k * (1 - u);
      glowDot(x, (box.x - .08 + rnd(i + 1) * (box.w + .16)) * W, H - u * H, W / 160, '#fc3');
    }
    x.globalAlpha = 1;
  },
  orb: (k) => {
    x.drawImage(person, 0, 0);
    const h = handSpot(0, .25), r = h.r * ease(k) * (1 + Math.sin(S.t * 20) * .05), Y = h.y - h.r * .4;
    x.save(); x.globalCompositeOperation = 'lighter';
    const vo = variant('orb'), oc = ['rgba(20,110,255,.85)','rgba(255,30,60,.85)','rgba(20,220,120,.85)','rgba(150,60,255,.85)'][vo];
    glowDot(x, h.x, Y, r * 2.4, oc);
    x.strokeStyle = ['#bfe8ff','#ffc4cc','#c8ffe0','#e2c9ff'][vo]; x.lineWidth = 2;
    for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(h.x, Y, r, r * (.2 + rnd(i) * .7), S.t * (3 + i % 3) + i, 0, TAU * .6); x.stroke(); }
    for (let i = 0; i < 4; i++) { const s = Math.floor(S.t * 15) * 7 + i, a = rnd(s) * TAU; bolt(x, { x: h.x, y: Y }, { x: h.x + Math.cos(a) * r * 2, y: Y + Math.sin(a) * r * 2 }, oc, s); }
    x.restore();
  },
  shields: (k) => {
    x.drawImage(person, 0, 0);
    [[0, .22], [1, .78]].forEach(([i, fb]) => {
      const h = handSpot(i, fb), R = h.r * 1.8 * ease(k);
      const hex = (cx, cy, r, turn = 0) => { x.beginPath(); for (let j = 0; j < 7; j++) x[j ? 'lineTo' : 'moveTo'](cx + Math.cos(j * TAU / 6 + turn) * r, cy + Math.sin(j * TAU / 6 + turn) * r); x.stroke(); };
      x.save(); x.translate(h.x, h.y); x.globalCompositeOperation = 'lighter'; x.strokeStyle = ['#6dffe0','#c59bff','#ffd56b','#ff6b81'][variant('shields')]; x.shadowColor = ['#0fb','#83f','#fa0','#f03'][variant('shields')]; x.shadowBlur = W / 55; x.lineWidth = W / 420;
      hex(0, 0, R, S.t * .5); hex(0, 0, R * .9, -S.t * .7);
      const s = R * .19;
      for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) {
        const cx = s * 1.5 * q, cy = s * Math.sqrt(3) * (r + q / 2), d = Math.hypot(cx, cy);
        if (d > R * .7) continue;
        x.globalAlpha = .2 + .8 * Math.max(0, Math.sin(S.t * 4 - d / R * 7)) ** 3; hex(cx, cy, s * .9);
      }
      x.restore();
    });
  },
  lightning: (k) => {
    x.fillStyle = `rgba(5,10,35,${.35 * k})`; x.fillRect(0, 0, W, H);
    x.drawImage(person, 0, 0);
    if (S.since < .7) { x.save(); x.globalAlpha = 1 - ease(S.since / .7); x.shadowColor = '#fff'; x.shadowBlur = W / 20; x.drawImage(tinted('#fff'), 0, 0); x.restore(); }
    const tick = Math.floor(S.t * 12), c = centre();
    for (let i = 0; i < 4; i++) {
      const s = tick * 13 + i * 31; if (rnd(s) > .6 * k + .1) continue;
      const edge = () => ({ x: c.x + (rnd(s + i + 1) - .5) * box.w * W * 1.3, y: (box.y + rnd(s + 2) * box.h) * H });
      bolt(x, i < 2 ? { x: rnd(s + 3) * W, y: 0 } : edge(), edge(), ['#6cf','#f34','#fc3','#b6f'][variant('lightning')], s);
    }
  },
  armour: (k) => {
    x.drawImage(person, 0, 0);
    const f = S.face || { x: (box.x + box.w * .33) * W, y: box.y * H, w: box.w * W * .34, h: box.h * H * .34 };
    const u = f.w, cx = f.x + f.w / 2, ny = f.y + f.h * 1.38, drop = (1 - ease(k)) * H;
    const plateShape = (pts, c1, c2, side = 1) => {
      const g = x.createLinearGradient(cx - u * side, ny, cx + u * side, ny + u * 2); g.addColorStop(0, c1); g.addColorStop(1, c2);
      x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](cx + a * u * side, ny + b * u + drop)); x.closePath();
      x.fillStyle = g; x.fill(); x.strokeStyle = '#d7b46a'; x.lineWidth = u / 40; x.stroke();
    };
    plateShape([[-.55,.1],[-.2,.45],[.2,.45],[.55,.1],[1.25,.4],[1.05,1.6],[.6,3.5],[-.6,3.5],[-1.05,1.6],[-1.25,.4]], '#6d7b92', '#141a26');
    for (const s of [-1, 1]) {
      plateShape([[.6,.1],[1.5,.2],[2,.75],[1.9,1.4],[1.2,.9]], '#a62a35', '#2a060b', s);
      plateShape([[.25,.65],[1,.5],[.9,1.25],[.3,1.5]], '#8d9bb3', '#283045', s);
    }
    glowDot(x, cx, ny + u * 1.15 + drop, u * .45, 'rgba(70,200,255,.9)');
  },
  timestop: (k) => {
    if (!frozen) { frozen = canvas(W, H); drawPlate(ctx2d(frozen)); }
    const c = centre(), R = ease(k) * Math.hypot(W, H);
    x.save(); x.beginPath(); x.arc(c.x, c.y, R, 0, TAU); x.clip(); x.filter = 'grayscale(1) contrast(1.2) brightness(.75)'; x.drawImage(frozen, 0, 0); x.restore();
    x.save(); x.translate(W * .82, H * .25); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = W / 300; x.globalAlpha = k;
    const r = H * .17; x.beginPath(); x.arc(0, 0, r, 0, TAU);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; x.moveTo(Math.cos(a) * r * .84, Math.sin(a) * r * .84); x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    x.moveTo(0, -r * .75); x.lineTo(0, 0); x.lineTo(r * .45, r * .2); x.stroke(); x.restore();
    x.drawImage(person, 0, 0);
  },
  neon: (k) => {
    x.fillStyle = `rgba(0,0,12,${.72 * k})`; x.fillRect(0, 0, W, H);
    x.save(); x.shadowColor = `hsl(${[S.t * 70 % 360, 320, 105, 185][variant('neon')]} 100% 60%)`; x.shadowBlur = W / 35;
    for (let i = 0; i < 4; i++) x.drawImage(person, 0, 0);
    x.shadowBlur = W / 100; x.drawImage(person, 0, 0); x.restore();
  },
  eyes: (k) => {
    x.save(); x.fillStyle = `rgba(60,0,0,${.7 * k})`; x.fillRect(0, 0, W, H); x.restore();
    x.save(); x.globalAlpha = .7; x.drawImage(person, 0, 0); x.restore();
    if (!S.face) return;
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = k;
    for (const e of S.face.eyes) {
      glowDot(x, e.x, e.y, S.face.w * .16 * (1 + Math.sin(S.t * 6) * .1), 'rgba(255,0,0,.9)', '#ffb0a0');
      x.fillStyle = 'rgba(255,30,10,.55)'; x.beginPath(); x.ellipse(e.x, e.y, S.face.w * .3, S.face.w * .012, 0, 0, TAU); x.fill();
    }
    x.restore();
  },
  coderain: (k) => {
    // data storm: streams of hex digits climbing past you, over a violet grid
    x.save(); x.fillStyle = `rgba(10,4,28,${.9 * k})`; x.fillRect(0, 0, W, H);
    x.strokeStyle = `rgba(150,110,255,${.22 * k})`; x.lineWidth = 1; x.beginPath();
    for (let i = -10; i <= 10; i++) { x.moveTo(W / 2 + i * W * .02, H * .55); x.lineTo(W / 2 + i * W * .16, H); }
    for (let i = 0; i < 9; i++) { const y = H * .55 + H * .45 * (((i + S.t) % 9) / 9) ** 2; x.moveTo(0, y); x.lineTo(W, y); }
    x.stroke();
    const s = Math.round(W / 62); x.font = `bold ${s}px monospace`;
    for (let i = 0; i < W / s / 1.3; i++) {
      const head = H + s * 10 - ((S.t * (90 + rnd(i) * 220) + rnd(i + 2) * 2000) % (H + s * 20));
      for (let j = 0; j < 9; j++) {
        x.fillStyle = j ? `hsla(${38 + rnd(i) * 14} 100% 60% / ${(1 - j / 9) * k})` : `rgba(255,248,225,${k})`;
        x.fillText('0123456789ABCDEF'[Math.floor(rnd(i * 91 + j + Math.floor(S.t * 6)) * 16)], i * s * 1.3, head + j * s);
      }
    }
    x.restore();
    x.save(); x.shadowColor = '#a78bff'; x.shadowBlur = W / 45; x.globalAlpha = 1; x.drawImage(person, 0, 0); x.restore();
  },
  hole: (k) => {
    x.save(); x.globalAlpha = k;
    x.fillStyle = '#01020a'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${180 + rnd(i) * 75 | 0},210,255,${.4 + .6 * Math.abs(Math.sin(S.t + i))})`; const s = rnd(i + 2) * 2.5; x.fillRect((rnd(i + 3) * W + S.t * rnd(i) * 6) % W, rnd(i + 4) * H, s, s); }
    const cx = W / 2, cy = H * .4, r = H * .25;
    x.globalCompositeOperation = 'lighter'; glowDot(x, cx, cy, r * 3, 'rgba(60,90,180,.35)', 'rgba(255,230,200,.5)');
    for (let i = 0; i < 70; i++) {
      x.strokeStyle = `rgba(255,${190 + rnd(i) * 60 | 0},${140 + rnd(i + 1) * 110 | 0},${.12 + rnd(i + 2) * .2})`; x.lineWidth = 1 + rnd(i + 3) * 3;
      const a = S.t * (.3 + rnd(i + 4)) + i;
      x.beginPath(); x.ellipse(cx, cy, r * (1.4 + rnd(i + 5) * 2.4), r * (.03 + rnd(i + 6) * .2), 0, a, a + 4); x.stroke();
      x.beginPath(); x.arc(cx, cy, r * (1.02 + rnd(i + 7) * .2), a, a + 2.5); x.stroke();
    }
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.restore(); x.drawImage(person, 0, 0);
  },
  temple: (k) => {
    x.save(); x.globalAlpha = k;
    const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0b0003'); sky.addColorStop(.6, '#8c0b16'); sky.addColorStop(.72, '#e0432c'); sky.addColorStop(1, '#130003');
    x.fillStyle = sky; x.fillRect(0, 0, W, H);
    glowDot(x, W * .18, H * .2, H * .28, '#e8323a', '#ff9a8a');
    x.fillStyle = '#0d0103';
    const roof = (cx, y, w, h) => { x.beginPath(); x.moveTo(cx - w, y - h * .35); x.quadraticCurveTo(cx - w * .5, y, cx, y - h); x.quadraticCurveTo(cx + w * .5, y, cx + w, y - h * .35); x.quadraticCurveTo(cx + w * .6, y + h * .2, cx, y); x.quadraticCurveTo(cx - w * .6, y + h * .2, cx - w, y - h * .35); x.fill(); };
    for (let i = 0; i < 4; i++) { const w = W * (.3 - i * .055), y = H * (.62 - i * .12); roof(W / 2, y, w, H * .1); x.fillRect(W / 2 - w * .45, y, w * .07, H * .12); x.fillRect(W / 2 + w * .38, y, w * .07, H * .12); }
    for (const gx of [.13, .87]) { x.fillRect(W * (gx - .075), H * .4, W * .018, H * .34); x.fillRect(W * (gx + .057), H * .4, W * .018, H * .34); roof(W * gx, H * .4, W * .12, H * .06); x.fillRect(W * (gx - .09), H * .45, W * .18, H * .025); }
    x.fillStyle = 'rgba(25,0,4,.82)'; x.fillRect(0, H * .72, W, H * .28);
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(255,${40 + rnd(i) * 80 | 0},50,.35)`; const w = rnd(i + 1) * W * .1; x.fillRect((rnd(i + 2) * W + Math.sin(S.t * 1.5 + i) * 15) - w / 2, H * (.73 + rnd(i + 3) * .26), w, 2); }
    x.restore(); x.drawImage(person, 0, 0);
    if (S.since < .45) { x.save(); x.strokeStyle = '#fff'; x.shadowColor = '#f23'; x.shadowBlur = W / 30; x.lineWidth = (1 - S.since / .45) * W / 60; x.beginPath(); x.moveTo(0, H * .05); x.lineTo(W, H * .9); x.stroke(); x.restore(); }
  },
};

// Dragon: an original serpent that circles you, passing behind and in front.
function dragon(k) {
  const dv = variant('dragon');
  const c = centre(), N = 46, seg = [];
  const at = (a) => ({ x: c.x + Math.cos(a) * W * .27, y: c.y + Math.sin(a * .53) * H * .2 + Math.sin(a * 3.2) * H * .035, z: Math.sin(a) });
  const head = S.t * 1.7;
  for (let i = 0; i < N; i++) { const a = head - i * .085, q = at(a), n = at(a + .05); seg.push({ ...q, i, ang: Math.atan2(n.y - q.y, n.x - q.x), r: H * .052 * (i < 4 ? .9 : 1 - (i / N) ** 1.6 * .9) * (1 + q.z * .28) * ease(k) }); }
  const body = (s) => {
    x.save(); x.translate(s.x, s.y); x.rotate(s.ang);
    if (Math.cos(s.ang) < 0) x.scale(1, -1);
    x.globalCompositeOperation = 'lighter'; glowDot(x, 0, 0, s.r * 2, 'rgba(0,190,255,.13)', 'rgba(0,190,255,.2)'); x.globalCompositeOperation = 'source-over';
    const shade = 1 + s.z * .25;
    x.fillStyle = '#ffb02e'; x.beginPath(); x.moveTo(-s.r * .7, -s.r * .7); x.lineTo(-s.r * .9, -s.r * 1.75); x.lineTo(s.r * .5, -s.r * .8); x.fill();
    const g = x.createLinearGradient(0, -s.r, 0, s.r); g.addColorStop(0, `hsl(196 90% ${22 * shade}%)`); g.addColorStop(.55, `hsl(178 85% ${40 * shade}%)`); g.addColorStop(1, `hsl(46 95% ${62 * shade}%)`);
    x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, s.r * 1.25, s.r, 0, 0, TAU); x.fill();
    x.strokeStyle = 'rgba(190,255,245,.55)'; x.lineWidth = s.r * .09;
    for (const [dx, dy] of [[-.3, -.35], [.35, -.3], [0, .08]]) { x.beginPath(); x.arc(dx * s.r, dy * s.r, s.r * .34, -1.2, 1.2); x.stroke(); }
    if (s.i % 9 === 5) { x.strokeStyle = '#1d8f96'; x.lineWidth = s.r * .28; x.beginPath(); x.moveTo(0, s.r * .6); x.quadraticCurveTo(-s.r * .2, s.r * 1.5, s.r * .6, s.r * 1.6); x.stroke(); }
    if (s.i === N - 1) { x.fillStyle = '#ffb02e'; x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(-s.r * 7, -s.r * 7, -s.r * 13, -s.r * 2); x.quadraticCurveTo(-s.r * 7, 0, -s.r * 11, s.r * 6); x.quadraticCurveTo(-s.r * 4, s.r * 4, 0, 0); x.fill(); }
    x.restore();
  };
  const face = (s) => {
    const r = s.r * 1.35, open = .25 + Math.sin(S.t * 5) * .13;
    x.save(); x.translate(s.x, s.y); x.rotate(s.ang); if (Math.cos(s.ang) < 0) x.scale(1, -1);
    x.lineCap = 'round';
    for (let i = 0; i < 6; i++) { x.fillStyle = i % 2 ? '#ff7a1a' : '#ffc53d'; x.beginPath(); x.moveTo(0, -r * .5 + i * r * .25); x.quadraticCurveTo(-r * 1.6, -r * 1 + i * r * .45 + Math.sin(S.t * 9 + i) * r * .2, -r * 2.4, -r * 1.2 + i * r * .55 + Math.sin(S.t * 7 + i) * r * .3); x.quadraticCurveTo(-r, -r * .2 + i * r * .2, 0, -r * .2 + i * r * .2); x.fill(); }
    x.strokeStyle = '#f4e3b0'; x.lineWidth = r * .26;
    for (const o of [0, .55]) { x.beginPath(); x.moveTo(r * (.1 - o), -r * .75); x.quadraticCurveTo(-r * (.6 + o), -r * 2, -r * (1.9 + o), -r * 1.9); x.moveTo(-r * (.65 + o), -r * 1.55); x.lineTo(-r * (.7 + o), -r * 2.35); x.stroke(); }
    const skin = x.createLinearGradient(0, -r, 0, r); skin.addColorStop(0, '#0d5a70'); skin.addColorStop(.6, '#1fb8a6'); skin.addColorStop(1, '#ffd45a'); x.fillStyle = skin;
    x.save(); x.rotate(open); x.beginPath(); x.moveTo(-r * .4, r * .1); x.quadraticCurveTo(r * .9, r * .35, r * 1.9, r * .3); x.quadraticCurveTo(r * 1.2, r * .95, -r * .4, r * .75); x.fill();
    x.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(r * (.7 + i * .28), r * .33); x.lineTo(r * (.8 + i * .28), r * .08); x.lineTo(r * (.92 + i * .28), r * .33); x.fill(); }
    x.restore(); x.fillStyle = skin;
    x.beginPath(); x.moveTo(-r * .7, -r * .7); x.quadraticCurveTo(r * .1, -r * 1.35, r * .7, -r * .65); x.quadraticCurveTo(r * 1.4, -r * .45, r * 2.05, -r * .55); x.quadraticCurveTo(r * 2.45, -r * .2, r * 2.15, r * .08); x.quadraticCurveTo(r, r * .02, -r * .2, r * .25); x.quadraticCurveTo(-r, r * .1, -r * .7, -r * .7); x.fill();
    x.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(r * (.8 + i * .3), r * .02); x.lineTo(r * (.9 + i * .3), r * .32); x.lineTo(r * (1.02 + i * .3), r * .02); x.fill(); }
    x.strokeStyle = '#ffd766'; x.lineWidth = r * .09;
    for (const d of [-1, 1]) { x.beginPath(); x.moveTo(r * 1.9, -r * .1); x.bezierCurveTo(r * 2.8, d * r, r * .6, d * r * 1.9 + Math.sin(S.t * 6 + d) * r * .5, -r * 1.4, d * r * 1.5 + Math.sin(S.t * 4 + d) * r * .8); x.stroke(); }
    x.globalCompositeOperation = 'lighter'; glowDot(x, r * .55, -r * .55, r * .75, 'rgba(255,90,0,.8)', '#fff6c0'); glowDot(x, r * 2.1, r * .15, r * (.4 + open), 'rgba(0,200,255,.5)', 'rgba(200,250,255,.8)');
    x.restore();
    x.fillStyle = '#2a0500'; x.beginPath(); x.arc(s.x + Math.cos(s.ang) * r * .55 + Math.sin(s.ang) * r * .55 * (Math.cos(s.ang) < 0 ? -1 : 1), s.y + Math.sin(s.ang) * r * .55 - Math.cos(s.ang) * r * .55 * (Math.cos(s.ang) < 0 ? -1 : 1), r * .08, 0, TAU); x.fill();
  };
  const tone = ['none', 'hue-rotate(185deg) saturate(1.3)', 'hue-rotate(75deg)', 'grayscale(.85) brightness(.65) contrast(1.3)'][dv];
  const order = [...seg].sort((a, b) => a.z - b.z), draw = (s) => { body(s); if (s.i === 0) face(s); };
  // colouring is slow, so it is done once for a whole half of the dragon
  const half = (parts) => {
    if (tone === 'none') return parts.forEach(draw);
    if (dragonLayer?.width !== W || dragonLayer.height !== H) dragonLayer = canvas(W, H);
    const main = x; x = ctx2d(dragonLayer); x.clearRect(0, 0, W, H); parts.forEach(draw); x = main;
    x.save(); x.filter = tone; x.drawImage(dragonLayer, 0, 0); x.restore();
  };
  x.fillStyle = `rgba(0,6,20,${.35 * k})`; x.fillRect(0, 0, W, H);
  half(order.filter((s) => s.z < 0));
  x.drawImage(person, 0, 0);
  half(order.filter((s) => s.z >= 0));
  x.save(); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) { const u = (S.t * .7 + rnd(i)) % 1, q = seg[(i * 7) % N]; x.globalAlpha = (1 - u) * k; glowDot(x, q.x + (rnd(i + 2) - .5) * W * .08, q.y - u * H * .12, W / 170, '#3df'); }
  x.restore();
}
// Luminous wings, built feather by feather.
let wingLayer = null, dragonLayer = null;
function angelWings(k) {
  const wv = variant('wings');
  // colours per style: three rows of feathers (inner, outer), the bone and the quill line
  const [rows3, boneColour, quill] = [
    [[['#fff8e6', '#e9b45a'], ['#fffdf4', '#f4d79a'], ['#ffffff', '#fff0cc']], '#fff', 'rgba(160,130,80,.55)'],
    [[['#34343f', '#07070b'], ['#40404e', '#101018'], ['#50505f', '#1b1b26']], '#2b2b36', 'rgba(170,160,220,.4)'],
    [[['#ffd24a', '#b81404'], ['#ffe27a', '#ee5a0c'], ['#fff2b0', '#ff9a1f']], '#ffe9a0', 'rgba(150,40,0,.5)'],
    [[['#e9fbff', '#8a5cf0'], ['#f6fdff', '#4fc3ee'], ['#ffffff', '#f7b6ee']], '#f2fdff', 'rgba(80,90,190,.45)']][wv];
  if (wingLayer?.width !== W || wingLayer.height !== H) wingLayer = canvas(W, H);
  const w2 = ctx2d(wingLayer); w2.clearRect(0, 0, W, H);
  const f = S.face || { x: (box.x + box.w * .33) * W, y: box.y * H, w: box.w * W * .34, h: box.h * H * .34 };
  const u = f.w * ease(k), cx = f.x + f.w / 2, sy = f.y + f.h * 1.55, flap = Math.sin(S.t * 2.4);
  const feather = (x, X, Y, ang, len, wid, c1, c2) => {
    x.save(); x.translate(X, Y); x.rotate(ang);
    const g = x.createLinearGradient(0, 0, len, 0); g.addColorStop(0, c1); g.addColorStop(1, c2); x.fillStyle = g;
    x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(len * .25, -wid, len * .8, -wid * .85, len, 0); x.bezierCurveTo(len * .75, wid * .65, len * .25, wid * .7, 0, 0); x.fill();
    x.strokeStyle = quill; x.lineWidth = Math.max(1, wid * .07); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * .5, -wid * .15, len * .93, 0); x.stroke(); x.restore();
  };
  x.fillStyle = `rgba(10,6,20,${.3 * k})`; x.fillRect(0, 0, W, H);
  for (const side of [-1, 1]) {
    w2.save(); w2.translate(cx + side * u * .55, sy); w2.scale(side, 1); w2.rotate(flap * .13 - .04);
    const bone = (t) => { const e = { x: u * 1.5, y: -u * 1.35 }, w = { x: u * 2.9, y: -u * (1.25 + flap * .25) }; return t < .5 ? { x: e.x * t * 2, y: e.y * t * 2 - Math.sin(t * TAU) * u * .15 } : { x: e.x + (w.x - e.x) * (t * 2 - 1), y: e.y + (w.y - e.y) * (t * 2 - 1) }; };
    const rows = [[20, 1.15, 2.5], [17, .72, 1.55], [14, .38, .8]];
    for (const [r, [n, base, tip]] of rows.entries()) for (let i = n; i >= 0; i--) {
      const t = i / n, b = bone(t), ang = 1.75 - t * t * 1.75 + Math.sin(S.t * 2.4 - t * 2) * .09;
      feather(w2, b.x, b.y, ang, u * (base + (tip - base) * t ** 1.5), u * (.13 + base * .06), ...rows3[r]);
    }
    w2.strokeStyle = boneColour; w2.lineWidth = u * .13; w2.lineCap = 'round'; w2.beginPath(); for (let i = 0; i <= 20; i++) { const b = bone(i / 20); w2[i ? 'lineTo' : 'moveTo'](b.x, b.y); } w2.stroke();
    w2.restore();
  }
  x.save(); x.shadowColor = ['#ffd98a','#8a4dff','#ff5a00','#8ff'][wv]; x.shadowBlur = W / 45; x.drawImage(wingLayer, 0, 0); x.restore();
  x.drawImage(person, 0, 0);
  if (wv === 0) { x.save(); x.strokeStyle = '#ffe9a8'; x.shadowColor = '#fc5'; x.shadowBlur = W / 40; x.lineWidth = f.w * .07; x.globalAlpha = k;
  x.beginPath(); x.ellipse(cx, f.y - f.h * .55 + Math.sin(S.t * 2) * 4, f.w * .55, f.w * .13, 0, 0, TAU); x.stroke(); x.stroke(); x.restore(); }
  x.save();
  for (let i = 0; i < 14; i++) { const v = (S.t * (.09 + rnd(i) * .08) + rnd(i + 4)) % 1; x.globalAlpha = k * (1 - v * .5); feather(x, (rnd(i + 1) * W + Math.sin(S.t * 1.5 + i) * 30), v * H, Math.sin(S.t * 2 + i) * .9 + i, W * .028, W * .006, ...rows3[0]); }
  x.restore(); x.globalAlpha = 1;
}
// Afterimage trail: coloured copies of you from moments ago.
let trail = [], tick = 0;
function echo(k) {
  if (S.since === 0 || (trail[0] && trail[0].c.width !== W >> 1)) trail = [];
  if (tick++ % 4 === 0) {
    const c = canvas(W >> 1, H >> 1), g = ctx2d(c);
    g.drawImage(person, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-atop'; g.fillStyle = [`hsla(${(tick * 11) % 360} 100% 55% / .72)`, 'rgba(120,220,255,.72)', `hsla(${(tick * 7) % 50} 100% 52% / .75)`, 'rgba(235,240,255,.55)'][variant('echo')]; g.fillRect(0, 0, c.width, c.height);
    trail.unshift({ c }); if (trail.length > 7) trail.pop();
  }
  x.fillStyle = `rgba(4,0,18,${.6 * k})`; x.fillRect(0, 0, W, H);
  const c = centre();
  x.save(); x.globalCompositeOperation = 'lighter';
  for (let i = trail.length - 1; i >= 0; i--) {
    const s = 1 + i * .025, side = (i % 2 ? 1 : -1) * (i + 1) * W * .024 * ease(k) * (.7 + .3 * Math.sin(S.t * 2.5 + i));
    x.globalAlpha = .75 * k * (1 - i / 9);
    x.drawImage(trail[i].c, c.x * (1 - s) + side, H * (1 - s), W * s, H * s);
  }
  x.restore(); x.drawImage(person, 0, 0);
}

// ---------- shader effects ----------
let small = null, smx, backdrop = null, bdx, backAge = 0, hands2 = [null, null];
function shader(id, k) {
  if (!small) { small = canvas(160, 90); smx = ctx2d(small); }
  if (!backdrop || backdrop.width !== W || backdrop.height !== H) { backdrop = canvas(W, H); bdx = ctx2d(backdrop); backAge = 0; }
  if (backAge++ % 20 === 0) drawPlate(bdx);
  smx.clearRect(0, 0, 160, 90); smx.filter = 'blur(5px)'; smx.drawImage(mask, 0, 0, 160, 90); smx.filter = 'none';
  const list = [0, 1].map((i) => {
    const real = S.hands[i];
    if (!real && (i === 1 && S.hands.length || id === 'laser')) { hands2[i] = null; return [0, 0, .1, 0]; }
    const h = handSpot(i, i ? .8 : .2), prev = hands2[i] || h;
    const s = hands2[i] = { x: prev.x + (h.x - prev.x) * .45, y: prev.y + (h.y - prev.y) * .45, r: prev.r + (h.r - prev.r) * .3 };
    return [s.x / W, s.y / H, s.r / H, 1];
  });
  const e = S.face?.eyes || [{ x: (box.x + box.w * .43) * W, y: (box.y + box.h * .2) * H }, { x: (box.x + box.w * .57) * W, y: (box.y + box.h * .2) * H }];
  const image = window.__poofGL.render(id, W, H, [frame, backdrop, mask, small], {
    uT: S.t % 1000, uK: k, uP: k, uSince: S.since, uAsp: W / H, uBox: [box.x, box.y, box.w, box.h], uH0: list[0], uH1: list[1],
    uVar: variant(id), uEyes: [e[0].x / W, e[0].y / H, e[1].x / W, e[1].y / H],
  });
  if (image) x.drawImage(image, 0, 0, W, H); else x.drawImage(frame, 0, 0);
}
Object.assign(POWER, { dragon, wings: angelWings, echo });
for (const id of ['galaxy', 'cloak', 'hologram', 'frost', 'fire', 'laser', 'aura', 'hole']) POWER[id] = (k) => shader(id, k);
for (const id of ['melt', 'vortex', 'teleport']) EXIT[id] = (p) => shader(id, p);

// ---------- everyday tools: these stack with each other and with effects ----------
const roomTools = () => S.tools.blur || S.tools.backdrop || S.tools.spotlight;
// apply the chosen background treatment to whatever "the room" is
let roomTmp = null;
function treatRoom(c) {
  if (!roomTools()) return;
  if (S.tools.backdrop) {
    const im = S.backdrop;
    if (im) { const k = Math.max(W / im.width, H / im.height); c.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); }
    else {
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#24314f'); g.addColorStop(.55, '#46507a'); g.addColorStop(1, '#1b1f33'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      glowDot(c, W * .2, H * .2, H * .7, 'rgba(120,160,255,.18)', 'rgba(190,210,255,.3)');
    }
  }
  if (!roomTmp || roomTmp.width !== W || roomTmp.height !== H) roomTmp = canvas(W, H);
  const r = ctx2d(roomTmp);
  if (S.tools.blur && !S.tools.backdrop) { r.drawImage(c.canvas, 0, 0); c.save(); c.filter = `blur(${W / 90}px)`; c.drawImage(roomTmp, -W * .03, -H * .03, W * 1.06, H * 1.06); c.restore(); }
  if (S.tools.spotlight) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(0, 0, W, H); }
}
function cutPerson() {
  px.globalCompositeOperation = 'source-over'; px.clearRect(0, 0, W, H); px.drawImage(frame, 0, 0);
  px.globalCompositeOperation = 'destination-in'; px.filter = `blur(${W / 640}px)`; px.drawImage(mask, 0, 0, W, H); px.filter = 'none';
  px.globalCompositeOperation = 'source-over';
}
let luma = 1, meter = null, age = 0;
function prepare() {
  if (S.tools.light) {
    meter ||= canvas(32, 18); const m = ctx2d(meter, { willReadFrequently: true });
    if (age++ % 15 === 0) {
      m.drawImage(frame, 0, 0, 32, 18); const d = m.getImageData(0, 0, 32, 18).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s += d[i] * .3 + d[i+1] * .59 + d[i+2] * .11;
      luma = clamp(125 / (s / 576 || 1), 1, 1.9);
    }
    const t = ctx2d(tmp); t.clearRect(0, 0, W, H); t.drawImage(frame, 0, 0);
    fx.save(); fx.filter = `brightness(${luma}) contrast(1.04) saturate(1.08)`; fx.drawImage(tmp, 0, 0); fx.restore();
  }
  if (S.tools.privacy) {
    // fail safe: if the face is not located right now, hide all of you
    const f = S.face && performance.now() - S.face.at < 500 ? S.face : null;
    const [bx, by, bw, bh] = f ? [f.x - f.w * .3, f.y - f.h * .5, f.w * 1.6, f.h * 1.85] : hasMask ? [(box.x - .05) * W, (box.y - .05) * H, (box.w + .1) * W, (box.h + .1) * H] : [0, 0, W, H];
    const t = canvas(14, 14); ctx2d(t).drawImage(frame, bx, by, bw, bh, 0, 0, 14, 14);
    fx.save(); fx.imageSmoothingEnabled = false; fx.beginPath();
    if (f) fx.ellipse(bx + bw / 2, by + bh / 2, bw / 2, bh / 2, 0, 0, TAU); else fx.rect(bx, by, bw, bh);
    fx.clip(); fx.drawImage(t, bx, by, bw, bh); fx.restore();
  }
  if (hasMask && roomTools()) {
    cutPerson(); treatRoom(fx);
    if (S.tools.spotlight) { const c = centre(); glowDot(fx, c.x, H * .15, H * .8, 'rgba(255,240,200,.14)', 'rgba(255,245,215,.25)'); }
    fx.drawImage(person, 0, 0);
  }
  if (S.tools.soft && hasMask) {
    cutPerson(); fx.save(); fx.globalAlpha = .38; fx.filter = `blur(${W / 260}px) brightness(1.05)`; fx.drawImage(person, 0, 0); fx.restore();
  }
}
let view = { x: 0, y: 0, k: 1 }, away = 0;
function finish() {
  const f = S.tools.framing && S.face && performance.now() - S.face.at < 1500 ? S.face : null;
  const k = f ? clamp(H * .3 / f.h, 1, 1.9) : 1;
  const tx0 = f ? clamp(f.x + f.w / 2 - W / k / 2, 0, W - W / k) : 0, ty0 = f ? clamp(f.y + f.h * .85 - H / k / 2, 0, H - H / k) : 0;
  view.k += (k - view.k) * .06; view.x += (tx0 - view.x) * .06; view.y += (ty0 - view.y) * .06;
  if (view.k > 1.005) {
    const t = ctx2d(tmp); t.clearRect(0, 0, W, H); t.drawImage(out, 0, 0);
    x.drawImage(tmp, Math.min(view.x, W - W / view.k), Math.min(view.y, H - H / view.k), W / view.k, H / view.k, 0, 0, W, H);
  }
  if (window.__poofMemes.visible()) {
    const a = anchor(), k = view.k > 1.005 ? view.k : 1, ox = k > 1 ? view.x : 0, oy = k > 1 ? view.y : 0;
    window.__poofMemes.draw(x, W, H, { x: (a.x - ox) * k, y: (a.y - oy) * k, w: a.w * k, h: a.h * k });
  }
  if (S.tools.brb) {
    away ||= performance.now(); const s = Math.floor((performance.now() - away) / 1000);
    x.save(); x.filter = `blur(${W / 30}px) brightness(.45)`; const t = ctx2d(tmp); t.drawImage(out, 0, 0); x.drawImage(tmp, 0, 0); x.restore();
    x.save(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `600 ${H * .11}px system-ui,sans-serif`; x.fillText('Be right back', W / 2, H * .48);
    x.font = `${H * .06}px system-ui,sans-serif`; x.fillText(`away ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, W / 2, H * .6); x.restore();
  } else away = 0;
  if (S.tools.tag && S.tag) {
    x.save(); x.font = `600 ${H * .05}px system-ui,sans-serif`;
    const w = x.measureText(S.tag).width + H * .08, l = W * .03, t = H * .85;
    x.fillStyle = 'rgba(14,14,28,.62)'; x.beginPath(); x.roundRect(l, t, w, H * .09, H * .025); x.fill();
    x.fillStyle = '#8fe3ff'; x.fillRect(l, t + H * .018, H * .008, H * .054);
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(S.tag, l + H * .045, t + H * .047); x.restore();
  }
  return out;
}

// ---------- comedy effects ----------
let warp = null, roomC = null, maskKeep = null;
const scratchC = [];
const defaultFace = () => {
  const w = box.w * W * .34, x0 = (box.x + box.w * .5) * W - w / 2, y0 = (box.y + .06) * H;
  return { x: x0, y: y0, w, h: w, eyes: [{ x: x0 + w * .3, y: y0 + w * .4 }, { x: x0 + w * .7, y: y0 + w * .4 }], mouth: { x: x0 + w / 2, y: y0 + w * .8 } };
};
// face used for anything worn on the head: tracked, else where you sat during calibration; follows head warps and your fit sliders
function anchor() {
  let f = S.face && performance.now() - S.face.at < 1500 ? S.face : S.home || S.face || defaultFace();
  const cx = f.x + f.w / 2, cy = f.y + f.h / 2, k = S.cal.size, lift = -S.cal.lift * f.h;
  const map = (p) => {
    let X = cx + (p.x - cx) * k, Y = cy + (p.y - cy) * k + lift;
    if (warp) { X = warp.cx + (X - warp.cx) * warp.s; Y = warp.chin + (Y - warp.chin) * warp.s; }
    return { x: X, y: Y };
  };
  const tl = map(f), s = k * (warp ? warp.s : 1);
  return { x: tl.x, y: tl.y, w: f.w * s, h: f.h * s, eyes: f.eyes.map(map), mouth: map(f.mouth) };
}
const fun = window.__poofFun({
  now: () => ({ x, W, H, S, frame, person, mask, f: anchor() }),
  scratch: (i) => (scratchC[i]?.width === W && scratchC[i].height === H ? scratchC[i] : (scratchC[i] = canvas(W, H))),
  room: (c) => { if (!roomC || roomC.width !== W) roomC = canvas(W, H); drawPlate(ctx2d(roomC)); c.drawImage(roomC, 0, 0); },
  warp: (w) => { warp = w; },
});
for (const [id, draw] of Object.entries(fun.DRAW)) POWER[id] = (k) => draw(k, variant(id));

// ---------- frame ----------
let prevT = 0;
function render(source, sw, sh) {
  if (!out || Math.abs(W / H - sw / sh) > .01 || (sw <= 1280 && W !== sw)) { size(sw, sh); }
  const now = performance.now() / 1000, dt = Math.min(.2, now - prevT || 0); prevT = now; S.t = now;
  fx.drawImage(source, 0, 0, W, H);
  runTimers();

  // vanishing act: switch / reverse
  if (S.shown && S.active !== S.shown) {
    S.p = Math.max(0, S.p - dt / 1.6);
    if (S.p === 0) { S.shown = null; parts = null; }
  }
  if (!S.shown && S.active && hasMask) { backAge = 0; S.shown = S.active; S.since = 0; S.p = 0; parts = null; snap = null; }
  // stacked effects fade in and out on their own
  for (const id of S.combo) if (!S.layers.has(id) && hasMask) { S.layers.set(id, { p: 0, since: 0 }); backAge = 0; if (id === 'timestop') frozen = null; if (id === 'fire' || id === 'laser') hands2 = [null, null]; }
  for (const [id, l] of S.layers) {
    if (S.combo.includes(id)) { l.p = Math.min(1, l.p + dt / .6); l.since += dt; }
    else if ((l.p -= dt / .35) <= 0) S.layers.delete(id);
  }
  try { analyse(); fillRoom(S.shown || S.layers.size ? 4 : 14); } catch (e) { S.error = String(e); }

  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  prepare();
  warp = null;
  if (!hasMask || (!S.shown && !S.layers.size)) { x.drawImage(frame, 0, 0); return finish(); }

  if (S.shown) {
    cutPerson();
    if (S.active === S.shown) { S.since += dt; S.p = Math.min(1, S.p + dt / 2.2); }
    if (!snap) { snap = canvas(W, H); ctx2d(snap, { willReadFrequently: true }).drawImage(person, 0, 0); }
    if (S.p < .02) { backAge = 0; x.drawImage(frame, 0, 0); } else { drawPlate(x); EXIT[S.shown](S.p); }
    return finish();
  }
  // each layer works on the picture made by the ones below it
  const stack = ORDER.filter((id) => S.layers.has(id)), { p, since } = S;
  // the head effects reshape the mask for this frame only
  const reshaped = S.layers.has('bighead') || S.layers.has('pinhead');
  if (reshaped) { maskKeep ||= canvas(1, 1); maskKeep.width = mask.width; maskKeep.height = mask.height; ctx2d(maskKeep).drawImage(mask, 0, 0); }
  stack.forEach((id, n) => {
    if (n) { fx.drawImage(out, 0, 0); x.clearRect(0, 0, W, H); }
    cutPerson();
    const l = S.layers.get(id); S.p = l.p; S.since = l.since;
    x.save(); x.drawImage(frame, 0, 0); POWER[id](l.p); x.restore();
  });
  S.p = p; S.since = since;
  if (reshaped) { mx.clearRect(0, 0, mask.width, mask.height); mx.drawImage(maskKeep, 0, 0); }
  return finish();
}

// ---------- camera pipeline ----------
function process(track, getAssets) {
  camera = track; S.locked = false;
  load(getAssets);
  out = null;
  let stopped = false;
  if (window.MediaStreamTrackProcessor && window.MediaStreamTrackGenerator) {
    // frame-driven, so it keeps running when the tab is in the background
    const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const gen = new MediaStreamTrackGenerator({ kind: 'video' });
    const writer = gen.writable.getWriter();
    (async () => {
      while (!stopped) {
        const { value, done } = await reader.read(); if (done) break;
        const ts = value.timestamp;
        try { render(value, value.displayWidth, value.displayHeight); } catch (e) { console.warn('[Poofcam]', e); } finally { value.close(); }
        if (!out) continue;
        const f = new VideoFrame(out, { timestamp: ts });
        try { await writer.write(f); } catch { f.close(); break; }
      }
      track.stop();
    })();
    let live = 0;
    const dress = (t) => {
      live++;
      const stop = t.stop.bind(t), clone = t.clone.bind(t); let dead = false;
      t.stop = () => { stop(); if (!dead) { dead = true; if (--live === 0) { stopped = true; track.stop(); reader.cancel().catch(() => {}); } } };
      t.clone = () => dress(clone());
      t.getSettings = () => track.getSettings();
      t.getCapabilities = () => track.getCapabilities?.() ?? {};
      t.applyConstraints = (c) => track.applyConstraints(c);
      Object.defineProperty(t, 'label', { get: () => track.label });
      return t;
    };
    return dress(gen);
  }
  const v = document.createElement('video'); v.muted = true; v.srcObject = new MediaStream([track]); v.play();
  const timer = setInterval(() => { if (v.videoWidth) render(v, v.videoWidth, v.videoHeight); }, 33);
  const { width = 640, height = 360 } = track.getSettings();
  render(document.createElement('canvas'), width, height);
  const t = out.captureStream(30).getVideoTracks()[0], stop = t.stop.bind(t);
  t.stop = () => { clearInterval(timer); track.stop(); stop(); };
  return t;
}

window.Poofcam = { variants: fun.VARIANTS, clearAll, captureFace: () => { S.home = S.face ? { ...S.face } : null; return S.home; }, TOOLS: [['blur','Blur background'], ['backdrop','Backdrop'], ['spotlight','Spotlight'], ['light','Low-light fix'], ['soft','Soft focus'], ['framing','Auto frame'], ['privacy','Hide face'], ['tag','Name tag'], ['brb','Be right back']], EFFECTS, state: S, toggle, process, captureRoom, canLock, lockCamera, exposure: () => gain, output: () => out };
})();
