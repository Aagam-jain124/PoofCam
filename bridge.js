// Isolated world: hands the bundled model files to the page script. No network involved.
const FILES = { wasm: 'lib/vision_wasm_internal.wasm', person: 'lib/person.tflite', face: 'lib/face.tflite', hand: 'lib/hand.task' };
addEventListener('message', async (e) => {
  if (e.source !== window || e.data?.poofcam !== 'need-assets') return;
  const out = {};
  for (const [k, p] of Object.entries(FILES)) out[k] = await (await fetch(chrome.runtime.getURL(p))).arrayBuffer();
  window.postMessage({ poofcam: 'assets', out }, location.origin, Object.values(out));
});
// meme requests go on to the extension, which stores them
addEventListener('message', async (e) => {
  if (e.source !== window || e.data?.poofcam !== 'store') return;
  let reply;
  try { reply = await chrome.runtime.sendMessage({ poofcam: e.data.req }); } catch { reply = { error: 'Reload this page: the extension was updated' }; }
  window.postMessage({ poofcam: 'stored', id: e.data.id, reply }, location.origin);
});
