// Exemplar-based background fill (multi-scale PatchMatch). Rebuilds the wall behind you from the
// visible room. It is a generator so the work can be spread across video frames.
window.__poofInpaint = function* (rgba, W, H) {
  const P = 3; // patch radius
  let seed = 1;
  const rand = (n) => { seed = (Math.imul(seed, 48271) >>> 0) % 2147483647; return seed % n; };
  const half = (l) => {
    const w = l.w >> 1, h = l.h >> 1, c = new Float32Array(w * h * 3), hole = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let n = 0;
      for (const [dx, dy] of [[0,0],[1,0],[0,1],[1,1]]) {
        const i = (y * 2 + dy) * l.w + x * 2 + dx; if (l.hole[i]) continue;
        for (let k = 0; k < 3; k++) c[(y * w + x) * 3 + k] += l.c[i * 3 + k]; n++;
      }
      if (n < 3) hole[y * w + x] = 1; else for (let k = 0; k < 3; k++) c[(y * w + x) * 3 + k] /= n;
    }
    return { w, h, c, hole };
  };
  const base = { w: W, h: H, c: new Float32Array(W * H * 3), hole: new Uint8Array(W * H) };
  for (let i = 0; i < W * H; i++) { base.hole[i] = rgba[i * 4 + 3] < 190 ? 1 : 0; for (let k = 0; k < 3; k++) base.c[i * 3 + k] = rgba[i * 4 + k]; }
  for (let r = 0; r < 6; r++) {
    const was = base.hole.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!was[i] && ((x && was[i-1]) || (x < W - 1 && was[i+1]) || (y && was[i-W]) || (y < H - 1 && was[i+W]))) base.hole[i] = 1;
    }
  }
  const levels = [base];
  while (levels.at(-1).h > 40) levels.push(half(levels.at(-1)));

  let prev = null;
  for (let L = levels.length - 1; L >= 0; L--) {
    const { w, h, c, hole } = levels[L], n = w * h;
    // source patches must be completely visible
    const valid = new Uint8Array(n), sources = [];
    for (let y = P; y < h - P; y++) for (let x = P; x < w - P; x++) {
      let ok = 1;
      for (let dy = -P; dy <= P && ok; dy++) for (let dx = -P; dx <= P; dx++) if (hole[(y + dy) * w + x + dx]) { ok = 0; break; }
      if (ok) { valid[y * w + x] = 1; sources.push(y * w + x); }
    }
    if (!sources.length) return null;
    const holes = [];
    for (let i = 0; i < n; i++) if (hole[i]) holes.push(i);
    const nnf = new Int32Array(n), cost = new Float32Array(n);
    const pick = () => sources[rand(sources.length)];
    if (!prev) {
      // first guess: stretch each row across the gap (rooms are mostly horizontal)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (!hole[i]) continue;
        let a = x, b = x;
        while (a >= 0 && hole[y * w + a]) a--; while (b < w && hole[y * w + b]) b++;
        const A = a >= 0 ? y * w + a : y * w + Math.min(b, w - 1), B = b < w ? y * w + b : A, t = (x - a) / (b - a || 1);
        for (let k = 0; k < 3; k++) c[i * 3 + k] = c[A * 3 + k] * (1 - t) + c[B * 3 + k] * t;
      }
      for (const i of holes) nnf[i] = pick();
    } else {
      for (const i of holes) {
        const x = i % w, y = (i / w) | 0, px = Math.min(prev.w - 1, x >> 1), py = Math.min(prev.h - 1, y >> 1), s = prev.nnf[py * prev.w + px];
        const sx = (s % prev.w) * 2 + (x & 1), sy = ((s / prev.w) | 0) * 2 + (y & 1), j = sy * w + sx;
        nnf[i] = sx < w && sy < h && valid[j] ? j : pick();
        for (let k = 0; k < 3; k++) c[i * 3 + k] = c[nnf[i] * 3 + k];
      }
    }
    const dist = (t, s, best) => {
      const tx = t % w, ty = (t / w) | 0; let d = 0, m = 0;
      const rise = (((s / w) | 0) - ty) / h, penalty = 20000 * rise * rise;
      if (penalty >= best) return Infinity;
      for (let dy = -P; dy <= P; dy++) {
        const y = ty + dy; if (y < 0 || y >= h) continue;
        for (let dx = -P; dx <= P; dx++) {
          const x = tx + dx; if (x < 0 || x >= w) continue;
          const a = (y * w + x) * 3, b = (s + dy * w + dx) * 3, r = c[a] - c[b], g = c[a+1] - c[b+1], u = c[a+2] - c[b+2];
          d += r * r + g * g + u * u; m++;
        }
        if (d > (best - penalty) * 49) return Infinity;
      }
      return d / m + penalty;
    };
    const passes = L === 0 ? 2 : L === 1 ? 4 : 8;
    for (let em = 0; em < passes; em++) {
      for (let q = 0; q < holes.length; q++) cost[holes[q]] = dist(holes[q], nnf[holes[q]], Infinity);
      for (let it = 0; it < 3; it++) {
        const dir = it & 1 ? -1 : 1;
        for (let q = 0; q < holes.length; q++) {
          const i = holes[dir > 0 ? q : holes.length - 1 - q];
          const tryS = (s) => { if (s >= 0 && s < n && valid[s] && s !== nnf[i]) { const d = dist(i, s, cost[i]); if (d < cost[i]) { cost[i] = d; nnf[i] = s; } } };
          for (const step of [dir, dir * w]) { const j = i - step; if (j >= 0 && j < n && hole[j]) tryS(nnf[j] + step); }
          for (let r = Math.max(w, h) >> 1; r >= 1; r >>= 1) {
            const s = nnf[i], x = (s % w) + rand(2 * r + 1) - r, y = ((s / w) | 0) + rand(2 * r + 1) - r;
            if (x >= 0 && x < w) tryS(y * w + x);
          }
          if ((q & 511) === 511) yield;
        }
      }
      // every overlapping patch votes for the colour; good matches count for much more
      const sum = new Float32Array(n * 3), wt = new Float32Array(n);
      for (let q = 0; q < holes.length; q++) {
        const i = holes[q], s = nnf[i], tx = i % w, ty = (i / w) | 0, v = Math.exp(-cost[i] / 600) + 1e-4;
        for (let dy = -P; dy <= P; dy++) for (let dx = -P; dx <= P; dx++) {
          const x = tx + dx, y = ty + dy; if (x < 0 || x >= w || y < 0 || y >= h || !hole[y * w + x]) continue;
          const a = y * w + x, b = (s + dy * w + dx) * 3;
          sum[a*3] += c[b] * v; sum[a*3+1] += c[b+1] * v; sum[a*3+2] += c[b+2] * v; wt[a] += v;
        }
        if ((q & 1023) === 1023) yield;
      }
      for (const i of holes) if (wt[i]) for (let k = 0; k < 3; k++) c[i * 3 + k] = sum[i * 3 + k] / wt[i];
      yield;
    }
    // finest level: copy the matched pixels themselves so the texture stays crisp
    if (L === 0) for (const i of holes) for (let k = 0; k < 3; k++) c[i * 3 + k] = c[i * 3 + k] * .25 + c[nnf[i] * 3 + k] * .75;
    prev = { w, h, nnf };
  }
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let n = 0;
    for (const [dx, dy] of [[0,0],[-3,0],[3,0],[0,-3],[0,3],[-2,-2],[2,2],[2,-2],[-2,2]]) n += base.hole[Math.max(0, Math.min(H - 1, y + dy)) * W + Math.max(0, Math.min(W - 1, x + dx))];
    for (let k = 0; k < 3; k++) out[i * 4 + k] = base.c[i * 3 + k];
    out[i * 4 + 3] = base.hole[i] ? 255 : 255 * n / 9;
  }
  return out;
};
