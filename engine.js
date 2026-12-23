// Poofcam effects engine. One active effect at a time.
(() => {
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (t) => t * t * (3 - 2 * t);
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const ctx2d = (c, o) => c.getContext('2d', o);

const EFFECTS = [
  ['disperse','Disperse','✨','exit'], ['hole','Black hole','🕳️'], ['clones','Clones','👥'], ['birds','Crows','🐦‍⬛','exit'],
  ['temple','Crimson gate','⛩️'], ['lightning','Lightning','⚡'], ['portal','Portal','🌀','exit'], ['aura','Power up','🔥'],
  ['orb','Energy orb','🔵'], ['armour','Armour','🛡️'], ['shields','Spell shields','🔯'], ['butterflies','Butterflies','🦋','exit'],
  ['dash','Lightning dash','💨','exit'], ['log','Log swap','🪵','exit'], ['timestop','Time stop','⏱️'], ['neon','Neon','🌈'],
  ['burn','Burn','♨️','exit'], ['shatter','Shatter','💠','exit'], ['sand','Sand','⏳','exit'], ['ink','Ink','💧','exit'],
  ['eyes','Crimson eyes','👁️'], ['coderain','Code rain','🧬'],
].map(([id, name, icon, kind]) => ({ id, name, icon, exit: kind === 'exit' }));

const S = {
  active: null, shown: null, p: 0, since: 0, gestures: true, t: 0,
  face: null, hands: [], ready: false, error: null, listeners: new Set(),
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
  hasMask = false; plateLocked = false; parts = null; guess = job = null; learned = 0;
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
    try { handDet = await make(V.HandLandmarker, a.hand, { numHands: 2 }); } catch (e) { console.warn('[Poofcam] hand tracking off', e); }
    emit();
  })().catch((e) => { S.error = String(e); console.error('[Poofcam]', e); emit(); });
}

let lastTs = 0, count = 0;
const stamp = () => (lastTs = Math.max(lastTs + 1, Math.round(performance.now())));

function analyse() {
  const busy = S.shown !== null;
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
        img.data[i * 4 + 3] = 255 * ease(clamp((v - .3) / .45));
        if (v > .6) { const cx = i % m.width, cy = (i / m.width) | 0; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
      }
      maskData = cur; mx.putImageData(img, 0, 0); hasMask = true;
      if (x1 > x0) box = { x: x0 / m.width, y: y0 / m.height, w: (x1 - x0) / m.width, h: (y1 - y0) / m.height };
    });
    learnPlate();
  }
  if (faceDet && count % 3 === 1 && (S.shown === 'eyes' || S.shown === 'armour')) {
    const d = faceDet.detectForVideo(frame, stamp()).detections[0];
    if (d) S.face = { eyes: d.keypoints.slice(0, 2).map((k) => ({ x: k.x * W, y: k.y * H })), x: d.boundingBox.originX, y: d.boundingBox.originY, w: d.boundingBox.width, h: d.boundingBox.height };
  }
  const wantHands = S.gestures || S.shown === 'orb' || S.shown === 'shields';
  if (handDet && wantHands && count % 2 === 0) {
    S.hands = handDet.detectForVideo(frame, stamp()).landmarks;
    if (S.gestures) gestures();
  }
}

// Background memory: keep updating the pixels that are not you.
function learnPlate() {
  if (!hasMask || plateLocked) return;
  tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, W, H); tx.drawImage(frame, 0, 0);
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
    if (guess && (S.shown || learned - filledAt < (moved ? 40 : 600))) return;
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
function drawPlate(c) {
  if (plateLocked) return c.drawImage(plate, 0, 0);
  if (!guess && job) fillRoom(8000);  // vanishing before it is ready: finish now
  if (!guess) { c.save(); c.filter = `blur(${W / 25}px)`; c.drawImage(plate, 0, 0); c.restore(); c.drawImage(plate, 0, 0); return; }
  c.drawImage(plate, 0, 0); c.drawImage(guess, 0, 0, W, H);
}
function captureRoom() { plx.drawImage(frame, 0, 0); plateLocked = true; }

// ---------- gestures ----------
let pose = null, poseAt = 0, fired = 0, armed = 0, snappedAt = -1e9;
// A snap: thumb and middle finger pressed together, then the middle finger whips down into the palm.
function snapped(h, now) {
  const d = (a, b) => Math.hypot((h[a].x - h[b].x) * W, (h[a].y - h[b].y) * H), palm = d(0, 9) || 1;
  if (d(4, 12) < palm * .32 && d(12, 0) > palm * 1.15) { armed = now; return false; }
  if (armed && now - armed < 600 && d(4, 12) > palm * .5 && d(12, 0) < palm * 1.15) { armed = 0; return true; }
  return false;
}
function classify(h) {
  const d = (a, b) => Math.hypot(h[a].x - h[b].x, h[a].y - h[b].y);
  const up = [8, 12, 16, 20].map((t) => d(t, 0) > d(t - 2, 0) * 1.15);
  const [i, m, r, p] = up;
  if (!i && !m && !r && !p) return 'orb';
  if (i && m && !r && !p) {
    const crossed = (h[8].x - h[12].x) * (h[5].x - h[9].x) < 0;
    return crossed ? 'hole' : d(8, 12) > d(5, 9) * 1.3 ? 'clones' : null;
  }
  if (i && m && r && p && d(8, 20) > d(5, 17) * 1.4) return 'shields';
  return null;
}
function gestures() {
  const now = performance.now();
  if (now - snappedAt > 2500 && S.hands.some((h) => snapped(h, now))) { snappedAt = now; pose = null; toggle('disperse'); return; }
  if (now - snappedAt < 3500 || now - armed < 600) return;  // the hand after a snap looks like a fist
  const g = S.hands[0] ? classify(S.hands[0]) : null;
  if (g !== pose) { pose = g; poseAt = now; return; }
  if (g && poseAt && now - poseAt > 900 && now - fired > 2500) { fired = now; poseAt = 0; toggle(g); }
}

function toggle(id) { S.active = S.active === id ? null : id; emit(); }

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
  return { x: X, y: Y, r: Math.max(W * .06, Math.hypot((h[9].x - h[0].x) * W, (h[9].y - h[0].y) * H) * 1.3) };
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
    for (const [dx, s] of [[-.34, .82], [.34, .82], [-.19, .91], [.19, .91]]) {
      x.save(); x.translate(dx * W * ease(k), H * (1 - s)); x.scale(s, s); x.translate(W * (1 - s) / 2 / s, 0); x.filter = 'brightness(.8)'; x.globalAlpha = clamp(k * 2); x.drawImage(person, 0, 0); x.restore();
      smoke((box.x + box.w / 2 + dx) * W, H * .55, S.since / 1.1);
    }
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
    glowDot(x, h.x, Y, r * 2.4, 'rgba(20,110,255,.85)');
    x.strokeStyle = '#bfe8ff'; x.lineWidth = 2;
    for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(h.x, Y, r, r * (.2 + rnd(i) * .7), S.t * (3 + i % 3) + i, 0, TAU * .6); x.stroke(); }
    for (let i = 0; i < 4; i++) { const s = Math.floor(S.t * 15) * 7 + i, a = rnd(s) * TAU; bolt(x, { x: h.x, y: Y }, { x: h.x + Math.cos(a) * r * 2, y: Y + Math.sin(a) * r * 2 }, '#39f', s); }
    x.restore();
  },
  shields: (k) => {
    x.drawImage(person, 0, 0);
    [[0, .22], [1, .78]].forEach(([i, fb]) => {
      const h = handSpot(i, fb), R = h.r * 1.7 * ease(k);
      x.save(); x.translate(h.x, h.y); x.globalCompositeOperation = 'lighter'; x.strokeStyle = '#ffab2e'; x.shadowColor = '#f60'; x.shadowBlur = W / 50; x.lineWidth = W / 400;
      for (const [r, n, dir] of [[1, 0, 1], [.88, 0, 1], [.82, 4, 1], [.82, 4, -1], [.45, 3, 1], [.3, 0, 1]]) {
        x.save(); x.rotate(S.t * dir * 1.3); x.beginPath();
        if (!n) x.arc(0, 0, R * r, 0, TAU);
        else for (let j = 0; j <= n; j++) x[j ? 'lineTo' : 'moveTo'](Math.cos(j / n * TAU) * R * r, Math.sin(j / n * TAU) * R * r);
        x.stroke(); x.restore();
      }
      x.rotate(-S.t * .8);
      for (let j = 0; j < 36; j++) { x.rotate(TAU / 36); x.strokeRect(R * .91, -R * .025, R * .06 * (.4 + rnd(j)), R * .05); }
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
      bolt(x, i < 2 ? { x: rnd(s + 3) * W, y: 0 } : edge(), edge(), '#6cf', s);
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
    x.save(); x.shadowColor = `hsl(${S.t * 70 % 360} 100% 60%)`; x.shadowBlur = W / 35;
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
    x.save(); x.fillStyle = `rgba(0,8,2,${.93 * k})`; x.fillRect(0, 0, W, H);
    const s = Math.round(W / 55); x.font = `${s}px monospace`;
    for (let i = 0; i < W / s; i++) {
      const head = (S.t * (6 + rnd(i) * 10) + rnd(i + 2) * 40) % (H / s + 18);
      for (let j = 0; j < 16; j++) {
        const row = Math.floor(head) - j; if (row < 0) continue;
        x.fillStyle = j ? `rgba(30,255,100,${(1 - j / 16) * k})` : `rgba(220,255,230,${k})`;
        x.fillText(String.fromCharCode(0x30A0 + Math.floor(rnd(i * 91 + row + (j ? 0 : Math.floor(S.t * 8))) * 96)), i * s, row * s);
      }
    }
    x.restore();
    x.save(); x.filter = 'sepia(.6) hue-rotate(60deg)'; x.drawImage(person, 0, 0); x.restore();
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

// ---------- frame ----------
let prevT = 0;
function render(source, sw, sh) {
  if (!out || Math.abs(W / H - sw / sh) > .01 || (sw <= 1280 && W !== sw)) { size(sw, sh); }
  const now = performance.now() / 1000, dt = Math.min(.2, now - prevT || 0); prevT = now; S.t = now;
  fx.drawImage(source, 0, 0, W, H);

  // switch / reverse
  const info = EFFECTS.find((e) => e.id === S.shown);
  if (S.shown && S.active !== S.shown) {
    S.p = Math.max(0, S.p - dt / (info.exit ? 1.6 : .35));
    if (S.p === 0) { S.shown = null; parts = null; frozen = null; }
  }
  if (!S.shown && S.active && hasMask) { S.shown = S.active; S.since = 0; S.p = 0; parts = null; frozen = null; snap = null; }
  try { analyse(); fillRoom(S.shown ? 4 : 14); } catch (e) { S.error = String(e); }

  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  if (!S.shown || !hasMask) { x.drawImage(frame, 0, 0); return out; }
  px.globalCompositeOperation = 'source-over'; px.clearRect(0, 0, W, H); px.drawImage(frame, 0, 0);
  px.globalCompositeOperation = 'destination-in'; px.filter = `blur(${W / 640}px)`; px.drawImage(mask, 0, 0, W, H); px.filter = 'none';

  const e = EFFECTS.find((q) => q.id === S.shown);
  if (S.active === S.shown) { S.since += dt; S.p = Math.min(1, S.p + dt / (e.exit ? 2.2 : .6)); }
  if (e.exit) {
    if (!snap) { snap = canvas(W, H); ctx2d(snap, { willReadFrequently: true }).drawImage(person, 0, 0); }
    if (S.p < .02) x.drawImage(frame, 0, 0); else { drawPlate(x); EXIT[e.id](S.p); }
  } else {
    x.drawImage(frame, 0, 0); POWER[e.id](S.p);
  }
  return out;
}

// ---------- camera pipeline ----------
function process(track, getAssets) {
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

window.Poofcam = { snapped, gestures, EFFECTS, state: S, toggle, process, captureRoom, output: () => out };
})();
