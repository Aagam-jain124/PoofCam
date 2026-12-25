chrome.action.onClicked.addListener(() => chrome.tabs.create({ url: chrome.runtime.getURL('studio.html') }));

// Meme store: kept in the extension so it is the same on every meeting site.
// `items` is the list with small previews; each full picture sits under its own key.
const MAX = 500, SITE = 'https://www.pinterest.com';
const get = (k) => chrome.storage.local.get(k);
const newId = () => `m:${crypto.randomUUID()}`;
const isPicture = (s) => typeof s === 'string' && s.startsWith('data:image/') && s.length < 4e6;

// ---------- Pinterest ----------
function parse(link) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`); } catch { throw new Error('That is not a link'); }
  if (u.hostname === 'pin.it') throw new Error('Open the short link first, then copy the full address of the board');
  if (!/(^|\.)pinterest\.[a-z]{2,3}(\.[a-z]{2})?$/.test(u.hostname)) throw new Error('Use a Pinterest board or profile link');
  const [user, board, section] = u.pathname.replace(/\.rss$/, '').split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  if (!user || user === 'pin') throw new Error('The link should look like pinterest.com/name/board');
  return { user, board: ['feed', '_saved', '_created', 'pins'].includes(board) ? undefined : board, section };
}
// the same requests the Pinterest website makes, one page at a time
async function api(resource, options) {
  const res = await fetch(`${SITE}/resource/${resource}Resource/get/?${new URLSearchParams({ source_url: '', data: JSON.stringify({ options, context: {} }) })}`, {
    credentials: 'omit',
    headers: { Accept: 'application/json, text/javascript, */*, q=0.01', 'X-Requested-With': 'XMLHttpRequest', 'X-Pinterest-AppState': 'active', 'X-Pinterest-PWS-Handler': 'www/[username].js' },
  });
  if (!res.ok) throw new Error(`Pinterest said ${res.status}`);
  return res.json();
}
async function everyPage(resource, options, each) {
  let bookmarks;
  for (let page = 0; page < 60; page++) {
    const json = await api(resource, bookmarks ? { ...options, bookmarks } : options);
    const data = json.resource_response?.data, rows = Array.isArray(data) ? data : data?.results;
    if (!rows) throw new Error('Pinterest sent an unexpected reply');
    if (each(rows) === false) return;
    bookmarks = json.resource?.options?.bookmarks;
    if (!bookmarks?.[0] || bookmarks[0] === '-end-' || bookmarks[0].startsWith('Y2JOb25lO')) return;
  }
}
// one pin can hold several pictures (a carousel)
const picturesOf = (pin) => (pin.carousel_data?.carousel_slots?.map((s) => s.images) || [pin.images]).map((im) => {
  const full = im?.['736x']?.url || im?.['474x']?.url || im?.orig?.url;
  return full && { full, thumb: im['236x']?.url || full };
}).filter(Boolean);

async function fullList({ user, board, section }) {
  const found = new Map();
  let problem = '';
  const take = (rows) => { for (const pin of rows) for (const p of picturesOf(pin)) if (found.size < MAX) found.set(p.full, p); return found.size < MAX; };
  // a part that fails is reported; the parts that worked are kept
  const part = async (job) => { try { await job(); } catch (e) { problem = e.message; } };
  const wholeBoard = async (b) => {
    await part(() => everyPage('BoardFeed', { board_id: b.id, field_set_key: 'react_grid_pin', prepend: false }, take));
    if (!b.section_count) return;
    const sections = [];
    await part(() => everyPage('BoardSections', { board_id: b.id }, (rows) => { sections.push(...rows); }));
    for (const s of sections) if (found.size < MAX) await part(() => everyPage('BoardSectionPins', { section_id: s.id }, take));
  };
  if (section) {
    const s = (await api('BoardSection', { username: user, board_slug: board, section_slug: section })).resource_response.data;
    await part(() => everyPage('BoardSectionPins', { section_id: s.id }, take));
  } else if (board) {
    const b = (await api('Board', { username: user, slug: board, field_set_key: 'detailed' })).resource_response.data;
    await wholeBoard(b);
  } else {
    const boards = [];
    await everyPage('Boards', { username: user, page_size: 25, sort: 'last_pinned_to', field_set_key: 'profile_grid_item', filter_stories: false }, (rows) => { boards.push(...rows.filter((b) => b.id)); });
    for (const b of boards) if (found.size < MAX) await wholeBoard(b);
  }
  if (!found.size) throw new Error(problem || 'No pictures found');
  return { found: [...found.values()], note: problem ? `Some could not be listed (${problem})` : '' };
}
// the public feed: only the newest 25, used when the full list is refused
async function feedList({ user, board }) {
  const res = await fetch(`${SITE}/${encodeURIComponent(user)}/${encodeURIComponent(board || 'feed')}.rss`, { credentials: 'omit' });
  if (!res.ok) throw new Error(`Pinterest refused (${res.status}). Is the board public?`);
  const urls = [...new Set((await res.text()).match(/https:\/\/i\.pinimg\.com\/[^"'<>\s&]+?\.(?:jpe?g|png|gif|webp)/gi) || [])];
  if (!urls.length) throw new Error('No pictures in that board');
  return urls.slice(0, MAX).map((u) => ({ full: u.replace(/\/\d+x\d*\//, '/736x/'), thumb: u }));
}
async function list(link) {
  const where = parse(link);
  try { return await fullList(where); } catch (e) {
    const found = await feedList(where).catch((f) => { throw new Error(f instanceof TypeError ? 'Could not reach Pinterest' : f.message); });
    return { found, note: `Only the newest ${found.length} loaded, because the full list failed (${e.message})` };
  }
}

// ---------- downloading ----------
async function download(url) {
  if (!/^https:\/\/i\.pinimg\.com\//.test(url)) return null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { credentials: 'omit' }), type = (res.headers.get('content-type') || '').split(';')[0];
      if (res.ok && type.startsWith('image/')) {
        const bytes = new Uint8Array(await res.arrayBuffer());
        let s = '';
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return `data:${type};base64,${btoa(s)}`;
      }
      if (res.status !== 429 && res.status < 500) return null;  // asking again will not help
    } catch {}
    await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
  }
  return null;
}
// a pin without its large size still has the original or the small one
async function fetchPin({ full, thumb }) {
  const data = await download(full) || await download(full.replace('/736x/', '/originals/')) || await download(thumb);
  if (!data) return null;
  const id = newId();
  await chrome.storage.local.set({ [id]: data });
  return { id, thumb: await download(thumb) || data };
}

// ---------- requests from the page ----------
async function load() {
  const s = await get({ items: [], side: 'right', board: '', memes: null });
  if (s.memes) {  // pictures saved by an earlier version
    for (const data of s.memes) { const id = newId(); await chrome.storage.local.set({ [id]: data }); s.items.push({ id, thumb: data }); }
    await chrome.storage.local.set({ items: s.items });
    await chrome.storage.local.remove('memes');
  }
  return { items: s.items, side: s.side, board: s.board };
}
// make `added` the new list (or put it in front), and delete pictures nothing points to
async function commit({ added, keep, board }) {
  const old = (await load()).items, clean = [].concat(added || []).filter((a) => /^m:[\w-]+$/.test(a?.id) && isPicture(a.thumb));
  const items = [...clean, ...(keep ? old : [])].slice(0, MAX), used = new Set(items.map((i) => i.id));
  const all = Object.keys(await get(null)).filter((k) => k.startsWith('m:') && !used.has(k));
  await chrome.storage.local.set({ items, ...(board !== undefined && { board: String(board) }) });
  await chrome.storage.local.remove(all);
  return load();
}
async function run(req) {
  switch (req.op) {
    case 'load': return load();
    case 'list': return list(String(req.link));
    case 'pins': return { added: (await Promise.all([].concat(req.list || []).slice(0, 12).map((p) => fetchPin(p).catch(() => null)))).filter(Boolean) };
    case 'put': {
      if (!isPicture(req.data) || !isPicture(req.thumb)) throw new Error('Not a picture');
      const id = newId();
      await chrome.storage.local.set({ [id]: req.data });
      return { added: [{ id, thumb: req.thumb }] };
    }
    case 'commit': return commit(req);
    case 'get': return /^m:[\w-]+$/.test(req.id) ? { data: (await get(req.id))[req.id] } : {};
    case 'side': await chrome.storage.local.set({ side: req.side === 'left' ? 'left' : 'right' }); return {};
    default: throw new Error('Unknown request');
  }
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !m?.poofcam) return;
  run(m.poofcam).then(reply, (e) => reply({ error: e.message }));
  return true;
});
