// Comedy effects and the variant names for every effect that has them.
window.__poofFun = (A) => {
const TAU = Math.PI * 2;
const VARIANTS = {
  // canvas effects
  shields: ['Teal', 'Violet', 'Gold', 'Ruby'], orb: ['Blue', 'Crimson', 'Emerald', 'Violet'], lightning: ['Blue', 'Red', 'Gold', 'Violet'],
  dragon: ['Jade', 'Ember', 'Royal', 'Shadow'], wings: ['Angel', 'Raven', 'Phoenix', 'Fairy'], clones: ['Five', 'Three', 'Army', 'Rainbow'],
  neon: ['Cycle', 'Pink', 'Lime', 'Cyan'], echo: ['Rainbow', 'Ice', 'Fire', 'Ghost'],
  // shader effects
  fire: ['Orange', 'Blue', 'Green', 'Purple'], aura: ['Gold', 'Blue', 'Green', 'Purple'], laser: ['Red', 'Blue', 'Green', 'Purple'],
  hologram: ['Cyan', 'Magenta', 'Green', 'Amber'], galaxy: ['Nebula', 'Sunset', 'Aurora', 'Rose'],
  ravana: ['Crowned', 'Moustached', 'No crowns'],
  // comedy
  bighead: ['Big', 'Huge', 'Wobbly'], pinhead: ['Small', 'Tiny'], googly: ['Classic', 'Giant', 'Three eyes'], disguise: ['Professor', 'Pirate', 'Party'],
  clown: ['Red nose', 'Full clown'], dizzy: ['Stars', 'Chicks', 'Question marks'], steam: ['Angry', 'Furious'], tears: ['Sad', 'Fountain'],
  ears: ['Cat', 'Bunny', 'Little devil'], cash: ['Notes', 'Tomatoes', 'Confetti'], potato: ['Potato', 'Tomato', 'Watermelon'],
};
const rnd = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const dot = (x, X, Y, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, TAU); x.fill(); };
const line = (x, c, w) => { x.strokeStyle = c; x.lineWidth = w; x.lineCap = 'round'; x.stroke(); };

// head scaled about the chin. The person mask is reshaped too, so effects drawn
// afterwards (worlds, clones, neon...) follow the new silhouette.
function head(k, scale, wobble = 0) {
  const { x, f, person, mask, W, H, S } = A.now(), s = 1 + (scale - 1) * k, cx = f.x + f.w / 2, chin = f.y + f.h * 1.12;
  const w = f.w * 1.75, h = f.h * 2.05, l = cx - w / 2, t = chin - h * .92, turn = wobble ? Math.sin(S.t * 5) * wobble * k : 0;
  const oval = (g) => { g.filter = `blur(${f.w * .06}px)`; g.beginPath(); g.ellipse(cx, t + h * .48, w * .5, h * .5, 0, 0, TAU); g.fill(); g.filter = 'none'; };
  const move = (g) => { g.translate(cx, chin); g.rotate(turn); g.scale(s, s); g.translate(-cx, -chin); };
  // your head, cut from the picture
  const c = A.scratch(0), g = c.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(person, 0, 0);
  g.globalCompositeOperation = 'destination-in'; oval(g); g.globalCompositeOperation = 'source-over';
  // the same area of the mask, at full frame size
  const m = A.scratch(1), mg = m.getContext('2d'); mg.clearRect(0, 0, W, H); mg.drawImage(mask, 0, 0, W, H);
  mg.globalCompositeOperation = 'destination-in'; oval(mg); mg.globalCompositeOperation = 'source-over';
  // where the old head was (grown a little, to catch loose hair), show the room
  const hole = A.scratch(2), hg = hole.getContext('2d'); hg.clearRect(0, 0, W, H);
  hg.filter = `blur(${f.w * .05}px)`; for (let i = 0; i < 4; i++) hg.drawImage(m, 0, 0); hg.filter = 'none';
  // ...but never below the chin, so your neck stays put
  const cut = hg.createLinearGradient(0, chin - f.h * .1, 0, chin + f.h * .04); cut.addColorStop(0, 'transparent'); cut.addColorStop(1, '#000');
  hg.globalCompositeOperation = 'destination-out'; hg.fillStyle = cut; hg.fillRect(0, chin - f.h * .1, W, H); hg.globalCompositeOperation = 'source-over';
  if (s < 1) {
    const room = A.scratch(3), rg = room.getContext('2d'); rg.clearRect(0, 0, W, H); A.room(rg);
    rg.globalCompositeOperation = 'destination-in'; rg.drawImage(hole, 0, 0); rg.globalCompositeOperation = 'source-over';
    x.drawImage(room, 0, 0);
  }
  x.save(); move(x); x.drawImage(c, 0, 0); x.restore();
  const mx = mask.getContext('2d'); mx.save(); mx.scale(mask.width / W, mask.height / H);
  mx.globalCompositeOperation = 'destination-out'; mx.drawImage(hole, 0, 0);
  mx.globalCompositeOperation = 'source-over'; move(mx); mx.drawImage(m, 0, 0); mx.restore();
  A.warp({ s, cx, chin });
}
const DRAW = {
  // ten heads: yours, plus nine copies fanned out behind you
  ravana: (k, v) => {
    const { x, f, person, W, H, S } = A.now(), u = f.w, cx = f.x + u / 2, chin = f.y + f.h * 1.12, ey = (f.eyes[0].y + f.eyes[1].y) / 2;
    const w = u * 1.7, h = f.h * 2, t = chin - h * .9;
    const c = A.scratch(0), g = c.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(person, 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.filter = `blur(${u * .05}px)`; g.beginPath(); g.ellipse(cx, t + h * .48, w * .45, h * .5, 0, 0, TAU); g.fill(); g.filter = 'none';
    const cut = g.createLinearGradient(0, chin - f.h * .06, 0, chin + f.h * .12); cut.addColorStop(0, 'transparent'); cut.addColorStop(1, '#000');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = cut; g.fillRect(0, chin - f.h * .06, W, H); g.globalCompositeOperation = 'source-over';
    const crown = (ctx) => {
      if (v === 2) return;
      const y = f.y - f.h * .24, half = u * .52, gold = ctx.createLinearGradient(0, y - u * .6, 0, y);
      gold.addColorStop(0, '#fff3a6'); gold.addColorStop(.5, '#f2b51d'); gold.addColorStop(1, '#a86a06');
      ctx.fillStyle = gold; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = Math.max(1, u * .012); ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(cx - half, y);
      [[-.5, -.34], [-.3, -.18], [-.2, -.44], [-.08, -.3], [0, -.66], [.08, -.3], [.2, -.44], [.3, -.18], [.5, -.34]].forEach(([dx, dy]) => ctx.lineTo(cx + dx * u, y + dy * u));
      ctx.lineTo(cx + half, y); ctx.quadraticCurveTo(cx, y + u * .1, cx - half, y); ctx.fill(); ctx.stroke();
      for (const [dx, dy, r, col] of [[0, -.17, .07, '#d3122f'], [-.27, -.07, .045, '#1fa56b'], [.27, -.07, .045, '#1fa56b'], [0, -.66, .045, '#d3122f']]) dot(ctx, cx + dx * u, y + dy * u, r * u, col);
    };
    const whiskers = (ctx) => {
      if (v !== 1) return;
      const m = f.mouth, my = m.y - u * .1; ctx.fillStyle = '#170d06';
      for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(m.x, my - u * .05); ctx.bezierCurveTo(m.x + d * u * .2, my - u * .1, m.x + d * u * .34, my + u * .12, m.x + d * u * .52, my - u * .14); ctx.bezierCurveTo(m.x + d * u * .48, my + u * .22, m.x + d * u * .16, my + u * .15, m.x, my + u * .03); ctx.fill(); }
    };
    whiskers(g); crown(g);
    // a darker copy for the heads further back, made once (a filter per head is slow)
    const dim = A.scratch(1), dg = dim.getContext('2d'); dg.clearRect(0, 0, W, H); dg.drawImage(c, 0, 0);
    dg.globalCompositeOperation = 'source-atop'; dg.fillStyle = 'rgba(0,0,0,.16)'; dg.fillRect(0, 0, W, H); dg.globalCompositeOperation = 'source-over';
    // five on one side, four on the other; the outer ones are drawn first
    const room = (n, space) => Math.min(u * .6, Math.max(u * .28, space - u * .34) / n), left = room(5, cx), right = room(4, W - cx), s = .7;
    for (let i = 5; i >= 1; i--) for (const d of [-1, 1]) {
      if (d > 0 && i === 5) continue;
      const step = d < 0 ? left : right, X = cx + d * (u * .22 + step * i) * k, Y = ey + (i / 5) ** 2 * f.h * .42 + Math.sin(S.t * 2 + i * d) * f.h * .025;
      x.save(); x.translate(X, Y); x.rotate(d * i * .035); x.scale(s * k, s * k); x.translate(-cx, -ey);
      x.drawImage(i > 2 ? dim : c, 0, 0); x.restore();
    }
    x.drawImage(person, 0, 0); whiskers(x); crown(x);
  },
  bighead: (k, v) => head(k, v === 1 ? 2.1 : 1.6, v === 2 ? .2 : 0),
  pinhead: (k, v) => head(k, v ? .45 : .65),
  googly: (k, v) => {
    const { x, f, S } = A.now(), eyes = [...f.eyes];
    if (v === 2) eyes.push({ x: f.x + f.w / 2, y: f.eyes[0].y - f.h * .34 });
    eyes.forEach((e, i) => {
      const r = f.w * (v === 1 ? .28 : .17) * k;
      dot(x, e.x, e.y, r, '#fff'); x.beginPath(); x.arc(e.x, e.y, r, 0, TAU); line(x, '#111', r * .1);
      const a = S.t * (5 + i) + Math.sin(S.t * 3 + i * 2) * 2, d = r * .45;
      dot(x, e.x + Math.cos(a) * d, e.y + Math.abs(Math.sin(a)) * d, r * .45, '#111'); dot(x, e.x + Math.cos(a) * d - r * .12, e.y + Math.abs(Math.sin(a)) * d - r * .14, r * .1, '#fff');
    });
  },
  disguise: (k, v) => {
    const { x, f, S } = A.now(), [a, b] = f.eyes, u = f.w * k, m = f.mouth, cx = (a.x + b.x) / 2;
    x.save(); x.lineJoin = 'round';
    if (v === 1) { dot(x, a.x, a.y, u * .14, '#0c0c0c'); x.beginPath(); x.moveTo(f.x - u * .05, a.y - u * .24); x.lineTo(f.x + f.w + u * .05, b.y - u * .02); line(x, '#0c0c0c', u * .035); }
    else {
      for (const e of [a, b]) { x.beginPath(); x.arc(e.x, e.y, u * .17, 0, TAU); line(x, v === 2 ? '#e0218a' : '#111', u * .045); }
      x.beginPath(); x.moveTo(a.x + u * .17, a.y); x.quadraticCurveTo(cx, a.y - u * .08, b.x - u * .17, b.y); line(x, v === 2 ? '#e0218a' : '#111', u * .035);
    }
    // a big curled moustache
    const my = m.y - u * .1 + Math.sin(S.t * 6) * u * .008;
    x.fillStyle = v === 2 ? '#7a2cc9' : '#2a170c';
    for (const d of [-1, 1]) { x.beginPath(); x.moveTo(m.x, my - u * .05); x.bezierCurveTo(m.x + d * u * .18, my - u * .12, m.x + d * u * .3, my + u * .08, m.x + d * u * .46, my - u * .09); x.bezierCurveTo(m.x + d * u * .4, my + u * .2, m.x + d * u * .14, my + u * .13, m.x, my + u * .03); x.fill(); }
    if (v !== 0) { x.fillStyle = v === 1 ? '#1a1a1a' : '#ffcc00'; x.beginPath(); x.moveTo(f.x - u * .1, f.y - u * .1); x.quadraticCurveTo(cx, f.y - u * (v === 1 ? .85 : 1.2), f.x + f.w + u * .1, f.y - u * .1); x.closePath(); x.fill(); dot(x, cx, f.y - u * (v === 1 ? .28 : .65), u * .07, v === 1 ? '#fff' : '#e0218a'); }
    else { dot(x, cx, (a.y + m.y) / 2 + u * .02, u * .11, '#e8a58a'); }
    x.restore();
  },
  clown: (k, v) => {
    const { x, f, S } = A.now(), u = f.w * k, [a, b] = f.eyes, nx = (a.x + b.x) / 2, ny = (a.y + f.mouth.y) / 2 + u * .03;
    if (v === 1) {
      for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, t = rnd(i); dot(x, nx + side * u * (.58 + rnd(i + 1) * .3), f.y - u * .25 + t * u * .8 + Math.sin(S.t * 6 + i) * 3, u * .17, `hsl(${i * 47 % 360} 90% 55%)`); }
      x.beginPath(); x.arc(f.mouth.x, f.mouth.y - u * .08, u * .24, .25, Math.PI - .25); line(x, '#e2142d', u * .09);
    }
    for (const d of [-1, 1]) dot(x, nx + d * u * .3, ny + u * .07, u * .11, 'rgba(255,60,90,.5)');
    const r = u * .19 * (1 + Math.max(0, Math.sin(S.t * 3)) ** 8 * .3);
    dot(x, nx, ny, r, '#e2142d'); dot(x, nx - r * .35, ny - r * .35, r * .25, 'rgba(255,255,255,.8)');
  },
  dizzy: (k, v) => {
    const { x, f, S } = A.now(), cx = f.x + f.w / 2, cy = f.y - f.h * .35, u = f.w * k;
    for (let i = 0; i < 6; i++) {
      const a = S.t * 3 + i * TAU / 6, X = cx + Math.cos(a) * u * .8, Y = cy + Math.sin(a) * u * .22, s = u * .14 * (1 + Math.sin(a) * .25);
      x.save(); x.translate(X, Y);
      if (v === 0) { x.rotate(a); x.fillStyle = '#ffd634'; x.beginPath(); for (let j = 0; j < 10; j++) { const r = j % 2 ? s * .45 : s; x.lineTo(Math.cos(j * Math.PI / 5) * r, Math.sin(j * Math.PI / 5) * r); } x.fill(); }
      else if (v === 1) { dot(x, 0, 0, s * .7, '#ffe14d'); dot(x, s * .35, -s * .6, s * .45, '#ffe14d'); dot(x, s * .48, -s * .68, s * .09, '#111'); x.fillStyle = '#ff8a00'; x.beginPath(); x.moveTo(s * .72, -s * .65); x.lineTo(s * 1.15, -s * .52); x.lineTo(s * .72, -s * .4); x.fill(); }
      else { x.font = `900 ${s * 2}px system-ui`; x.fillStyle = `hsl(${i * 60} 95% 65%)`; x.fillText('?', -s / 2, s / 2); }
      x.restore();
    }
  },
  steam: (k, v) => {
    const { x, f, S } = A.now(), u = f.w, cy = f.y + f.h * .45, cx = f.x + u / 2;
    x.save(); x.globalCompositeOperation = 'source-atop'; const g = x.createRadialGradient(cx, cy, 0, cx, cy, u * .75); g.addColorStop(0, `rgba(255,20,0,${(v ? .5 : .3) * k})`); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(cx - u, cy - u, u * 2, u * 2); x.restore();
    for (const d of [-1, 1]) for (let i = 0; i < 14; i++) {
      const t = (S.t * (v ? 2 : 1.2) + i / 14) % 1; x.globalAlpha = k * (1 - t);
      dot(x, cx + d * (u * .55 + t * u * (v ? 1.4 : .8)), cy - t * t * u * (v ? 1.2 : .9) + Math.sin(i + S.t * 9) * 4, u * (.05 + t * .16), '#f2f2f6');
    }
    x.globalAlpha = k; x.save(); x.translate(f.x + u * .86, f.y + u * .06); const s = u * .13 * (1 + Math.sin(S.t * 10) * .15);
    for (let i = 0; i < 4; i++) { x.rotate(TAU / 4); x.beginPath(); x.moveTo(s * .35, s); x.quadraticCurveTo(s * .35, s * .35, s, s * .35); line(x, '#e81123', s * .3); }
    x.restore(); x.globalAlpha = 1;
  },
  tears: (k, v) => {
    const { x, f, S } = A.now(), u = f.w;
    f.eyes.forEach((e, i) => {
      const d = i ? 1 : -1, top = e.y + u * .09;
      // the stream itself
      x.save(); x.globalAlpha = .7 * k; x.beginPath();
      if (v) { x.moveTo(e.x + d * u * .08, e.y); x.bezierCurveTo(e.x + d * u * .55, e.y - u * .55, e.x + d * u * 1.05, e.y - u * .1, e.x + d * u * 1.2, e.y + u * 1.3); }
      else for (let j = 0; j <= 12; j++) x.lineTo(e.x + d * u * (.02 + j * .006) + Math.sin(j * 1.7 - S.t * 12) * u * .012, top + j * u * .07);
      line(x, '#6fc3ff', u * (v ? .11 : .065)); line(x, '#e4f5ff', u * .018); x.restore();
      for (let j = 0; j < (v ? 70 : 9); j++) {
        const t = (S.t * (v ? 1.3 : .7) + rnd(j + i * 99)) % 1; if (rnd(j) > k) continue;
        const X = e.x + (v ? d * t * u * (.9 + rnd(j + 3) * .5) : d * u * (.02 + t * .08)), Y = v ? top + t * t * u * 2 - t * u * .8 : top + t * u * 1.25, r = u * (v ? .055 : .06);
        x.fillStyle = 'rgba(110,200,255,.92)'; x.beginPath(); x.moveTo(X, Y - r * 2); x.quadraticCurveTo(X + r * 1.4, Y + r, X, Y + r); x.quadraticCurveTo(X - r * 1.4, Y + r, X, Y - r * 2); x.fill();
        dot(x, X - r * .3, Y, r * .22, '#fff');
      }
    });
  },
  ears: (k, v) => {
    const { x, f, S } = A.now(), u = f.w * k, cx = f.x + f.w / 2, top = f.y - f.h * .22;
    for (const d of [-1, 1]) {
      x.save(); x.translate(cx + d * u * .36, top); x.rotate(d * (.25 + Math.max(0, Math.sin(S.t * 2.3 + d)) ** 12 * .3));
      const shape = (s, c) => {
        x.fillStyle = c; x.beginPath();
        if (v === 1) x.ellipse(0, -u * .45 * s, u * .14 * s, u * .5 * s, 0, 0, TAU);
        else if (v === 2) { x.moveTo(-u * .1 * s, 0); x.quadraticCurveTo(-u * .02, -u * .45 * s, d * u * .2 * s, -u * .48 * s); x.quadraticCurveTo(d * u * .08, -u * .25 * s, u * .12 * s, 0); }
        else { x.moveTo(-u * .22 * s, 0); x.lineTo(d * u * .1 * s, -u * .42 * s); x.lineTo(u * .22 * s, 0); }
        x.fill();
      };
      shape(1, ['#3b2a22', '#f4f1ee', '#c4161c'][v]); if (v !== 2) shape(.6, '#ff9db4'); x.restore();
    }
    const nx = (f.eyes[0].x + f.eyes[1].x) / 2, ny = (f.eyes[0].y + f.mouth.y) / 2 + u * .05;
    if (v !== 2) { dot(x, nx, ny, u * .05, '#ff7d9c'); for (const d of [-1, 1]) for (const o of [-.06, .03, .12]) { x.beginPath(); x.moveTo(nx + d * u * .1, ny + u * .06); x.lineTo(nx + d * u * .55, ny + u * o); line(x, 'rgba(255,255,255,.85)', 2); } }
  },
  cash: (k, v) => {
    const { x, W, H, S } = A.now();
    for (let i = 0; i < 70; i++) {
      if (rnd(i + 9) > k) continue;
      const t = (S.t * (.16 + rnd(i) * .22) + rnd(i + 1)) % 1, X = rnd(i + 2) * W + Math.sin(S.t * 2 + i) * 30, Y = t * (H + 80) - 40, s = W * .025 * (.7 + rnd(i + 3));
      x.save(); x.translate(X, Y); x.rotate(Math.sin(S.t * 2 + i) + i);
      if (v === 0) { x.scale(1, .35 + .65 * Math.abs(Math.sin(S.t * 3 + i))); x.fillStyle = '#4fae62'; x.fillRect(-s, -s / 2, s * 2, s); x.strokeStyle = '#dff5e2'; x.lineWidth = 2; x.strokeRect(-s * .85, -s * .36, s * 1.7, s * .72); dot(x, 0, 0, s * .22, '#dff5e2'); }
      else if (v === 1) { dot(x, 0, 0, s * .7, '#d8261c'); dot(x, -s * .2, -s * .22, s * .14, 'rgba(255,255,255,.6)'); x.fillStyle = '#2f8f2f'; for (let j = 0; j < 5; j++) { x.rotate(TAU / 5); x.beginPath(); x.ellipse(0, -s * .55, s * .1, s * .28, 0, 0, TAU); x.fill(); } }
      else { x.fillStyle = `hsl(${i * 47 % 360} 95% 60%)`; x.fillRect(-s * .4, -s * .18, s * .8, s * .36 * Math.abs(Math.sin(S.t * 5 + i))); }
      x.restore();
    }
  },
  potato: (k, v) => {
    const { x, f, frame, S } = A.now(), cx = f.x + f.w / 2, cy = f.y + f.h * .42, rx = f.w * .92 * k, ry = f.h * 1.2 * k;
    x.save(); x.translate(cx, cy); x.rotate(Math.sin(S.t * 2) * .05);
    x.fillStyle = ['#c49a5b', '#d93a2b', '#2f8a3c'][v]; x.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, j = v ? 1 : 1 + (rnd(i % 40) - .5) * .09; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rx * j, Math.sin(a) * ry * j); }
    x.fill(); x.save(); x.clip();
    if (v === 2) for (let i = -3; i <= 3; i++) { x.beginPath(); x.ellipse(0, 0, Math.abs(i) * rx * .3 + 4, ry, 0, i < 0 ? Math.PI / 2 : -Math.PI / 2, i < 0 ? Math.PI * 1.5 : Math.PI / 2); line(x, '#14521f', rx * .09); }
    if (v === 0) for (let i = 0; i < 30; i++) dot(x, (rnd(i) - .5) * rx * 1.8, (rnd(i + 40) - .5) * ry * 1.8, 2 + rnd(i + 2) * 4, 'rgba(100,65,25,.55)');
    const g = x.createRadialGradient(-rx * .35, -ry * .4, 0, 0, 0, ry * 1.25); g.addColorStop(0, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(0,0,0,.4)'); x.fillStyle = g; x.fillRect(-rx * 1.2, -ry * 1.2, rx * 2.4, ry * 2.4);
    x.restore();
    if (v === 1) { x.fillStyle = '#2f8f2f'; for (let j = 0; j < 6; j++) { x.beginPath(); x.ellipse(Math.cos(j) * rx * .25, -ry + Math.sin(j) * 8, rx * .28, ry * .07, j, 0, TAU); x.fill(); } }
    x.restore();
    // your real eyes and mouth, cut out and pasted on
    const patch = (p, w, h, s) => { x.save(); x.beginPath(); x.ellipse(p.x, p.y, w * s * k, h * s * k, 0, 0, TAU); x.clip(); x.filter = 'brightness(1.18) contrast(1.15)'; x.drawImage(frame, p.x - w, p.y - h, w * 2, h * 2, p.x - w * s, p.y - h * s, w * 2 * s, h * 2 * s); x.restore(); x.beginPath(); x.ellipse(p.x, p.y, w * s * k, h * s * k, 0, 0, TAU); line(x, 'rgba(255,255,255,.9)', f.w * .025 * k); };
    for (const e of f.eyes) patch(e, f.w * .14, f.w * .1, 1.75);
    patch({ x: f.mouth.x, y: f.mouth.y }, f.w * .25, f.w * .14, 1.55);
  },
};
const LIST = [['bighead', 'Big head'], ['pinhead', 'Tiny head'], ['googly', 'Googly eyes'], ['disguise', 'Disguise'], ['clown', 'Clown'], ['potato', 'Veggie face'],
  ['dizzy', 'Dizzy'], ['steam', 'Steaming mad'], ['tears', 'Cry river'], ['ears', 'Animal ears'], ['cash', 'Money rain']];
return { DRAW, VARIANTS, LIST };
};
