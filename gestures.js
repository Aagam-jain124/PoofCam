// Hand gestures: one for every effect. Pure logic, no DOM.
(() => {
// [gesture id, effect id, how to do it]
const LIST = [
  ['snap','disperse','Snap your fingers'], ['crossed','hole','Cross index and middle fingers'], ['v','clones','V sign'],
  ['wave','birds','Swipe an open hand sideways'], ['up2','temple','Both index fingers up'], ['up','lightning','One index finger up'],
  ['ok','portal','OK sign'], ['fist2','aura','Two fists'], ['fist','orb','One fist'], ['like','armour','Thumbs up'],
  ['palm','shields','Open hand, fingers spread'], ['heart','butterflies','Heart with both hands'], ['right','dash','Point to your right'],
  ['pinky','log','Little finger only'], ['frame','timestop','Two L shapes (photo frame)'], ['rock','neon','Index and little finger'],
  ['rock2','burn','Rock horns with both hands'], ['clap','shatter','Clap'], ['down','sand','Point down'], ['dislike','ink','Thumbs down'],
  ['peek','eyes','Cover one eye with an open hand'], ['left','coderain','Point to your left'], ['shaka','galaxy','Thumb and little finger'],
  ['shush','cloak','Index finger on your lips'], ['vulcan','hologram','Split between middle and ring fingers'],
  ['ily','dragon','Thumb, index and little finger'], ['palms','wings','Both hands open, spread'], ['gun','laser','Finger gun (L shape)'],
  ['like2','fire','Two thumbs up'], ['three','frost','Index, middle and ring fingers'], ['v2','echo','V sign with both hands'],
  ['pair','teleport','Index and middle together'], ['dislike2','melt','Two thumbs down'], ['ok2','vortex','OK with both hands'],
  ['beckon','meme','Call someone over: curl your fingers in twice'],
];

const sub = (a, b) => [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)];
const len = (v) => Math.hypot(...v);
const dist = (a, b) => len(sub(a, b));
const angle = (u, v) => Math.acos(Math.max(-1, Math.min(1, (u[0]*v[0] + u[1]*v[1] + u[2]*v[2]) / (len(u) * len(v) || 1)))) * 180 / Math.PI;

// w: 3D landmarks (rotation independent shape). p: screen landmarks in pixels (direction).
function classify(w, p) {
  const palm = dist(w[0], w[9]) || 1;
  const state = [5, 9, 13, 17].map((m) => {
    const bend = angle(sub(w[m+1], w[m]), sub(w[m+3], w[m+1])), reach = dist(w[m+3], w[0]) / (dist(w[m+1], w[0]) || 1);
    return bend < 50 && reach > 1.08 ? 1 : bend > 65 || reach < 1.0 ? 0 : -1;
  });
  const away = dist(w[4], w[5]) / palm, thumbBend = angle(sub(w[3], w[2]), sub(w[4], w[3]));
  const thumb = away > .7 && thumbBend < 50 ? 1 : away < .55 ? 0 : -1;
  const [i, m, r, q] = state;

  // thumb and index tips meeting, other three open
  if (dist(w[4], w[8]) < palm * .3 && m === 1 && r === 1 && q === 1) return 'ok';
  // with index and middle clearly up, a half-folded ring or little finger is still "folded"
  if (i === 1 && m === 1 && r !== 1 && q !== 1) state[2] = state[3] = 0;
  if (state.includes(-1)) return null;
  const k = state.join('');
  const dx = p[8].x - p[5].x, dy = p[8].y - p[5].y;

  if (k === '0000') {
    const tx = p[4].x - p[2].x, ty = p[4].y - p[2].y;
    const upright = thumb === 1 && Math.abs(ty) > Math.abs(tx) * 1.2 && dist(w[4], w[9]) > palm * .75;
    if (upright) return ty < 0 ? 'like' : 'dislike';
    return thumb === 1 ? null : 'fist';
  }
  if (k === '1000') {
    if (Math.abs(dx) > Math.abs(dy) * 1.4) {
      // the camera image is not mirrored: your right is its left
      return thumb === 1 && p[4].y < p[5].y - Math.abs(dx) * .25 ? 'gun' : dx < 0 ? 'right' : 'left';
    }
    if (dy > 0) return 'down';
    return thumb === 1 ? 'gun' : thumb === 0 ? 'up' : null;
  }
  if (k === '1100') {
    // tips overlapping or swapped compared with the knuckles
    const mx = p[5].x - p[9].x, my = p[5].y - p[9].y;
    const crossed = ((p[8].x - p[12].x) * mx + (p[8].y - p[12].y) * my) / (mx * mx + my * my || 1) < .45;
    if (crossed) return 'crossed';
    const gap = angle(sub(w[8], w[5]), sub(w[12], w[9]));
    return gap > 13 ? 'v' : gap < 8 ? 'pair' : null;
  }
  if (k === '1001') return thumb === 1 ? 'ily' : thumb === 0 ? 'rock' : null;
  if (k === '0001') return thumb === 1 ? 'shaka' : thumb === 0 ? 'pinky' : null;
  if (k === '1110') return 'three';
  if (k === '1111') {
    const dir = (b) => sub(w[b+3], w[b]);
    const a = angle(dir(5), dir(9)), b = angle(dir(9), dir(13)), c = angle(dir(13), dir(17));
    if (b > 17 && b > a * 1.7 && b > c * 1.7) return 'vulcan';
    return a + b + c > 26 ? 'palm' : null;
  }
  return null;
}

const PAIRED = { fist: 'fist2', up: 'up2', palm: 'palms', v: 'v2', rock: 'rock2', like: 'like2', dislike: 'dislike2', ok: 'ok2', gun: 'frame' };

// Your own poses: a compact description of hand shape and direction, matched against saved samples.
let taught = {}, limit = {};
// how much a pose may vary, learned from how much your own samples varied
function learn(all) {
  taught = all || {}; limit = {};
  for (const [g, list] of Object.entries(taught)) {
    const c = list[0].map((_, i) => list.reduce((s, v) => s + v[i], 0) / list.length);
    const spread = list.reduce((s, v) => s + gap(v, c), 0) / list.length;
    limit[g] = Math.max(.13, Math.min(.24, .1 + spread * 2));
  }
}
function features(h) {
  const w = h.w, p = h.p, palm = dist(w[0], w[9]) || 1, f = [];
  for (const m of [5, 9, 13, 17]) f.push(angle(sub(w[m+1], w[m]), sub(w[m+3], w[m+1])) / 90, dist(w[m+3], w[0]) / palm);
  for (const t of [8, 12, 16, 20]) f.push(dist(w[4], w[t]) / palm);
  f.push(dist(w[4], w[5]) / palm, dist(w[8], w[12]) / palm, dist(w[12], w[16]) / palm, dist(w[16], w[20]) / palm);
  for (const t of [4, 8]) { const dx = p[t].x - p[0].x, dy = p[t].y - p[0].y, n = Math.hypot(dx, dy) || 1; f.push(dx / n * .7, dy / n * .7); }
  return f;
}
const gap = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / a.length);
function custom(h) {
  const f = features(h);
  // the other hand is the mirror image: flip the two screen directions
  const flipped = f.map((v, i) => (i === f.length - 4 || i === f.length - 2 ? -v : v));
  let best = null, score = 1;
  for (const [g, samples] of Object.entries(taught)) {
    const d = samples.map((s) => Math.min(gap(f, s), gap(flipped, s))).sort((a, b) => a - b).slice(0, 3);
    const x = d.reduce((a, b) => a + b, 0) / d.length / (limit[g] || .17);
    if (x < score) { score = x; best = g; }
  }
  return best;
}

// hands: [{p, w}], face: {mouth, eyes, w} in pixels
function read(hands, face) {
  if (!hands.length) return null;
  if (hands.length === 2) {
    const [a, b] = hands, s = (dist(a.p[0], a.p[9]) + dist(b.p[0], b.p[9])) / 2;
    const flat = (h, t) => ({ x: h.p[t].x, y: h.p[t].y });
    if (dist(flat(a, 8), flat(b, 8)) < s * .6 && dist(flat(a, 4), flat(b, 4)) < s * .6 && dist(flat(a, 0), flat(b, 0)) > s * 1.1 && a.p[8].y < a.p[4].y) return 'heart';
  }
  if (face) {
    for (const h of hands) {
      const near = (pt, t, k) => Math.hypot(h.p[t].x - pt.x, h.p[t].y - pt.y) < face.w * k;
      const open = [8, 12, 16].every((t) => dist(h.w[t], h.w[0]) > dist(h.w[t-2], h.w[0]) * 1.1);
      if (open && face.eyes.some((e) => near(e, 9, .3) || near(e, 10, .25))) return 'peek';
      const onlyIndex = dist(h.w[8], h.w[0]) > dist(h.w[6], h.w[0]) * 1.1 && [12, 16, 20].every((t) => dist(h.w[t], h.w[0]) < dist(h.w[t-2], h.w[0]) * 1.1);
      if (onlyIndex && (near(face.mouth, 8, .28) || near(face.mouth, 7, .25))) return 'shush';
    }
  }
  const poses = hands.map((h) => custom(h) || classify(h.w, h.p));
  if (hands.length === 2) {
    if (poses[0] && poses[0] === poses[1]) return PAIRED[poses[0]] || poses[0];
    if (poses[0] && poses[1]) return null;
  }
  return poses[0] || poses[1] || null;
}

// Turns a stream of readings into triggers: hold a pose, snap, swipe or clap.
function tracker() {
  let log = [], latched = null, quiet = 0, armed = 0, path = [], gaps = [], call = null;
  // counts how often a value drops sharply after being high
  const dips = (z, v, t, need) => {
    if (z.high) { z.edge = Math.max(z.edge, v); if (z.edge - v > need(z.edge)) { z.high = false; z.edge = v; z.times.push(t); } }
    else { z.edge = Math.min(z.edge, v); if (v - z.edge > need(v)) { z.high = true; z.edge = v; } }
    z.times = z.times.filter((s) => t - s < 1700);
    return z.times.length > 1;
  };
  return function step(hands, face, now, W, H, hold = 850) {
    const out = { fire: null, pose: null, progress: 0 };
    const d = (h, a, b) => Math.hypot(h.p[a].x - h.p[b].x, h.p[a].y - h.p[b].y);
    const motion = (g) => { out.fire = out.pose = g; quiet = now + 2000; log = []; path = []; gaps = []; armed = 0; return out; };
    if (now >= quiet) {
      // "come here": fingers curling in (or the whole hand flapping back) twice, without travelling
      const c = hands.length ? hands.reduce((a, b) => (b.p[0].y < a.p[0].y ? b : a)) : null;
      if (c) {
        const curl = [8, 12, 16, 20].reduce((s, t) => s + dist(c.w[t], c.w[0]) / (dist(c.w[t - 3], c.w[0]) || 1), 0) / 4;
        const wide = d(c, 5, 17) || 1, flap = d(c, 0, 12) / wide, at = c.p[0];
        if (!call || now - call.seen > 450 || Math.hypot(at.x - call.x, at.y - call.y) > W * .2)
          call = { x: at.x, y: at.y, curl: { high: true, edge: curl, times: [] }, flap: { high: true, edge: flap, times: [] }, widths: [] };
        call.seen = now; call.widths = call.widths.filter((s) => now - s.t < 1700).concat({ t: now, w: wide });
        const widths = call.widths.map((s) => s.w), steady = Math.max(...widths) < Math.min(...widths) * 1.5;
        const bent = dips(call.curl, curl, now, () => .33), flapped = dips(call.flap, flap, now, (top) => top * .38);
        if (bent || (flapped && steady)) { call = null; latched = 'palm'; return motion('beckon'); }
      }
      for (const h of hands) {
        const palm = d(h, 0, 9) || 1;
        if (d(h, 4, 12) < palm * .32 && d(h, 12, 0) > palm * 1.15) armed = now;
        else if (armed && now - armed < 600 && d(h, 4, 12) > palm * .5 && d(h, 12, 0) < palm * 1.15) return motion('snap');
      }
      // swipe: one open hand crossing a good part of the picture quickly
      const h = hands.length === 1 ? hands[0] : null;
      if (h && [8, 12, 16, 20].every((t) => d(h, t, 0) > d(h, t - 2, 0) * 1.1)) path.push({ t: now, x: h.p[9].x, y: h.p[9].y }); else if (hands.length) path = [];
      path = path.filter((s) => now - s.t < 450);
      if (path.length > 2 && Math.abs(path.at(-1).x - path[0].x) > W * .25 && Math.abs(path.at(-1).y - path[0].y) < H * .18) return motion('wave');
      // clap: two hands rushing together (the tracker often sees only one once they touch)
      if (hands.length === 2) {
        const palm = (d(hands[0], 0, 9) + d(hands[1], 0, 9)) / 2 || 1;
        gaps.push({ t: now, g: Math.hypot(hands[0].p[9].x - hands[1].p[9].x, hands[0].p[9].y - hands[1].p[9].y) / palm });
      }
      gaps = gaps.filter((s) => now - s.t < 450);
      if (gaps.length > 1) {
        const last = gaps.at(-1), wide = Math.max(...gaps.map((s) => s.g));
        if (wide - last.g > 1.6 && (last.g < 1.2 || (hands.length < 2 && last.g < 2))) return motion('clap');
      }
    }
    const raw = read(hands, face), g = now < quiet || now - armed < 500 ? null : raw;
    log.push({ t: now, g, raw }); log = log.filter((s) => now - s.t < hold + 150);
    const recent = log.filter((s) => now - s.t < 450);
    // a held pose fires once: it has to be let go before it can fire again
    if (latched && recent.filter((s) => s.raw === latched).length < recent.length * .3) latched = null;
    if (g && g !== latched) {
      // tolerate the odd misread frame
      let first = now, same = 0, total = 0;
      for (let i = log.length - 1; i >= 0; i--) {
        total++; if (log[i].g === g) { same++; first = log[i].t; }
        if (same / total < .75) break;
      }
      out.pose = g; out.progress = Math.min(1, (now - first) / hold);
      if (out.progress >= 1 && same >= 5) { out.fire = latched = g; quiet = now + 900; log = []; }
    }
    return out;
  };
}

const api = { LIST, classify, read, tracker, features, teach: learn };
if (typeof window !== 'undefined') window.__poofGestures = api; else module.exports = api;
})();
