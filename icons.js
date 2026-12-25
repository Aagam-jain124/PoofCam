// Line icons and gesture diagrams, drawn as SVG (DOM calls only).
(() => {
const NS = 'http://www.w3.org/2000/svg';
const node = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
// 24x24 stroke paths; a leading * means filled
const P = {
  disperse: 'M10 6a3 3 0 1 1-6 0a3 3 0 0 1 6 0M2 21c0-5 2-8 5-8c2 0 3 1 4 2|*M13 8h3v3h-3z|*M18 5h2v2h-2z|*M15 14h2v2h-2z|*M20 11h2v2h-2z|*M19 17h1.5v1.5H19z',
  teleport: 'M6 3h12M6 21h12M8 6v12M16 6v12M12 9v6M10 11l2-2l2 2',
  vortex: 'M12 12c2 0 2 3 0 3c-3 0-4-2-4-4c0-3 3-5 6-4c4 1 5 5 3 9c-3 5-10 5-13 1c-3-5-1-11 4-13c3-1 7-1 10 2',
  melt: 'M7 8a5 5 0 0 1 10 0v5c0 2 2 2 2 4M7 8v4c0 2-1 2-1 3.500a1.500 1.500 0 0 0 3 0V14M12 14v2M3 20c3-2 15-2 18 0c-3 2-15 2-18 0',
  portal: 'M12 3c4 0 6 4 6 9s-2 9-6 9s-6-4-6-9s2-9 6-9M12 7c2 0 3 2 3 5s-1 5-3 5s-3-2-3-5s1-5 3-5M2 9l2 1M22 15l-2-1',
  dash: 'M14 3l-4 8h4l-3 10l8-12h-4l3-6zM2 8h6M2 13h4M3 18h5',
  birds: 'M2 9c3-3 6-2 7 1c1-3 4-4 7-1M11 17c2-2 4-1 5 1c1-2 3-3 6-1M14 5c1-1 3-1 3 1c0-2 2-2 4-1',
  butterflies: 'M12 7v12M12 11C9 3 2 4 3 9c0 4 5 5 9 2M12 11c3-8 10-7 9-2c0 4-5 5-9 2M12 13c-6 0-7 8-3 7c2 0 3-3 3-4M12 13c6 0 7 8 3 7c-2 0-3-3-3-4M12 7L9 3M12 7l3-4',
  shatter: 'M4 4h16v16H4zM12 4l-2 6l4 3l-3 7M10 10L4 13M14 13l6-3',
  burn: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 2-6c2 1 2 3 2 3c2-2 3-5 2-8M12 20c-2 0-3-2-1-5c1 2 3 2 3 3.500c0 1-1 1.500-2 1.500',
  sand: 'M7 3h10M7 21h10M8 3c0 5 3 6 4 9c-1 3-4 4-4 9M16 3c0 5-3 6-4 9c1 3 4 4 4 9M10 18h4',
  ink: 'M12 3c3 5 6 8 6 11a6 6 0 0 1-12 0c0-3 3-6 6-11zM9 15a3 3 0 0 0 3 3',
  log: 'M6 6c0-2 12-2 12 0v12c0 2-12 2-12 0zM6 6c0 2 12 2 12 0M10 6c0-.5 4-.5 4 0M9 11v6M14 10v5M18 12h3',
  aura: 'M12 8a2.500 2.500 0 1 0 .1 0M7 20c0-5 2-7 5-7s5 2 5 7M4 19c-2-6 2-7 2-12c2 2 2 3 2 4c0-3 2-5 4-9c2 4 4 6 4 9c0-1 0-2 2-4c0 5 4 6 2 12',
  laser: 'M3 9c2-3 5-3 7 0c-2 3-5 3-7 0zM14 9c2-3 5-3 7 0c-2 3-5 3-7 0zM6.500 12L11 21M17.500 12L13 21M9 21h6',
  fire: 'M7 10c2 3 4 4 4 7a4 4 0 0 1-8 0c0-4 4-4 4-7zM17 3c2 4 5 6 5 10a4.500 4.500 0 0 1-9 0c0-3 3-3 4-10',
  dragon: 'M3 20c6 2 11-1 9-5s-8-3-7-7s8-5 11-2l5 1l-3 3l2 3l-5-1c-1-2-2-3-4-3M15 6l-1-3M18 7l2-3M15 8.500h.1',
  wings: 'M12 19c-1-6-4-11-10-13c0 3 1 5 3 6c-2 0-2 0-2 0c1 2 2 3 4 3c-1 1-1 1-1 1c2 1 4 2 6 3M12 19c1-6 4-11 10-13c0 3-1 5-3 6h2c-1 2-2 3-4 3l1 1c-2 1-4 2-6 3M9 4c0-1.500 6-1.500 6 0s-6 1.500-6 0',
  echo: 'M15 7a3 3 0 1 0 .1 0M10 21c0-5 2-8 5-8s6 3 6 8M10 5c-2 1-2 5 0 6M8 14c-2 1-3 4-3 7M6 4C4 6 4 10 6 12M3 15c-1 2-1 4-1 6',
  lightning: 'M13 2L5 14h6l-1 8l9-13h-6z',
  orb: 'M12 6a6 6 0 1 0 .1 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M9 12c0-2 1-3 3-3',
  shields: 'M12 2l9 5v10l-9 5l-9-5V7zM12 7l4.500 2.500v5L12 17l-4.500-2.500v-5zM12 11v2',
  clones: 'M12 6a3 3 0 1 0 .1 0M7 21c0-6 2-9 5-9s5 3 5 9M5 9a2 2 0 1 0 .1 0M19 9a2 2 0 1 0 .1 0M2 20c0-4 1-6 3-6M22 20c0-4-1-6-3-6',
  armour: 'M12 3l8 3v6c0 5-4 8-8 9c-4-1-8-4-8-9V6zM8 9l4 2l4-2M12 11v6',
  eyes: 'M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7zM12 8.500c2 2 2 5 0 7c-2-2-2-5 0-7z',
  galaxy: 'M12 10.500a1.500 1.500 0 1 0 .1 0M12 7c5 0 7 3 6 6M12 17c-5 0-7-3-6-6M15 4c5 2 7 7 5 12M9 20c-5-2-7-7-5-12|*M4 3h1.500v1.500H4z|*M19 20h1.500v1.500H19z',
  cloak: 'M12 4a3.500 3.500 0 1 0 .1 0M5 21c0-6 3-9 7-9s7 3 7 9M3 3l18 18',
  hologram: 'M12 3a3 3 0 1 0 .1 0M7 16c0-4 2-6 5-6s5 2 5 6M6 13h12M7 16h10M4 21c0-2 16-2 16 0c0 1.500-16 1.500-16 0M6 19l-1-3M18 19l1-3',
  hole: 'M12 8a4 4 0 1 0 .1 0M2 13c2 3 18 3 20-1c1-2-3-3-5-3M7 9c-3 0-6 2-5 4M7 6c3-3 8-2 10 1',
  frost: 'M12 2v20M3.500 7l17 10M3.500 17l17-10M9 4l3 2l3-2M9 20l3-2l3 2M4 10.500L7 9V6M20 13.500L17 15v3M4 13.500L7 15v3M20 10.500L17 9V6',
  temple: 'M2 6c6 2 14 2 20 0M4 10h16M7 7v14M17 7v14M12 10V7',
  timestop: 'M12 5a8 8 0 1 0 .1 0M12 9v4l3 2M9 2h6M12 2v3',
  neon: 'M12 3a4 4 0 1 0 .1 0M4 21c0-6 3-9 8-9s8 3 8 9M3 5l2 1.500M21 5l-2 1.500M12 16v5',
  coderain: 'M5 3v6M5 12v2M10 6v10M10 19v2M15 3v3M15 9v8M20 8v5M20 16v4',
  blur: 'M12 5a3 3 0 1 0 .1 0M7 20c0-5 2-8 5-8s5 3 5 8M3 7h.1M3 12h.1M3 17h.1M21 7h.1M21 12h.1M21 17h.1M6 5h.1M18 5h.1',
  backdrop: 'M3 5h18v14H3zM3 16l5-5l5 5l3-3l5 5M16 9h.1',
  spotlight: 'M9 3h6l-1 3h-4zM10 6L5 20M14 6l5 14M4 20c2 2 14 2 16 0',
  light: 'M12 8a4 4 0 1 0 .1 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  soft: 'M12 3c1 5 3 7 8 8c-5 1-7 3-8 8c-1-5-3-7-8-8c5-1 7-3 8-8zM19 3v4M17 5h4',
  framing: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 8a2.500 2.500 0 1 0 .1 0M8 17c0-3 2-4 4-4s4 1 4 4',
  privacy: 'M5 5h14v14H5zM5 9.500h14M5 14.500h14M9.500 5v14M14.500 5v14',
  tag: 'M3 8h18v9H3zM6 11v3M9 12h8M9 15h5',
  brb: 'M5 8h12v6a6 6 0 0 1-12 0zM17 10h2a2.500 2.500 0 0 1 0 5h-2M8 2v3M12 2v3M4 22h15',
  tune: 'M4 7h10M18 7h2M16 5v4M4 17h4M12 17h8M10 15v4M4 12h16',
  bighead: 'M12 2a7.500 7.500 0 1 0 .1 0M9 8h.1M15 8h.1M9 12c2 2 4 2 6 0M9 22c0-3 1-4 3-4s3 1 3 4',
  pinhead: 'M12 3a2.500 2.500 0 1 0 .1 0M4 22c0-9 3-12 8-12s8 3 8 12',
  googly: 'M7 8a4.500 4.500 0 1 0 .1 0M17 8a4.500 4.500 0 1 0 .1 0M8 13h.1M17 11h.1M8 20c3 2 5 2 8 0',
  disguise: 'M6 7a3 3 0 1 0 .1 0M18 7a3 3 0 1 0 .1 0M9 9c2-2 4-2 6 0M12 15c-2-2-5 0-8-2c1 6 6 5 8 3c2 2 7 3 8-3c-3 2-6 0-8 2',
  clown: 'M12 10a3 3 0 1 0 .1 0M5 16c4 5 10 5 14 0M4 4a2.500 2.500 0 1 0 .1 0M20 4a2.500 2.500 0 1 0 .1 0',
  potato: 'M8 3c6-2 13 3 12 10s-6 9-10 8s-7-4-7-9s2-8 5-9M9 9h.1M15 9h.1M9 14c2 2 4 2 6 0',
  dizzy: 'M12 9a6 6 0 1 0 .1 0M9 13l2 2M11 13l-2 2M13 13l2 2M15 13l-2 2M10 18h4M5 3l1 2l2 .5l-2 1M18 3v4M16 5h4',
  steam: 'M12 9a6 6 0 1 0 .1 0M8 13l3 1M16 13l-3 1M10 18c1-1 3-1 4 0M5 9C2 8 4 5 2 3M19 9c3-1 1-4 3-6',
  tears: 'M12 3a9 9 0 1 0 .1 0M7 9l3 1M17 9l-3 1M10 17c1-2 3-2 4 0M7 12c-2 3-2 5 0 5s2-2 0-5M17 12c-2 3-2 5 0 5s2-2 0-5',
  ears: 'M4 3l2 9M4 3l7 5M20 3l-2 9M20 3l-7 5M6 12c0 6 3 9 6 9s6-3 6-9M9 13h.1M15 13h.1M12 16v1',
  cash: 'M2 7h14v9H2zM9 9.500a2 2 0 1 0 .1 0M19 3l3 4l-3 3M8 19l3 3l5-3',
  meme: 'M3 4h18v16H3zM8 9h.1M16 9h.1M7 13c2 4 8 4 10 0zM3 4',
  ravana: 'M9 11a3 3 0 1 0 6 0a3 3 0 0 0-6 0M9 7l-.5-4l2 2L12 2l1.500 3l2-2l-.5 4M3 12a2 2 0 1 0 4 0a2 2 0 0 0-4 0M17 12a2 2 0 1 0 4 0a2 2 0 0 0-4 0M3 9l1-2l1 1.500L6 7l1 2M17 9l1-2l1 1.500L20 7l1 2M5 21c1-4 4-5 7-5s6 1 7 5',
  hand: 'M8 13V5a1.500 1.500 0 0 1 3 0v6V3.500a1.500 1.500 0 0 1 3 0V11V5a1.500 1.500 0 0 1 3 0v8l1.500-2c1-1.500 3-.5 2 1l-4 7c-1 2-3 3-5 3c-4 0-6-3-6-7v-6a1.500 1.500 0 0 1 3 0',
  room: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 15l5-5l5 5M9 13.500V17h6v-3.500',
  camera: 'M4 7h3l2-3h6l2 3h3v13H4zM12 10a3.500 3.500 0 1 0 .1 0',
  guide: 'M12 3a9 9 0 1 0 .1 0M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.8.4-1 1-1 2M12 17h.1',
  eye: 'M2 12c3-5 7-7 10-7s7 2 10 7c-3 5-7 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 .1 0',
};
function icon(id, size = 22) {
  const svg = node('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  for (let d of (P[id] || P.hand).split('|')) {
    const filled = d[0] === '*';
    svg.append(node('path', filled ? { d: d.slice(1), fill: 'currentColor', stroke: 'none' } : { d }));
  }
  return svg;
}

// Gesture diagrams: a tiny hand built from which fingers are up.
// fingers: index, middle, ring, little (1 up, 0 folded); thumb: 0 folded, 1 out, 2 up
const HANDS = {
  fist: ['0000', 0], palm: ['1111', 1], v: ['1100', 0, { spread: 1 }], pair: ['1100', 0, { close: 1 }], crossed: ['1100', 0, { cross: 1 }],
  up: ['1000', 0], like: ['0000', 2], dislike: ['0000', 2, { turn: 180 }], rock: ['1001', 0], ily: ['1001', 1], shaka: ['0001', 1], pinky: ['0001', 0],
  three: ['1110', 0], vulcan: ['1111', 1, { split: 1 }], gun: ['1000', 1], ok: ['0111', 1, { ring: 1 }], right: ['1000', 0, { turn: 90 }],
  left: ['1000', 0, { turn: -90 }], down: ['1000', 0, { turn: 180 }], snap: ['1000', 1, { marks: 'M17 3l2-2M19 7l3-1M15 2V0' }],
  beckon: ['1111', 1, { marks: 'M20 3c3 3 3 8 0 11M20 14v-4M20 14h3.500' }],
  wave: ['1111', 1, { marks: 'M20 4c2 2 2 5 0 7M2 6c-1 2-1 4 0 5' }], shush: ['1000', 0, { marks: 'M3 9h4M16 9h5' }], peek: ['1111', 1, { marks: 'M1 5c2-3 5-3 7 0' }],
};
const BOTH = { fist2: 'fist', up2: 'up', palms: 'palm', v2: 'v', rock2: 'rock', like2: 'like', dislike2: 'dislike', ok2: 'ok', frame: 'gun' };
function oneHand(key) {
  const [f, thumb, o = {}] = HANDS[key], g = node('g', {});
  let d = 'M7 13c0-2 10-2 10 0v4c0 3-2 5-5 5s-5-2-5-5z';
  const xs = o.spread ? [7, 13.5, 14.8, 17] : o.close ? [10, 12.3, 14.8, 17] : o.cross ? [11.8, 9.4, 14.8, 17] : o.split ? [6, 9, 15, 18] : [7.4, 10.4, 13.6, 16.6];
  const base = [8, 11, 13.8, 16.4], top = [4, 2.5, 3.5, 6];
  for (let i = 0; i < 4; i++) {
    if (f[i] !== '1') { d += `M${base[i] - 1.3} 13v-1a1.3 1.3 0 0 1 2.6 0v1`; continue; }
    // a finger is a rounded capsule from knuckle to tip
    const dx = xs[i] - base[i], dy = top[i] - 13, n = Math.hypot(dx, dy), ox = -dy / n * 1.25, oy = dx / n * 1.25;
    d += `M${base[i] - ox} ${13 - oy}L${xs[i] - ox} ${top[i] - oy}A1.25 1.25 0 0 1 ${xs[i] + ox} ${top[i] + oy}L${base[i] + ox} ${13 + oy}`;
  }
  d += thumb === 1 ? 'M7 18L2 13.500a1.400 1.400 0 0 1 2-2L7.500 14' : thumb === 2 ? 'M7 14L5 5.500C4.500 2.500 8.500 2 9 4.500L10.500 11' : 'M7 16c2 0 5-1 6-2';
  if (o.ring) d = d.replace('M7 18L2 13.500a1.400 1.400 0 0 1 2-2L7.500 14', 'M7 16C1 13 3 6 7 7c3 1 2 5 1 5');
  g.append(node('path', { d }));
  if (o.turn) g.setAttribute('transform', `rotate(${o.turn} 12 12)`);
  if (o.marks) { const all = node('g', {}); all.append(g, node('path', { d: o.marks })); return all; }
  return g;
}
function gesture(id, size = 22) {
  const svg = node('svg', { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const two = BOTH[id] || (id === 'heart' || id === 'clap' ? id : null);
  svg.setAttribute('viewBox', two ? '0 0 46 24' : '0 0 24 24'); svg.setAttribute('height', size); svg.setAttribute('width', two ? size * 46 / 24 : size);
  if (id === 'heart') svg.append(node('path', { d: 'M23 21C10 14 9 6 15 4c4-1 7 2 8 5c1-3 4-6 8-5c6 2 5 10-8 17zM4 15l5 3M42 15l-5 3' }));
  else if (id === 'clap') {
    const a = oneHand('palm'), b = oneHand('palm'), l = node('g', { transform: 'translate(2 0) rotate(22 12 18)' }), r = node('g', { transform: 'translate(44 0) scale(-1 1) rotate(22 12 18)' });
    l.append(a); r.append(b); svg.append(l, r, node('path', { d: 'M23 2v4M19 4l2 3M27 4l-2 3' }));
  } else if (two) {
    const r = node('g', { transform: 'translate(46 0) scale(-1 1)' }); r.append(oneHand(two)); svg.append(oneHand(two), r);
  } else svg.append(oneHand(id));
  return svg;
}
window.__poofIcons = { icon, gesture };
})();
